import { Injectable, Logger, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import axios, { AxiosError } from 'axios';
import type {
  AmlResult,
  DocumentAnalysisResult,
  FaceMatchResult,
  ForeignIdentityResult,
  IdentityRecord,
  LivenessResult,
} from './kyc.types';
import type { ForeignIdentityRoute } from './foreign-identity.registry';

// VOVE ID (https://docs.voveid.com).
//
// Auth: a private API key sent in the `x-api-key` header. Sandbox and production use different
// hosts AND different keys (sandbox: api.voveid.net, production: api.voveid.com).
//
// How VOVE ID differs from the previous provider:
//   * KYC is session based. The backend creates a session (POST /v2/sessions) and hands the
//     short-lived token to the client SDK, which runs document capture + liveness + face match
//     inside ONE journey configured as a "flow" in the VOVE dashboard. The result is read back
//     on the server with GET /v2/users/{refId}. SDK callbacks are never trusted.
//   * NIN/BVN (and Ghana) lookups are "Government Registry Check" steps inside a flow. We create a
//     session that carries the identifier, then read the check verdict with GET /v2/users/{refId}.
//   * There is no stand-alone face-compare endpoint: face matching happens inside the flow, so
//     the server-side face-match feature is always off here.
//   * AML uses its own unversioned API: POST /aml/case.
export interface LivenessSession { sessionId: string; sessionToken: string; }
export interface DocumentCaptureSession { sessionId: string; sessionToken: string; }
export interface SdkLivenessResult {
  state: 'pending' | 'passed' | 'failed';
  faceImage?: string;
  provider_reference?: string;
}

/** Foreign (non-NG) registry route: which VOVE registry check and flow to use. */
export interface VoveForeignRoute extends ForeignIdentityRoute {
  registry: string;
  flow_id?: string;
}

const SANDBOX_ORIGIN = 'https://api.voveid.net';
const LIVE_ORIGIN = 'https://api.voveid.com';
const MAX_FETCHED_IMAGE_BYTES = 6 * 1024 * 1024;
const GENERIC_UNAVAILABLE = 'Identity verification is temporarily unavailable. Please try again later.';

// Registries VOVE documents for API collection (NIN/BVN for NG, Ghana card/voter/passport for GH).
const SUPPORTED_REGISTRIES: Record<string, string[]> = {
  NG: ['NIN', 'BVN'],
  GH: ['CARD', 'VOTER_ID', 'PASSPORT'],
};

// Document-integrity signals returned by VOVE. Anything outside these sets is routed to a human.
const OK_DIGITAL_ID = new Set(['LIKELY_PHYSICAL_ID']);
const OK_FACE_ON_DOCUMENT = new Set(['LIKELY_ORIGINAL_FACE', 'NOT_AVAILABLE', 'OCR_TEMPLATE_DOES_NOT_SUPPORT_DETECTION']);
const OK_TEXT_ON_DOCUMENT = new Set(['LIKELY_ORIGINAL_TEXT', 'NOT_AVAILABLE']);
const OK_MRZ = new Set(['SUCCESS', 'NO_MRZ_SPECIFIED_BY_TEMPLATE']);

type RegistryCheck = {
  country?: string;
  registry?: string;
  status?: string;
  data?: Record<string, any> | null;
  result?: { outcome?: string; verificationStatus?: string; verificationReason?: string };
};

@Injectable()
export class VoveService {
  private readonly logger = new Logger(VoveService.name);
  private foreignRoutes?: Map<string, VoveForeignRoute>;

  constructor(private config: ConfigService) {}

  // ── configuration ──────────────────────────────────────────────

  private get origin(): string {
    const override = this.config.get<string>('VOVE_API_BASE_URL');
    if (override) return override.replace(/\/+$/, '');
    return this.config.get<string>('VOVE_ENV') === 'live' ? LIVE_ORIGIN : SANDBOX_ORIGIN;
  }

  private get headers() {
    const key = this.config.get<string>('VOVE_API_KEY');
    if (!key) {
      this.logger.error('VOVE_API_KEY is not configured');
      throw new ServiceUnavailableException(GENERIC_UNAVAILABLE);
    }
    return { 'x-api-key': key, 'content-type': 'application/json', accept: 'application/json' };
  }

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('VOVE_API_KEY'));
  }

  private flag(name: string): boolean {
    const value = this.config.get<boolean | string>(name);
    return value === true || value === 'true';
  }

  private text(name: string): string | undefined {
    const value = this.config.get<string>(name);
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  }

  private number(name: string, fallback: number): number {
    const value = Number(this.config.get(name));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }

  // Face matching runs INSIDE the VOVE flow (match level is set on the flow in the dashboard),
  // so a separate server-side face-match feature never exists. Uploaded-image document analysis
  // does not exist either; document capture is the SDK journey and uploads go to manual review.
  isEnabled(name: 'documentAnalysis' | 'liveness' | 'faceMatch' | 'amlScreening'): boolean {
    switch (name) {
      case 'amlScreening': return this.flag('VOVE_AML_SCREENING_ENABLED') && Boolean(this.text('VOVE_AML_FLOW_ID'));
      case 'liveness': return this.flag('VOVE_LIVENESS_ENABLED') && Boolean(this.publicKey) && Boolean(this.text('VOVE_LIVENESS_FLOW_ID'));
      default: return false;
    }
  }

  documentCaptureEnabled(): boolean {
    return this.flag('VOVE_DOCUMENT_CAPTURE_ENABLED') && Boolean(this.publicKey);
  }

  // A captured document is only auto-approved when this is on. Keep false until you have seen real
  // sandbox/live results and trust the flow's face-match level and integrity checks.
  documentAutoPass(): boolean { return this.flag('VOVE_DOCUMENT_AUTO_PASS'); }

  get publicKey(): string | undefined { return this.text('VOVE_PUBLIC_KEY'); }
  get isSandbox(): boolean { return this.config.get<string>('VOVE_ENV') !== 'live'; }

  // ── government registry lookups (NIN / BVN / Ghana) ────────────

  async lookup(kind: 'bvn' | 'nin', number: string): Promise<IdentityRecord> {
    const label = kind.toUpperCase();
    const flowId = this.text(kind === 'bvn' ? 'VOVE_BVN_FLOW_ID' : 'VOVE_NIN_FLOW_ID');
    if (!flowId) {
      this.logger.error(`VOVE_${label}_FLOW_ID is not configured`);
      throw new ServiceUnavailableException(GENERIC_UNAVAILABLE);
    }
    const check = await this.runRegistryCheck({ flowId, country: 'NG', registry: label, identifier: number, label });
    const data = check.data ?? undefined;
    const first = typeof data?.firstName === 'string' ? data.firstName.trim() : '';
    const last = typeof data?.lastName === 'string' ? data.lastName.trim() : '';
    if (!first || !last) {
      throw new ServiceUnavailableException('Identity verification returned an incomplete or unconfirmed result. Please try again later.');
    }
    return { first_name: first, middle_name: typeof data?.middleName === 'string' ? data.middleName : '', last_name: last };
  }

  findForeignRoute(countryCode: string, identityType: string): VoveForeignRoute | undefined {
    if (!this.foreignRoutes) {
      this.foreignRoutes = new Map();
      const raw = this.text('VOVE_FOREIGN_IDENTITY_ROUTES') || '[]';
      try {
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error('must be a JSON array');
        for (const entry of parsed) {
          if (!entry || typeof entry !== 'object') throw new Error('each route must be an object');
          const item = entry as Record<string, unknown>;
          if (typeof item.country_code !== 'string' || !/^[A-Za-z]{2}$/.test(item.country_code) ||
              typeof item.identity_type !== 'string' || !/^[A-Za-z0-9_-]{2,50}$/.test(item.identity_type) ||
              typeof item.registry !== 'string') {
            throw new Error('each route needs country_code, identity_type and registry');
          }
          const country = item.country_code.toUpperCase();
          const registry = item.registry.toUpperCase();
          if (!SUPPORTED_REGISTRIES[country]?.includes(registry)) {
            throw new Error(`registry ${registry} is not supported for ${country}`);
          }
          const type = item.identity_type.toLowerCase();
          this.foreignRoutes.set(`${country}:${type}`, {
            country_code: country,
            identity_type: type,
            registry,
            flow_id: typeof item.flow_id === 'string' && item.flow_id.trim() ? item.flow_id.trim() : undefined,
            path: '/v2/sessions',
            method: 'POST',
          });
        }
      } catch (error) {
        this.logger.error(`Invalid VOVE_FOREIGN_IDENTITY_ROUTES: ${error instanceof Error ? error.message : 'invalid JSON'}`);
        this.foreignRoutes.clear();
      }
    }
    return this.foreignRoutes.get(`${countryCode.trim().toUpperCase()}:${identityType.trim().toLowerCase()}`);
  }

  // FAIL CLOSED: only an explicit "verified" verdict passes. Anything else returns a failed result
  // so the caller asks for the document upload instead.
  async lookupForeign(route: VoveForeignRoute, input: { identityNumber: string; dateOfBirth?: string; firstName?: string; lastName?: string }): Promise<ForeignIdentityResult> {
    const label = `foreign ${route.country_code} ${route.identity_type} lookup`;
    const check = await this.runRegistryCheck({
      flowId: route.flow_id,
      country: route.country_code,
      registry: route.registry,
      identifier: input.identityNumber,
      label,
      allowNotVerified: true,
    });
    const data = check.data ?? undefined;
    const verified = check.result?.outcome === 'verified' && check.result?.verificationStatus === 'verified';
    return {
      passed: verified,
      first_name: typeof data?.firstName === 'string' ? data.firstName : undefined,
      middle_name: typeof data?.middleName === 'string' ? data.middleName : undefined,
      last_name: typeof data?.lastName === 'string' ? data.lastName : undefined,
      reason: verified ? undefined : (check.result?.verificationReason || 'Record could not be verified'),
    };
  }

  // Creates a one-off session that carries the identifier, then waits for the registry step to
  // reach a verdict. The flow behind `flowId` must contain ONLY an API-sourced Government Registry
  // Check (no document/selfie steps, no required face match), otherwise the check never becomes
  // current without a client journey and this times out.
  private async runRegistryCheck(input: {
    flowId?: string; country: string; registry: string; identifier: string; label: string; allowNotVerified?: boolean;
  }): Promise<RegistryCheck> {
    const refId = `reg-${input.registry.toLowerCase()}-${randomUUID()}`;
    await this.post('/v2/sessions', {
      refId,
      ...(input.flowId ? { flowId: input.flowId } : {}),
      forceCreation: true,
      governmentRegistryChecks: [{ country: input.country, registry: input.registry, identifier: input.identifier }],
    }, input.label);

    const timeoutMs = this.number('VOVE_LOOKUP_TIMEOUT_MS', 20000);
    const intervalMs = this.number('VOVE_LOOKUP_POLL_INTERVAL_MS', 1500);
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const user = await this.get(`/v2/users/${encodeURIComponent(refId)}`, {}, input.label, true);
      const checks: RegistryCheck[] = Array.isArray(user?.governmentRegistryChecks) ? user.governmentRegistryChecks : [];
      const check = checks.find((c) => String(c?.country ?? '').toUpperCase() === input.country &&
        (!c?.registry || String(c.registry).toUpperCase() === input.registry));
      const outcome = check?.result?.outcome;
      const reason = check?.result?.verificationReason;

      if (check && outcome === 'verified' && check.result?.verificationStatus === 'verified') return check;

      if (check && outcome === 'provider_error') {
        this.logger.error(`VOVE ${input.label} provider error (${reason ?? 'unknown'})`);
        if (reason === 'provider_authentication_failed') {
          this.logger.error('VOVE registry provider rejected the credentials for this organization');
        }
        throw new ServiceUnavailableException(GENERIC_UNAVAILABLE);
      }
      if (check && outcome === 'not_verified') {
        if (input.allowNotVerified) return check;
        if (reason === 'registry_record_not_found') {
          throw new BadRequestException(`No record found for this ${input.registry}`);
        }
        if (reason === 'registry_cross_check_mismatch' || reason === 'provider_rejected_request') {
          throw new BadRequestException(`We could not complete ${input.label}. Please check the submitted details and try again.`);
        }
        throw new ServiceUnavailableException('Identity verification returned an incomplete or unconfirmed result. Please try again later.');
      }
      if (check && (check.status === 'failed' || check.status === 'skipped')) {
        throw new ServiceUnavailableException(GENERIC_UNAVAILABLE);
      }
      if (Date.now() >= deadline) {
        this.logger.error(`VOVE ${input.label} did not finish within ${timeoutMs}ms; check the flow only contains an API-sourced registry step`);
        throw new ServiceUnavailableException(GENERIC_UNAVAILABLE);
      }
      await this.delay(intervalMs);
    }
  }

  // ── unsupported stand-alone operations ─────────────────────────

  async analyzeDocument(_input: { image: Buffer; backImage?: Buffer; documentType?: string }): Promise<DocumentAnalysisResult> {
    // VOVE analyses documents inside its capture journey, not from an uploaded image.
    throw new ServiceUnavailableException('Uploaded-image document analysis is not available; use document capture or manual review');
  }

  async checkLiveness(_image: Buffer): Promise<LivenessResult> {
    throw new ServiceUnavailableException('Liveness requires the SDK session flow');
  }

  async compareFaceToDocument(_input: { document: Buffer; selfie: Buffer; firstName?: string; lastName?: string }): Promise<FaceMatchResult> {
    // Face matching happens inside the VOVE flow. Never a pass from here.
    return { passed: false, inconclusive: true, reason: 'Face matching is performed inside the VOVE ID flow; manual review required' };
  }

  // ── SDK sessions ───────────────────────────────────────────────

  private async createSession(refId: string, flowId: string | undefined, user?: { firstName?: string; lastName?: string }, label = 'verification session') {
    const body = await this.post('/v2/sessions', {
      refId,
      ...(flowId ? { flowId } : {}),
      forceCreation: true,
      ...(user && (user.firstName || user.lastName) ? { user } : {}),
    }, label);
    const token = body?.token;
    if (body?.success !== true || typeof token !== 'string' || !token) {
      throw new ServiceUnavailableException(GENERIC_UNAVAILABLE);
    }
    return { sessionId: refId, sessionToken: token };
  }

  // The flow behind VOVE_LIVENESS_FLOW_ID should hold the selfie/liveness journey you want here.
  async createLivenessSession(userReference?: string): Promise<LivenessSession> {
    return this.createSession(userReference ?? `liveness-${randomUUID()}`, this.text('VOVE_LIVENESS_FLOW_ID'), undefined, 'liveness session');
  }

  // The flow behind VOVE_KYC_FLOW_ID (or the organization default) should hold document capture +
  // liveness + face match at the match level you require.
  async createDocumentCaptureSession(refId: string, user?: { firstName?: string; lastName?: string }): Promise<DocumentCaptureSession> {
    return this.createSession(refId, this.text('VOVE_KYC_FLOW_ID'), user, 'document capture session');
  }

  // Read with OUR api key, never taken from the browser. Anything that is not an explicit
  // "successful" stays pending (and the client eventually falls back to manual review).
  async getLivenessResult(sessionId: string): Promise<SdkLivenessResult> {
    const user = await this.get(`/v2/users/${encodeURIComponent(sessionId)}`, {}, 'liveness result', true);
    if (!user || String(user.status ?? '').toLowerCase() !== 'successful') return { state: 'pending' };
    const media = await this.getDocumentMedia(sessionId);
    return {
      state: 'passed',
      faceImage: typeof media?.selfie === 'string' ? media.selfie : undefined,
      provider_reference: typeof user._id === 'string' ? user._id : sessionId,
    };
  }

  // Result of a document-capture journey, reshaped into the record VerificationService reads.
  // `provider_state` is 'pending' until VOVE reports the session as successful; `integrity_ok`
  // is false whenever a document-authenticity or face-match-level signal needs a human.
  async getIdentityRecord(refId: string): Promise<Record<string, any> | undefined> {
    const user = await this.get(`/v2/users/${encodeURIComponent(refId)}`, {}, 'verification result', true);
    if (!user || typeof user !== 'object') return undefined;
    const rawStatus = String(user.status ?? '');
    const record: Record<string, any> = {
      method: 'documentcapture',
      // The refId is generated by us and bound to the account, so the result is linked by construction.
      metadata: { domyheritage_session_id: refId },
      status: rawStatus,
      provider_state: rawStatus.toLowerCase() === 'successful' ? 'complete' : 'pending',
    };
    if (record.provider_state === 'pending') return record;

    const docs: any[] = Array.isArray(user.documents) ? user.documents : [];
    const doc = docs.find((d) => d?.stepId === 'ID_DOCUMENT') ?? docs.find((d) => d?.stepId === 'DRIVING_LICENSE') ?? docs[0];
    if (!doc) return { ...record, integrity_ok: false, integrity_notes: ['no document record returned'] };

    const notes: string[] = [];
    if (doc.digitalIDSpoof !== undefined && !OK_DIGITAL_ID.has(doc.digitalIDSpoof)) notes.push(`digital ID check: ${doc.digitalIDSpoof}`);
    if (doc.faceOnDocumentSpoof !== undefined && !OK_FACE_ON_DOCUMENT.has(doc.faceOnDocumentSpoof)) notes.push(`face on document: ${doc.faceOnDocumentSpoof}`);
    if (doc.textOnDocumentSpoof !== undefined && !OK_TEXT_ON_DOCUMENT.has(doc.textOnDocumentSpoof)) notes.push(`text on document: ${doc.textOnDocumentSpoof}`);
    if (doc.mrzStatus !== undefined && !OK_MRZ.has(doc.mrzStatus)) notes.push(`MRZ: ${doc.mrzStatus}`);
    const minLevel = this.number('VOVE_MIN_FACE_MATCH_LEVEL', 5);
    if (typeof doc.matchLevel === 'number' && doc.matchLevel < minLevel) notes.push(`face match level ${doc.matchLevel} below ${minLevel}`);

    const media = await this.getDocumentMedia(refId);
    const mediaDoc = Array.isArray(media?.documents)
      ? media.documents.find((m: any) => m?.stepId === doc.stepId) ?? media.documents[0]
      : undefined;
    const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
    return {
      ...record,
      firstName: str(doc.firstName),
      lastName: str(doc.lastName),
      fullName: str(doc.fullName),
      documentNumber: str(doc.idNumber),
      dateOfBirth: str(doc.dateOfBirth),
      dateOfExpiry: str(doc.dateOfExpiration),
      documentType: str(doc.type),
      Country: str(doc.issuingCountry),
      fullDocumentFrontImage: str(mediaDoc?.front),
      match_level: typeof doc.matchLevel === 'number' ? doc.matchLevel : undefined,
      integrity_ok: notes.length === 0,
      integrity_notes: notes,
    };
  }

  // Document and selfie media is sensitive: fetched only when needed and never logged.
  private async getDocumentMedia(refId: string): Promise<Record<string, any> | undefined> {
    try {
      const media = await this.get(`/v2/users/${encodeURIComponent(refId)}/documents`, {}, 'document media', true);
      return media && typeof media === 'object' ? media : undefined;
    } catch {
      return undefined;
    }
  }

  // Images arrive as base64 / data URIs. Only https *.voveid.net / *.voveid.com URLs are fetched.
  async fetchImageBuffer(reference: string): Promise<Buffer | undefined> {
    try {
      if (/^https:\/\//i.test(reference)) {
        const host = new URL(reference).hostname;
        const trusted = ['voveid.net', 'voveid.com'].some((d) => host === d || host.endsWith(`.${d}`));
        if (!trusted) return undefined;
        const response = await axios.get<ArrayBuffer>(reference, { responseType: 'arraybuffer', timeout: 20000, maxContentLength: MAX_FETCHED_IMAGE_BYTES });
        return Buffer.from(response.data);
      }
      const base64 = reference.replace(/^data:[^;]+;base64,/, '');
      if (!/^[A-Za-z0-9+/=\s]+$/.test(base64)) return undefined;
      const buffer = Buffer.from(base64, 'base64');
      return buffer.length && buffer.length <= MAX_FETCHED_IMAGE_BYTES ? buffer : undefined;
    } catch {
      this.logger.warn('Could not read an image returned by VOVE ID');
      return undefined;
    }
  }

  // ── AML ────────────────────────────────────────────────────────

  // Creates a persistent AML case from an existing AML flow (VOVE_AML_FLOW_ID).
  // FAIL CLOSED: only an explicit NO_MATCH passes. IN_REVIEW, REJECTED, CLEARED, an unknown
  // status or a malformed response all go to an administrator. NO_MATCH describes the configured
  // search only, not universal clearance.
  async screenAml(input: { name: string; dateOfBirth?: string; nationality?: string; idNumber?: string }): Promise<AmlResult> {
    if (!this.isEnabled('amlScreening')) throw new ServiceUnavailableException('AML screening is not enabled for this account');
    const refId = `aml-${randomUUID()}`;
    const dob = this.toVoveDate(input.dateOfBirth);
    const body = await this.post('/aml/case', {
      flowId: this.text('VOVE_AML_FLOW_ID'),
      screeningData: { name: input.name, ...(dob ? { dob } : {}) },
      refId,
    }, 'AML screening');

    const reference: string | undefined = typeof body?.id === 'string' ? body.id : undefined;
    const rawStatus = typeof body?.status === 'string' ? body.status : '';
    const evidence = { provider_status: rawStatus || null, case_ref: refId, flow_id: this.text('VOVE_AML_FLOW_ID') ?? null };

    if (!reference || !rawStatus) {
      this.logger.warn('VOVE AML result not usable: response missing id or status');
      return { passed: false, status: 'incomplete', match_status: 'Incomplete', reason: 'Provider response was missing or unsuccessful', provider_reference: reference, evidence };
    }
    if (rawStatus === 'NO_MATCH') {
      return { passed: true, status: 'clear', match_status: 'No Match', provider_reference: reference, evidence };
    }
    if (rawStatus === 'IN_REVIEW') {
      return { passed: false, status: 'review', match_status: 'Potential Match', reason: 'A possible match needs manual review in the VOVE ID dashboard', provider_reference: reference, evidence };
    }
    return { passed: false, status: 'review', match_status: 'Review Required', reason: `Provider status "${rawStatus}" is not treated as clear`, provider_reference: reference, evidence };
  }

  // VOVE dates are DD.MM.YYYY; the app stores ISO dates.
  private toVoveDate(value?: string): string | undefined {
    const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[3]}.${match[2]}.${match[1]}` : undefined;
  }

  // ── HTTP helpers ───────────────────────────────────────────────

  protected delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // `allowNotFound`: an unknown refId (404) returns undefined instead of an error.
  private async get(path: string, params: Record<string, string>, label: string, allowNotFound = false): Promise<any> {
    try {
      const response = await axios.get(`${this.origin}${path}`, { headers: this.headers, params, timeout: 30000, maxContentLength: 15 * 1024 * 1024 });
      return response.data;
    } catch (error) {
      if (allowNotFound && error instanceof AxiosError && error.response?.status === 404) return undefined;
      this.handleError(error, label);
    }
  }

  private async post(path: string, data: Record<string, unknown>, label: string): Promise<any> {
    try {
      const response = await axios.post(`${this.origin}${path}`, data, {
        headers: this.headers,
        timeout: 30000,
        maxContentLength: 10 * 1024 * 1024,
        maxBodyLength: 10 * 1024 * 1024,
      });
      return response.data;
    } catch (error) {
      this.handleError(error, label);
    }
  }

  private handleError(error: unknown, label: string): never {
    if (error instanceof AxiosError) {
      const status = error.response?.status;
      const providerMessage = (error.response?.data as { message?: unknown } | undefined)?.message;
      const safeMessage = typeof providerMessage === 'string' ? providerMessage.slice(0, 200) : 'request failed';
      this.logger.error(`VOVE ID ${label} failed (${status ?? 'no response'}): ${safeMessage}`);
      if (status === 401 || status === 403) {
        this.logger.error('VOVE ID rejected the credentials: check VOVE_API_KEY and that VOVE_ENV (sandbox/live) matches the environment the key was created in');
      }
      if (status === 429) this.logger.error('VOVE ID rate limit reached');
      if ([400, 404, 422].includes(status ?? 0)) {
        throw new BadRequestException(`We could not complete ${label}. Please check the submitted details and try again.`);
      }
    } else if (error instanceof BadRequestException || error instanceof ServiceUnavailableException) {
      throw error;
    } else this.logger.error(`VOVE ID ${label} failed: unexpected error`);
    throw new ServiceUnavailableException(GENERIC_UNAVAILABLE);
  }
}
