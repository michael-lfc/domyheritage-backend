import { Injectable, Logger, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError } from 'axios';
import { ForeignIdentityRoute } from './foreign-identity.registry';

export interface IdentityRecord { first_name: string; middle_name: string; last_name: string; }
export interface DocumentAnalysisResult {
  passed: boolean; detected_document_type?: string; issuing_country?: string;
  document_number?: string; first_name?: string; last_name?: string;
  date_of_birth?: string; expiry_date?: string; reason?: string; provider_reference?: string;
  raw_status?: Record<string, unknown>;
}
export interface LivenessResult { passed: boolean; probability?: number; provider_reference?: string; }
export interface FaceMatchResult { passed: boolean; confidence?: number; provider_reference?: string; }
export interface AmlResult { passed: boolean; match_status?: string; risk_level?: string; provider_reference?: string; }
export interface ForeignIdentityResult {
  passed: boolean;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  provider_reference?: string;
  reason?: string;
}

interface DojahLookupResponse { entity?: { first_name?: string; middle_name?: string; last_name?: string; [key: string]: unknown } }

@Injectable()
export class DojahService {
  private readonly logger = new Logger(DojahService.name);
  constructor(private config: ConfigService) {}

  private get baseUrl(): string {
    return (this.config.get<string>('DOJAH_BASE_URL') || 'https://api.dojah.io').replace(/\/+$/, '');
  }

  private get headers() {
    const appId = this.config.get<string>('DOJAH_APP_ID');
    const secret = this.config.get<string>('DOJAH_SECRET_KEY');
    if (!appId || !secret) {
      this.logger.error('DOJAH_APP_ID or DOJAH_SECRET_KEY is not configured');
      throw new ServiceUnavailableException('Identity verification is temporarily unavailable. Please try again later.');
    }
    return { AppId: appId, Authorization: secret, 'Content-Type': 'application/json' };
  }

  isEnabled(name: 'documentAnalysis' | 'liveness' | 'faceMatch' | 'amlScreening'): boolean {
    return this.config.get<boolean>(`dojah.features.${name}`) === true;
  }

  async lookup(kind: 'bvn' | 'nin', number: string): Promise<IdentityRecord> {
    const path = kind === 'bvn' ? '/api/v1/kyc/bvn/full' : '/api/v1/kyc/nin';
    const label = kind.toUpperCase();
    let body: DojahLookupResponse;
    try {
      const response = await axios.get<DojahLookupResponse>(`${this.baseUrl}${path}`, { headers: this.headers, params: { [kind]: number }, timeout: 15000 });
      body = response.data;
    } catch (error) { this.handleError(error, label); }
    const entity = body!.entity;
    if (!entity?.first_name || !entity.last_name) throw new BadRequestException(`No record found for this ${label}`);
    return { first_name: entity.first_name, middle_name: entity.middle_name ?? '', last_name: entity.last_name };
  }

  async lookupForeign(route: ForeignIdentityRoute, input: { identityNumber: string; dateOfBirth?: string }): Promise<ForeignIdentityResult> {
    const params: Record<string, string> = {
      ...(route.extra_fields || {}),
      [route.number_field || 'id_number']: input.identityNumber,
      ...(input.dateOfBirth && route.date_of_birth_field ? { [route.date_of_birth_field]: input.dateOfBirth } : {}),
    };
    let response: any;
    try {
      const request = {
        headers: this.headers,
        timeout: 20000,
        ...(route.method === 'POST' ? { data: params } : { params }),
      };
      response = route.method === 'POST'
        ? (await axios.post(`${this.baseUrl}${route.path}`, params, request)).data
        : (await axios.get(`${this.baseUrl}${route.path}`, request)).data;
    } catch (error) {
      this.handleError(error, `foreign ${route.country_code} ${route.identity_type} lookup`);
    }
    // No fallback to the whole response: an unrecognised shape must not count as a pass.
    const entity = response?.entity || response?.data;
    const hasProviderName = Boolean(entity?.first_name || entity?.firstName) && Boolean(entity?.last_name || entity?.lastName);
    const passed = Boolean(entity && (
      entity.status === 'success' ||
      entity.status === true ||
      entity.verified === true ||
      entity.valid === true ||
      (entity.status === undefined && hasProviderName)
    ));
    return {
      passed,
      first_name: entity?.first_name || entity?.firstName,
      middle_name: entity?.middle_name || entity?.middleName,
      last_name: entity?.last_name || entity?.lastName,
      provider_reference: entity?.reference || entity?.id,
      reason: passed ? undefined : entity?.message || entity?.reason || 'Foreign identity lookup was inconclusive',
    };
  }

  async analyzeDocument(input: { image: Buffer; backImage?: Buffer; documentType?: string }): Promise<DocumentAnalysisResult> {
    if (!this.isEnabled('documentAnalysis')) throw new ServiceUnavailableException('Dojah document analysis is not enabled for this account');
    const documentTypeMap: Record<string, string> = {
      international_passport: 'PASSPORT',
      drivers_license: 'DRIVING_LICENSE',
      national_id: 'NATIONAL_ID',
      voters_card: 'VOTER_CARD',
    };
    const response = await this.post('/api/v1/document/analysis', {
      input_type: 'base64',
      imagefrontside: input.image.toString('base64'),
      ...(input.backImage ? { imagebackside: input.backImage.toString('base64') } : {}),
      ...(input.documentType ? { document_type: documentTypeMap[input.documentType] || input.documentType } : {}),
    }, 'document analysis');
    const entity = response?.entity || {}; const status = entity.status || {};
    const textData = Array.isArray(entity.text_data) ? entity.text_data : [];
    const field = (keys: string[]): string | undefined => {
      const item = textData.find((value: any) => keys.includes(value?.field_key) && value?.status === 1);
      return typeof item?.value === 'string' ? item.value : undefined;
    };
    return {
      passed: status.overall_status === 1 && status.reason !== 'NOT_VALID',
      detected_document_type: entity.document_type?.document_name,
      issuing_country: entity.document_type?.document_country_code || entity.document_type?.document_country_name,
      document_number: field(['document_number']), first_name: field(['first_name', 'given_names']),
      last_name: field(['last_name', 'surname']), date_of_birth: field(['dob', 'date_of_birth']),
      expiry_date: field(['expiry_date']), reason: status.reason,
      provider_reference: entity.reference || entity.id,
      raw_status: { overall_status: status.overall_status, reason: status.reason, document_type: status.document_type, document_images: status.document_images, text: status.text, expiry: status.expiry },
    };
  }

  async checkLiveness(image: Buffer): Promise<LivenessResult> {
    if (!this.isEnabled('liveness')) throw new ServiceUnavailableException('Dojah liveness is not enabled for this account');
    const response = await this.post('/api/v1/ml/liveness', { image: image.toString('base64') }, 'liveness');
    const result = response?.entity?.liveness || {}; const probability = typeof result.liveness_probability === 'number' ? result.liveness_probability : undefined;
    return { passed: result.liveness_check === true, probability, provider_reference: response?.entity?.reference || response?.entity?.id };
  }

  async compareFaceToDocument(input: { document: Buffer; selfie: Buffer; firstName?: string; lastName?: string }): Promise<FaceMatchResult> {
    if (!this.isEnabled('faceMatch')) throw new ServiceUnavailableException('Dojah face matching is not enabled for this account');
    const response = await this.post('/api/v1/kyc/photoid/verify', {
      photoid_image: input.document.toString('base64'), selfie_image: input.selfie.toString('base64'),
      ...(input.firstName ? { first_name: input.firstName } : {}), ...(input.lastName ? { last_name: input.lastName } : {}),
    }, 'face matching');
    const result = response?.entity?.selfie || {}; const confidence = typeof result.confidence_value === 'number' ? result.confidence_value : undefined;
    const threshold = Number(this.config.get<string>('DOJAH_FACE_MATCH_THRESHOLD') || 60);
    return { passed: result.match === true && (confidence === undefined || confidence >= threshold), confidence, provider_reference: response?.entity?.reference || response?.entity?.id };
  }

  async screenAml(input: { name: string; dateOfBirth?: string; nationality?: string; idNumber?: string }): Promise<AmlResult> {
    if (!this.isEnabled('amlScreening')) throw new ServiceUnavailableException('Dojah AML screening is not enabled for this account');
    const response = await this.post('/api/v2/aml/screening', {
      schema: 'individual', properties: { names: input.name, date_of_birth: input.dateOfBirth, nationality: input.nationality, id_number: input.idNumber || '' },
      screening_options: { pep_check: true, sanction: true, adverse_media_check: true },
    }, 'AML screening');
    const entity = response?.entity || {}; const status = String(entity.match_status || 'No Match');
    return { passed: status === 'No Match', match_status: status, risk_level: entity.risk_level, provider_reference: entity.entity_id || entity.reference };
  }

  private async post(path: string, data: Record<string, unknown>, label: string): Promise<any> {
    try {
      const response = await axios.post(`${this.baseUrl}${path}`, data, { headers: this.headers, timeout: 30000, maxContentLength: 10 * 1024 * 1024, maxBodyLength: 10 * 1024 * 1024 });
      return response.data;
    } catch (error) { this.handleError(error, label); }
  }

  private handleError(error: unknown, label: string): never {
    if (error instanceof AxiosError) {
      const status = error.response?.status; const detail = (error.response?.data as { error?: string } | undefined)?.error ?? error.message;
      this.logger.error(`Dojah ${label} failed (${status ?? 'no response'}): ${detail}`);
      if ([400, 404, 422].includes(status ?? 0)) throw new BadRequestException(`We could not complete ${label}. Please check the submitted details and try again.`);
    } else this.logger.error(`Dojah ${label} failed: unexpected error`);
    throw new ServiceUnavailableException('Identity verification is temporarily unavailable. Please try again later.');
  }
}