import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
  ConflictException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { randomUUID } from 'crypto';
import {
  KycDocumentPurpose,
  KycStatus,
  KycVerificationMethod,
  KycCheckStatus,
  KycCheckType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { VerifyBvnDto } from './dto/verify-bvn.dto';
import { VerifyNinDto } from './dto/verify-nin.dto';
import { VerifyForeignIdentityDto } from './dto/verify-foreign-identity.dto';
import { DocumentSidesDto, DocumentTypeDto, UploadDocumentDto } from './dto/upload-document.dto';
import { CompleteDocumentCaptureDto } from './dto/complete-document-capture.dto';
import { KycVerificationMethodRequestDto } from './dto/verification-method.dto';
import { hashIdentityNumber, lastFour, namesMatch } from './kyc.helpers';
import type { FaceMatchResult, LivenessResult } from './kyc.types';
import { KycProviderService } from './kyc-provider.service';
import { PdfRendererService } from './pdf-renderer.service';
import { MAX_PRIVATE_DOCUMENT_SIZE, UploadService } from '../upload/upload.service';
import { PaginationDto } from '../common/dto/pagination.dto';

type IdentityKind = 'bvn' | 'nin';

// KYC files live in their own private Cloudinary folder.
const KYC_STORAGE_FOLDER = 'domyheritage/kyc';
// How long an admin's signed document link works. Short on purpose: the link
// is a bearer link, so anyone who gets hold of it can open the file until then.
const KYC_VIEW_URL_TTL_SECONDS = 5 * 60;
// Action name written to the audit_logs table whenever an admin opens a KYC selfie.
const KYC_SELFIE_VIEWED_ACTION = 'VIEW_KYC_SELFIE';
// Written when a KYC identity matches a deleted account (re-enrolment review).
const KYC_MATCHED_DELETED_ACCOUNT_ACTION = 'KYC_MATCHED_DELETED_ACCOUNT';

// VOVE ID session tokens last 30 minutes by default; our own binding is kept shorter than that.
const KYC_LIVENESS_SESSION_TTL_MS = 15 * 60 * 1000;
const KYC_DOCUMENT_CAPTURE_SESSION_TTL_MS = 15 * 60 * 1000;
// How long a client should wait before asking for a document-capture result again.
const KYC_RESULT_RETRY_AFTER_SECONDS = 3;

const PRIMARY_IDENTITY_TYPES = new Set<DocumentTypeDto>([
  DocumentTypeDto.national_id,
  DocumentTypeDto.drivers_license,
  DocumentTypeDto.international_passport,
  DocumentTypeDto.voters_card,
]);
const ADDRESS_TYPES = new Set<DocumentTypeDto>([
  DocumentTypeDto.proof_of_address,
  DocumentTypeDto.utility_bill,
  DocumentTypeDto.bank_statement,
]);

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private readonly kycProvider: KycProviderService,
    private uploadService: UploadService,
    private pdfRenderer: PdfRendererService,
  ) {}

  private get kycHashSecret(): string {
    const secret = this.config.get<string>('KYC_HASH_SECRET');
    if (!secret || secret.length < 32) {
      this.logger.error('KYC_HASH_SECRET is missing or shorter than 32 characters');
      throw new InternalServerErrorException(
        'Identity verification is temporarily unavailable',
      );
    }
    return secret;
  }

  async setVerificationMethod(userId: string, dto: KycVerificationMethodRequestDto) {
    const method = dto.method as KycVerificationMethod;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        kyc_verification_method: true,
        bvn_hash: true,
        bvn: true,
        nin_hash: true,
        nin: true,
        verification_documents: { select: { id: true }, take: 1 },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const hasStarted = Boolean(
      user.bvn_hash || user.bvn || user.nin_hash || user.nin ||
      user.verification_documents.length,
    );
    if (user.kyc_verification_method && user.kyc_verification_method !== method) {
      throw new ConflictException(
        'A different KYC verification method has already been started for this account',
      );
    }
    if (hasStarted && !user.kyc_verification_method) {
      throw new ConflictException(
        'This account already has KYC activity. Continue with the existing verification method',
      );
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { kyc_verification_method: method },
    });
    return {
      message: `KYC verification method selected: ${method}`,
      verification_method: method,
    };
  }

  private async ensureMethod(
    userId: string,
    expected: KycVerificationMethod,
    persist = true,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        kyc_verification_method: true,
        bvn_hash: true,
        bvn: true,
        nin_hash: true,
        nin: true,
        verification_documents: { select: { id: true }, take: 1 },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const hasExistingActivity = Boolean(
      user.bvn_hash || user.bvn || user.nin_hash || user.nin ||
      user.verification_documents.length,
    );
    const current = user.kyc_verification_method;
    if (current && current !== expected) {
      throw new ConflictException(
        `This account is using the ${current} KYC verification route`,
      );
    }
    if (!current && hasExistingActivity) {
      const inferred = user.bvn_hash || user.bvn || user.nin_hash || user.nin
        ? KycVerificationMethod.identity_number
        : KycVerificationMethod.document;
      if (inferred !== expected) {
        throw new ConflictException(
          `This account is using the ${inferred} KYC verification route`,
        );
      }
    }
    if (!current && persist) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { kyc_verification_method: expected },
      });
    }
  }

  private async verifyIdentity(userId: string, kind: IdentityKind, number: string) {
    await this.ensureMethod(userId, KycVerificationMethod.identity_number);
    const label = kind.toUpperCase();
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        bvn: true,
        bvn_hash: true,
        nin: true,
        nin_hash: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const alreadyVerified = kind === 'bvn' ? user.bvn_hash || user.bvn : user.nin_hash || user.nin;
    if (alreadyVerified) {
      throw new ConflictException(`${label} already verified for this account`);
    }
    const hash = hashIdentityNumber(number, this.kycHashSecret);
    const duplicate = await this.prisma.user.findFirst({
      where: {
        id: { not: userId },
        OR: kind === 'bvn' ? [{ bvn_hash: hash }, { bvn: number }] : [{ nin_hash: hash }, { nin: number }],
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException(`${label} already associated with another account`);
    }
    const identity = await this.kycProvider.lookup(kind, number);
    if (!namesMatch(user, identity)) {
      this.logger.warn(`${label} name mismatch for user ${userId}`);
      throw new BadRequestException(
        `${label} details do not match your registered name. Please make sure your account name matches your official record.`,
      );
    }
    try {
      const retained = await this.findRetainedIdentity(hash);
      await this.prisma.$transaction(async (tx) => {
        if (retained) {
          await this.flagRetainedIdentityMatch(tx, userId, kind, retained);
        }

        await tx.user.update({
          where: { id: userId },
          data:
            kind === 'bvn'
              ? { bvn_hash: hash, bvn_last4: lastFour(number) }
              : { nin_hash: hash, nin_last4: lastFour(number) },
        });

        await tx.verificationDocument.create({
          data: {
            user_id: userId,
            document_type: kind,
            document_purpose: KycDocumentPurpose.primary_identity,
            document_url: `${kind}:****${lastFour(number)}`,
            status: 'approved',
            reviewed_at: new Date(),
          },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`${label} already associated with another account`);
      }
      throw error;
    }
    const kycStatus = await this.recomputeKycStatus(this.prisma, userId);
    this.logger.log(`${label} verified for user ${userId} (kyc_status: ${kycStatus})`);
    return {
      message: `${label} verified successfully`,
      kyc_status: kycStatus,
      data: { first_name: identity.first_name, last_name: identity.last_name },
    };
  }

  // ── Deleted-account identity matches ─────────────────────
  // A deleted account's identity hashes live in retained_identities. The same
  // person may verify a new account (re-enrolment), so a match is allowed but
  // recorded in audit_logs for compliance review.
  private findRetainedIdentity(hash: string) {
    return this.prisma.retainedIdentity.findFirst({
      where: { identity_hash: hash },
      select: { id: true, user_id: true, kind: true },
      orderBy: { retained_at: 'desc' },
    });
  }

  private flagRetainedIdentityMatch(
    db: PrismaService | Prisma.TransactionClient,
    userId: string,
    kind: string,
    retained: { id: string; user_id: string },
  ) {
    this.logger.warn(
      `KYC ${kind} for user ${userId} matches deleted account ${retained.user_id}`,
    );
    return db.auditLog.create({
      data: {
        user_id: userId,
        action: KYC_MATCHED_DELETED_ACCOUNT_ACTION,
        reason: 'Identity matches a deleted account; review required',
        details: {
          kind,
          deleted_user_id: retained.user_id,
          retained_identity_id: retained.id,
        },
      },
    });
  }

  verifyBvn(userId: string, dto: VerifyBvnDto) {
    return this.verifyIdentity(userId, 'bvn', dto.bvn);
  }

  verifyNin(userId: string, dto: VerifyNinDto) {
    return this.verifyIdentity(userId, 'nin', dto.nin);
  }

  async verifyForeignIdentity(userId: string, dto: VerifyForeignIdentityDto) {
    const countryCode = dto.country_code.toUpperCase();
    const identityType = dto.identity_type.trim().toLowerCase();
    const route = this.kycProvider.findForeignRoute(countryCode, identityType);
    const fallback = (message: string) => ({
      verified: false,
      fallback_required: true,
      verification_method: KycVerificationMethod.document,
      message,
    });
    if (!route) {
      return fallback(
        'This country and identity type are not configured for government lookup. Upload the identity document for document verification.',
      );
    }

    // Check only. The method is saved after the lookup PASSES. If it were saved
    // here, a failed lookup would lock the user on the identity_number route and
    // the document fallback would be refused with a 409.
    await this.ensureMethod(userId, KycVerificationMethod.identity_number, false);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { first_name: true, last_name: true },
    });
    if (!user) throw new NotFoundException('User not found');

    // Same protection as BVN/NIN: one foreign identity number, one account.
    // Only a keyed hash is kept, inside the check's JSON result.
    const identityHash = hashIdentityNumber(
      `${countryCode}:${identityType}:${dto.identity_number.replace(/\s+/g, '').toUpperCase()}`,
      this.kycHashSecret,
    );
    const duplicate = await this.prisma.kycCheck.findFirst({
      where: {
        user_id: { not: userId },
        type: KycCheckType.government_lookup,
        status: KycCheckStatus.passed,
        identity_hash: identityHash,
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException('This identity number is already associated with another account');
    }

    let result;
    try {
      result = await this.kycProvider.lookupForeign(route, {
        identityNumber: dto.identity_number,
        dateOfBirth: dto.date_of_birth,
        firstName: user.first_name,
        lastName: user.last_name,
      });
    } catch (error) {
      await this.saveCheck({
        userId,
        type: KycCheckType.government_lookup,
        status: KycCheckStatus.inconclusive,
        issuingCountry: countryCode,
        documentType: identityType,
        result: { identity_number_last4: dto.identity_number.slice(-4) },
        reviewReason: 'Foreign government lookup was unavailable; document fallback required',
      });
      return fallback(
        'The foreign identity number could not be resolved automatically. Upload the identity document for verification.',
      );
    }

    // The provider may report its own name validation (name_validated); otherwise names are compared here.
    const nameMatches = result.name_validated !== undefined
      ? result.name_validated
      : Boolean(
        result.first_name && result.last_name &&
        namesMatch(user, {
          first_name: result.first_name,
          middle_name: result.middle_name ?? '',
          last_name: result.last_name,
        }),
      );
    const passed = result.passed && nameMatches;
    await this.saveCheck({
      userId,
      type: KycCheckType.government_lookup,
      status: passed ? KycCheckStatus.passed : KycCheckStatus.inconclusive,
      issuingCountry: countryCode,
      documentType: identityType,
      providerReference: result.provider_reference,
      result: {
        passed,
        identity_number_last4: dto.identity_number.slice(-4),
        // Only stored for a passed check, so a failed attempt never blocks the real owner.
        ...(passed ? { identity_hash: identityHash } : {}),
        name_match: nameMatches,
        first_name: result.first_name,
        last_name: result.last_name,
        reason: result.reason,
      },
      reviewReason: passed ? undefined : 'Foreign lookup failed or the returned name did not match',
      ...(passed ? { identityHash } : {}),
    });

    if (!passed) {
      return fallback(
        'The foreign identity number could not be verified conclusively. Upload the identity document for verification.',
      );
    }
    const retained = await this.findRetainedIdentity(identityHash);
    if (retained) {
      await this.flagRetainedIdentityMatch(this.prisma, userId, 'foreign_id', retained);
    }

    // Passed: now it is safe to lock the account onto this route.
    await this.ensureMethod(userId, KycVerificationMethod.identity_number, true);
    const kycStatus = await this.recomputeKycStatus(this.prisma, userId);
    return {
      verified: true,
      fallback_required: false,
      kyc_status: kycStatus,
      message: 'Foreign identity number verified successfully',
    };
  }

  private getDocumentPurpose(dto: UploadDocumentDto): KycDocumentPurpose {
    const type = dto.document_type as DocumentTypeDto;
    const inferred = PRIMARY_IDENTITY_TYPES.has(type)
      ? KycDocumentPurpose.primary_identity
      : ADDRESS_TYPES.has(type)
        ? KycDocumentPurpose.proof_of_address
        : null;
    if (!inferred) {
      throw new BadRequestException(
        "Unsupported KYC document. Upload a passport, national ID, driver's licence, voter's card, or optional proof of address.",
      );
    }
    if (dto.document_purpose && dto.document_purpose !== inferred) {
      throw new BadRequestException('The document type does not match the selected document purpose');
    }
    return inferred;
  }

  private validateKycUpload(file: Express.Multer.File, dto: UploadDocumentDto): void {
    const allowed = new Set(['application/pdf', 'image/jpeg', 'image/png']);
    if (file.size > MAX_PRIVATE_DOCUMENT_SIZE) {
      throw new BadRequestException('KYC document must not exceed 4 MB');
    }
    if (!allowed.has(file.mimetype)) {
      throw new BadRequestException('KYC documents must be PDF, JPEG or PNG. PDF is the preferred format.');
    }
    const isPdf = file.buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'));
    const isJpeg = file.buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    const isPng = file.buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const matches = (file.mimetype === 'application/pdf' && isPdf) ||
      (file.mimetype === 'image/jpeg' && isJpeg) ||
      (file.mimetype === 'image/png' && isPng);
    if (!matches) {
      throw new BadRequestException('The file content does not match its type. Upload a real PDF, JPEG or PNG file.');
    }
    const requiresBothSides = dto.document_type === DocumentTypeDto.national_id ||
      dto.document_type === DocumentTypeDto.drivers_license;
    if (requiresBothSides && dto.document_sides !== DocumentSidesDto.front_back) {
      throw new BadRequestException(
        'National IDs and driver’s licences must include both front and back sides. Upload them together in one PDF or combined image and set document_sides to front_back.',
      );
    }
    if (dto.document_type === DocumentTypeDto.international_passport &&
      dto.document_sides && dto.document_sides !== DocumentSidesDto.identity_page) {
      throw new BadRequestException('An international passport upload must contain the identity-information page.');
    }
  }

  private async saveCheck(input: {
    userId: string;
    documentId?: string;
    type: KycCheckType;
    status: KycCheckStatus;
    issuingCountry?: string;
    documentType?: string;
    identityHash?: string;
    providerReference?: string;
    result?: Record<string, unknown>;
    reviewReason?: string;
    provider?: string | null;
  }) {
    try {
      return await this.prisma.kycCheck.create({
        data: {
          user_id: input.userId,
          verification_document_id: input.documentId,
          type: input.type,
          status: input.status,
          provider: input.provider !== undefined
            ? input.provider
            : input.type === KycCheckType.manual_review ? null : this.kycProvider.providerFor(input.type),
          provider_reference: input.providerReference,
          issuing_country: input.issuingCountry,
          document_type: input.documentType,
          identity_hash: input.identityHash,
          result: input.result as Prisma.InputJsonValue | undefined,
          review_reason: input.reviewReason,
        },
      });
    } catch (error) {
      if (input.identityHash && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This identity number is already associated with another account');
      }
      throw error;
    }
  }

  // Provider expiry dates may arrive in different shapes (2030-05-01, 01/05/2030).
  // If a date cannot be read we do not guess: the document goes to a human.
  private isExpired(value?: string): boolean {
    if (!value) return false;
    const dmy = value.trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
    const time = dmy
      ? Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]))
      : Date.parse(value);
    if (Number.isNaN(time)) return false;
    return time + 24 * 60 * 60 * 1000 <= Date.now();
  }

  private async runDocumentAnalysis(
    userId: string,
    documentId: string,
    file: Express.Multer.File,
    dto: UploadDocumentDto,
  ): Promise<{ status: KycCheckStatus; passed: boolean; reason?: string }> {
    const isPdf = file.mimetype === 'application/pdf';
    if (!this.kycProvider.isEnabled('documentAnalysis')) {
      await this.saveCheck({
        userId,
        documentId,
        type: KycCheckType.manual_review,
        status: KycCheckStatus.pending,
        issuingCountry: dto.issuing_country?.toUpperCase(),
        documentType: dto.document_type,
        reviewReason: 'Automatic document analysis is not enabled for this account',
      });
      return { status: KycCheckStatus.pending, passed: false, reason: 'manual review required' };
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { first_name: true, last_name: true },
    });
    if (!user) throw new NotFoundException('User not found');
    try {
      const pages = isPdf
        ? await this.pdfRenderer.renderFirstPages(file.buffer, 2)
        : [file.buffer];
      const result = await this.kycProvider.analyzeDocument({
        image: pages[0],
        backImage: pages[1],
        documentType: dto.document_type,
      });
      // A genuine document that belongs to someone else must not pass.
      const nameMatches = Boolean(
        result.first_name && result.last_name &&
        namesMatch(user, {
          first_name: result.first_name,
          middle_name: '',
          last_name: result.last_name,
        }),
      );
      const expired = this.isExpired(result.expiry_date);
      let status: KycCheckStatus;
      let reviewReason: string | undefined;
      if (!result.passed) {
        status = KycCheckStatus.failed;
        reviewReason = 'Document analysis is unavailable';
      } else if (expired) {
        status = KycCheckStatus.failed;
        reviewReason = 'The document has expired';
      } else if (!nameMatches) {
        status = KycCheckStatus.inconclusive;
        reviewReason = 'The name on the document could not be matched to the account name';
      } else {
        status = KycCheckStatus.passed;
      }
      await this.saveCheck({
        userId,
        documentId,
        type: KycCheckType.document_analysis,
        status,
        issuingCountry: dto.issuing_country?.toUpperCase(),
        documentType: dto.document_type,
        providerReference: result.provider_reference,
        result: {
          passed: result.passed,
          name_match: nameMatches,
          expired,
          detected_document_type: result.detected_document_type,
          issuing_country: result.issuing_country,
          document_number_last4: result.document_number?.slice(-4),
          date_of_birth: result.date_of_birth,
          expiry_date: result.expiry_date,
          reason: result.reason,
          raw_status: result.raw_status,
        },
        reviewReason,
      });
      return {
        status,
        passed: status === KycCheckStatus.passed,
        reason: reviewReason === 'The document has expired'
          ? 'document expired'
          : reviewReason === 'The name on the document could not be matched to the account name'
            ? 'name mismatch'
            : reviewReason === 'Document analysis is unavailable'
              ? 'document could not be verified'
              : undefined,
      };
    } catch (error) {
      this.logger.warn(`Document analysis unavailable for document ${documentId}; manual review required`);
      await this.saveCheck({
        userId,
        documentId,
        type: KycCheckType.manual_review,
        status: KycCheckStatus.pending,
        issuingCountry: dto.issuing_country?.toUpperCase(),
        documentType: dto.document_type,
        reviewReason: 'Automatic document analysis was unavailable',
      });
      return { status: KycCheckStatus.pending, passed: false, reason: 'automatic checks unavailable' };
    }
  }

  // Only fields that are safe to show the user. Never the storage reference.
  private toPublicDocument(document: {
    id: string;
    user_id: string;
    document_type: string;
    document_purpose: KycDocumentPurpose;
    status: string;
    mime_type: string | null;
    file_size: number | null;
    created_at: Date;
    reason?: string | null;
  }) {
    return {
      id: document.id,
      user_id: document.user_id,
      document_type: document.document_type,
      document_purpose: document.document_purpose,
      status: document.status,
      mime_type: document.mime_type,
      file_size: document.file_size,
      created_at: document.created_at,
      reason: document.reason ?? null,
    };
  }

  async uploadDocument(
    userId: string,
    file: Express.Multer.File | undefined,
    dto: UploadDocumentDto,
  ) {
    if (!file) {
      throw new BadRequestException('A document file is required');
    }
    this.validateKycUpload(file, dto);
    const purpose = this.getDocumentPurpose(dto);
    await this.ensureMethod(userId, KycVerificationMethod.document);
    if (purpose === KycDocumentPurpose.proof_of_address) {
      // Checked before the upload so a refused request leaves nothing in Cloudinary.
      const primary = await this.prisma.verificationDocument.findFirst({
        where: {
          user_id: userId,
          document_purpose: KycDocumentPurpose.primary_identity,
          status: { in: ['pending', 'approved'] },
        },
      });
      if (!primary) {
        throw new BadRequestException('Upload a primary identity document before adding proof of address');
      }
    }

    const storage = await this.uploadService.uploadPrivateDocument(file, KYC_STORAGE_FOLDER);
    let document;
    try {
      document = await this.prisma.verificationDocument.create({
        data: {
          user_id: userId,
          document_type: dto.document_type,
          document_purpose: purpose,
          status: 'pending',
          storage_object_id: storage.storage_object_id,
          storage_format: storage.storage_format,
          storage_resource_type: storage.storage_resource_type,
          mime_type: storage.mime_type,
          file_size: storage.file_size,
        },
      });
    } catch (error) {
      // Do not leave an orphaned identity document in Cloudinary.
      await this.uploadService.deletePrivateFile(
        storage.storage_object_id,
        storage.mime_type,
        storage.storage_resource_type,
      );
      throw error;
    }
    const analysis = purpose === KycDocumentPurpose.primary_identity
      ? await this.runDocumentAnalysis(userId, document.id, file, dto)
      : { status: KycCheckStatus.skipped, passed: false, reason: undefined };
    const additionalChecksRequired =
      this.kycProvider.isEnabled('liveness') || this.kycProvider.isEnabled('faceMatch');
    if (analysis.passed && !additionalChecksRequired) {
      await this.prisma.verificationDocument.update({
        where: { id: document.id },
        data: { status: 'approved', reviewed_at: new Date() },
      });
      document.status = 'approved';
    }
    await this.recomputeKycStatus(this.prisma, userId);
    this.logger.log(`KYC document uploaded for user ${userId}: ${dto.document_type} (${analysis.status})`);
    return {
      message: analysis.passed && !additionalChecksRequired
        ? 'Document analysed and verified successfully.'
        : analysis.passed
          ? 'Document analysed successfully. Complete the required selfie checks before final approval.'
          : 'Document uploaded successfully. It is pending automatic or administrator review.',
      next_step: analysis.passed && additionalChecksRequired
        ? 'selfie'
        : analysis.passed && !additionalChecksRequired
          ? 'none'
          : 'admin_review',
      document: this.toPublicDocument({ ...document, reason: analysis.reason ?? null }),
    };
  }

  private async recomputeKycStatus(
    db: Prisma.TransactionClient | PrismaService,
    userId: string,
  ): Promise<KycStatus> {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        kyc_status: true,
        kyc_verified_at: true,
        kyc_verification_method: true,
        is_verified: true,
        bvn: true,
        bvn_hash: true,
        nin: true,
        nin_hash: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const docs = await db.verificationDocument.findMany({
      where: { user_id: userId },
      select: { document_type: true, document_purpose: true, status: true, created_at: true },
    });
    const foreignIdentityCheck = await db.kycCheck.findFirst({
      where: { user_id: userId, type: KycCheckType.government_lookup, status: KycCheckStatus.passed },
      select: { id: true },
    });
    const identityOk = Boolean(user.bvn_hash || user.bvn || user.nin_hash || user.nin || foreignIdentityCheck);
    const method = user.kyc_verification_method ?? (
      identityOk ? KycVerificationMethod.identity_number : docs.length ? KycVerificationMethod.document : null
    );
    let next: KycStatus;
    if (method === KycVerificationMethod.identity_number) {
      next = identityOk ? KycStatus.verified : KycStatus.pending;
    } else if (method === KycVerificationMethod.document) {
      const primaryDocs = docs.filter((d) => d.document_purpose === KycDocumentPurpose.primary_identity);
      const hasApproved = primaryDocs.some((d) => d.status === 'approved');
      const hasPending = primaryDocs.some((d) => d.status === 'pending');
      const hasRejected = primaryDocs.some((d) => d.status === 'rejected');
      // One approved primary document is enough. Extra uploads or an old
      // rejection of a different document must not undo or block it.
      if (hasApproved) next = KycStatus.verified;
      else if (hasPending) next = KycStatus.submitted;
      else if (hasRejected) next = KycStatus.rejected;
      else next = KycStatus.pending;
    } else {
      next = KycStatus.pending;
    }
    // is_verified belongs to the email/phone OTP flow (auth.service). KYC
    // must never write to it, or a KYC update can lock users out of login.
    const changed = next !== user.kyc_status;
    if (changed) {
      await db.user.update({
        where: { id: userId },
        data: {
          ...(method && !user.kyc_verification_method ? { kyc_verification_method: method } : {}),
          kyc_status: next,
          ...(next === KycStatus.verified
            ? { kyc_verified_at: user.kyc_verified_at ?? new Date() }
            : { kyc_verified_at: null }),
        },
      });
    }
    return next;
  }

  async getMyVerificationStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        kyc_status: true,
        kyc_verification_method: true,
        kyc_verified_at: true,
        bvn: true,
        bvn_hash: true,
        bvn_last4: true,
        nin: true,
        nin_hash: true,
        nin_last4: true,
        is_verified: true,
        verification_documents: {
          select: { id: true, document_type: true, document_purpose: true, status: true, rejection_reason: true, created_at: true },
          orderBy: { created_at: 'desc' },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const checks = await this.prisma.kycCheck.findMany({
      where: { user_id: userId },
      select: {
        id: true, type: true, status: true, provider: true, issuing_country: true,
        document_type: true, review_reason: true, verification_document_id: true,
        created_at: true, updated_at: true,
      },
      orderBy: { created_at: 'desc' },
    });
    const latestPrimary = user.verification_documents.find(
      (document) => document.document_purpose === KycDocumentPurpose.primary_identity,
    );
    const latestAnalysisPassed = Boolean(latestPrimary && checks.some(
      (check) => check.verification_document_id === latestPrimary.id &&
        check.type === KycCheckType.document_analysis && check.status === KycCheckStatus.passed,
    ));
    const selfieRequired = this.kycProvider.isEnabled?.('liveness') === true ||
      this.kycProvider.isEnabled?.('faceMatch') === true;
    const nextStep = user.kyc_status === KycStatus.verified ||
      user.kyc_verification_method === KycVerificationMethod.identity_number
      ? 'none'
      : latestAnalysisPassed && selfieRequired
        ? 'selfie'
        : latestPrimary?.status === 'pending'
          ? 'admin_review'
          : 'none';
    return {
      kyc_status: user.kyc_status,
      next_step: nextStep,
      verification_method: user.kyc_verification_method ?? (
        user.bvn_hash || user.bvn || user.nin_hash || user.nin ? KycVerificationMethod.identity_number : null
      ),
      kyc_verified_at: user.kyc_verified_at,
      is_verified: user.is_verified,
      bvn_verified: Boolean(user.bvn_hash || user.bvn),
      bvn_last4: user.bvn_last4 ?? (user.bvn ? lastFour(user.bvn) : null),
      nin_verified: Boolean(user.nin_hash || user.nin),
      nin_last4: user.nin_last4 ?? (user.nin ? lastFour(user.nin) : null),
      documents: user.verification_documents.map((document) => ({
        ...document,
        reason: document.rejection_reason,
      })),
      checks,
    };
  }

  private assertImage(file: Express.Multer.File | undefined, label: string): asserts file is Express.Multer.File {
    if (!file?.buffer?.length || !file.mimetype.startsWith('image/')) {
      throw new BadRequestException(`${label} must be a JPEG, PNG or WebP image`);
    }
  }

  // The face match must use the document that was uploaded and analysed, never
  // a second image sent by the client. We fetch our own private copy.
  private async loadStoredDocumentImage(document: {
    storage_object_id: string | null;
    storage_format: string | null;
    storage_resource_type: string | null;
    mime_type: string | null;
  }): Promise<Buffer> {
    if (!document.storage_object_id) {
      throw new BadRequestException(
        'This document has no stored file. Please upload your identity document again.',
      );
    }
    try {
      const url = await this.uploadService.createTemporaryDownloadUrl(
        document.storage_object_id,
        document.storage_format || 'raw',
        document.mime_type,
        document.storage_resource_type,
        60,
      );
      const response = await axios.get<ArrayBuffer>(url, {
        responseType: 'arraybuffer',
        timeout: 20000,
        maxContentLength: MAX_PRIVATE_DOCUMENT_SIZE + 1024 * 1024,
      });
      const buffer = Buffer.from(response.data);
      if (document.mime_type === 'application/pdf') {
        const pages = await this.pdfRenderer.renderFirstPages(buffer, 1);
        return pages[0];
      }
      return buffer;
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      this.logger.error('Could not load the stored KYC document for face matching');
      throw new ServiceUnavailableException(
        'Identity verification is temporarily unavailable. Please try again later.',
      );
    }
  }

  // Approval only counts the results of THIS selfie request. If earlier passes
  // were counted too, a live person could pass liveness once and a photo of
  // someone else could pass the face match later.
  private async approveIfAllChecksPassed(
    userId: string,
    documentId: string,
    selfie: { liveness: boolean; face: boolean },
  ): Promise<boolean> {
    if (!selfie.liveness || !selfie.face) return false;
    const analysis = await this.prisma.kycCheck.findFirst({
      where: {
        user_id: userId,
        verification_document_id: documentId,
        type: KycCheckType.document_analysis,
        status: KycCheckStatus.passed,
      },
      select: { id: true },
    });
    if (!analysis) return false;
    // updateMany with status 'pending' so an admin's rejection is never overwritten.
    const { count } = await this.prisma.verificationDocument.updateMany({
      where: { id: documentId, status: 'pending' },
      data: { status: 'approved', reviewed_at: new Date() },
    });
    if (!count) return false;
    await this.recomputeKycStatus(this.prisma, userId);
    return true;
  }

  // Best effort: a failed cleanup must never make the user's new selfie fail.
  private async deleteReplacedSelfie(selfie: {
    storage_object_id: string;
    mime_type: string | null;
    storage_resource_type: string | null;
  }): Promise<void> {
    try {
      await this.uploadService.deletePrivateFile(
        selfie.storage_object_id,
        selfie.mime_type,
        selfie.storage_resource_type,
      );
    } catch {
      this.logger.warn(
        `Could not delete a replaced KYC selfie from private storage (${selfie.storage_object_id})`,
      );
    }
  }

  // `preverified` is set only by completeLiveness(): the liveness result was read from the
  // provider server-side and `file` is the face image the provider returned for that session.
  async verifySelfie(
    userId: string,
    file: Express.Multer.File | undefined,
    preverified?: { liveness: LivenessResult },
  ) {
    this.assertImage(file, 'Selfie');
    if (!preverified && this.kycProvider.livenessMode?.() === 'sdk') {
      throw new BadRequestException(
        'Liveness is performed in the app. Start it with POST /verification/liveness/session.',
      );
    }
    const livenessOn = preverified ? true : this.kycProvider.isEnabled('liveness');
    const faceOn = this.kycProvider.isEnabled('faceMatch');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { first_name: true, last_name: true },
    });
    if (!user) throw new NotFoundException('User not found');
    const document = await this.prisma.verificationDocument.findFirst({
      where: { user_id: userId, document_purpose: KycDocumentPurpose.primary_identity, status: 'pending' },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        storage_object_id: true,
        storage_format: true,
        storage_resource_type: true,
        mime_type: true,
        // The selfie from an earlier attempt (if any), so it can be replaced cleanly.
        selfie_storage_object_id: true,
        selfie_storage_resource_type: true,
        selfie_mime_type: true,
      },
    });
    if (!document) {
      throw new BadRequestException('Upload an identity document before the selfie checks');
    }

    // Keep a private copy of the exact selfie used for provider checks so an
    // authorized admin can manually review it if automated verification is inconclusive.
    // Store the reference on the matching primary identity document; never expose it
    // through ordinary KYC response objects.
    const selfieStorage = await this.uploadService.uploadPrivateDocument(
      file,
      `${KYC_STORAGE_FOLDER}/selfies`,
    );
    try {
      await this.prisma.verificationDocument.update({
        where: { id: document.id },
        data: {
          selfie_storage_object_id: selfieStorage.storage_object_id,
          selfie_storage_format: selfieStorage.storage_format,
          selfie_storage_resource_type: selfieStorage.storage_resource_type,
          selfie_mime_type: selfieStorage.mime_type,
          selfie_file_size: selfieStorage.file_size,
        },
      });
    } catch (error) {
      await this.uploadService.deletePrivateFile(
        selfieStorage.storage_object_id,
        selfieStorage.mime_type,
        selfieStorage.storage_resource_type,
      );
      throw error;
    }

    // A retry replaces the earlier selfie. Nothing points at the old file any
    // more, so remove it instead of leaving a face image behind in storage.
    if (document.selfie_storage_object_id) {
      await this.deleteReplacedSelfie({
        storage_object_id: document.selfie_storage_object_id,
        mime_type: document.selfie_mime_type,
        storage_resource_type: document.selfie_storage_resource_type,
      });
    }

    // A manual-only configuration must still allow the customer to submit a selfie.
    // Store it privately and create an explicit review item instead of rejecting the upload.
    if (!livenessOn && !faceOn) {
      await this.saveCheck({
        userId,
        documentId: document.id,
        type: KycCheckType.manual_review,
        status: KycCheckStatus.inconclusive,
        reviewReason: 'Selfie uploaded; automated liveness and face matching are disabled. Administrator review required.',
      });
      await this.recomputeKycStatus(this.prisma, userId);
      return {
        verified: false,
        manual_review: true,
        message: 'Your selfie has been uploaded securely and is pending administrator review.',
      };
    }

    let liveness: LivenessResult | undefined;
    if (livenessOn) {
      try {
        liveness = preverified ? preverified.liveness : await this.kycProvider.checkLiveness(file.buffer);
      } catch (error) {
        await this.saveCheck({
          userId,
          documentId: document.id,
          type: KycCheckType.liveness,
          status: KycCheckStatus.inconclusive,
          reviewReason: 'Liveness provider unavailable',
        });
        throw error;
      }
      await this.saveCheck({
        userId,
        documentId: document.id,
        type: KycCheckType.liveness,
        status: liveness.passed ? KycCheckStatus.passed : KycCheckStatus.failed,
        result: { passed: liveness.passed, probability: liveness.probability },
        providerReference: liveness.provider_reference,
        reviewReason: liveness.passed ? undefined : 'Liveness check failed',
      });
    }
    const livenessOk = !livenessOn || liveness?.passed === true;

    let face: FaceMatchResult | undefined;
    if (faceOn) {
      if (!livenessOk) {
        // No point comparing a face that was not proven to be live.
        await this.saveCheck({
          userId,
          documentId: document.id,
          type: KycCheckType.face_match,
          status: KycCheckStatus.skipped,
          reviewReason: 'Skipped because the liveness check did not pass',
        });
      } else {
        const documentImage = await this.loadStoredDocumentImage(document);
        try {
          // Same selfie buffer that just passed liveness.
          face = await this.kycProvider.compareFaceToDocument({
            document: documentImage,
            selfie: file.buffer,
            firstName: user.first_name,
            lastName: user.last_name,
          });
        } catch (error) {
          await this.saveCheck({
            userId,
            documentId: document.id,
            type: KycCheckType.face_match,
            status: KycCheckStatus.inconclusive,
            reviewReason: 'Face match provider unavailable',
          });
          throw error;
        }
        await this.saveCheck({
          userId,
          documentId: document.id,
          type: KycCheckType.face_match,
          status: face.inconclusive
            ? KycCheckStatus.inconclusive
            : face.passed ? KycCheckStatus.passed : KycCheckStatus.failed,
          result: { passed: face.passed, confidence: face.confidence },
          providerReference: face.provider_reference,
          reviewReason: face.passed
            ? undefined
            : face.reason ?? 'Selfie did not sufficiently match the document photo',
        });
      }
    }
    const faceOk = !faceOn || face?.passed === true;

    const approved = await this.approveIfAllChecksPassed(userId, document.id, {
      liveness: livenessOk,
      face: faceOk,
    });
    return {
      verified: approved,
      message: approved
        ? 'Selfie checks passed. Your identity has been verified.'
        : livenessOk && faceOk
          ? 'Selfie checks passed. Your document is pending administrator review.'
          : 'The selfie checks did not pass. Your document is pending administrator review. You can try again with a clearer selfie.',
      liveness: liveness ? { passed: liveness.passed, probability: liveness.probability } : undefined,
      face_match: face ? { passed: face.passed, confidence: face.confidence } : undefined,
    };
  }

  // ── VOVE ID SDK flows ───────────────────────────────────────────
  // Browser results are never trusted. Liveness and document-capture results are read back
  // from VOVE ID with our own API key, and anything that cannot be confirmed goes to the
  // existing administrator review.

  getSdkConfig() {
    return this.kycProvider.sdkConfig();
  }

  private findPendingPrimaryDocument(userId: string) {
    return this.prisma.verificationDocument.findFirst({
      where: { user_id: userId, document_purpose: KycDocumentPurpose.primary_identity, status: 'pending' },
      orderBy: { created_at: 'desc' },
      select: { id: true },
    });
  }

  private imageKind(buffer: Buffer): 'jpeg' | 'png' | undefined {
    if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpeg';
    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
    return undefined;
  }

  async startLivenessSession(userId: string) {
    if (this.kycProvider.livenessMode() !== 'sdk') {
      throw new BadRequestException('In-app liveness is not enabled for this account');
    }
    if (!(await this.findPendingPrimaryDocument(userId))) {
      throw new BadRequestException('Upload an identity document before the selfie checks');
    }
    const session = await this.kycProvider.createLivenessSession();
    const sessionReference = randomUUID();
    await this.prisma.kycSdkSession.updateMany({
      where: { user_id: userId, kind: 'liveness', status: 'issued' },
      data: { status: 'expired' },
    });
    const expiresAt = new Date(Date.now() + KYC_LIVENESS_SESSION_TTL_MS);
    await this.prisma.kycSdkSession.create({
      data: {
        user_id: userId,
        kind: 'liveness',
        provider: this.kycProvider.providerName,
        session_reference: sessionReference,
        provider_session_id: session.sessionId,
        expires_at: expiresAt,
      },
    });
    const config = this.kycProvider.sdkConfig();
    return {
      session_id: sessionReference,
      sdk_session_id: session.sessionId,
      session_token: session.sessionToken,
      public_key: config.public_key,
      public_merchant_key: config.public_merchant_key,
      environment: config.environment,
      sandbox: config.sandbox,
      expires_at: expiresAt,
    };
  }

  async completeLiveness(userId: string, sessionId: string) {
    const session = await this.prisma.kycSdkSession.findUnique({ where: { session_reference: sessionId } });
    // Same answer for "not yours" and "not found" so session references cannot be probed.
    if (!session || session.user_id !== userId || session.kind !== 'liveness' || !session.provider_session_id) {
      throw new NotFoundException('Liveness session not found');
    }
    if (session.status !== 'issued') {
      throw new ConflictException('This liveness session has already been used or has expired');
    }
    if (session.expires_at.getTime() < Date.now()) {
      await this.prisma.kycSdkSession.updateMany({ where: { id: session.id, status: 'issued' }, data: { status: 'expired' } });
      throw new BadRequestException('This liveness session has expired. Start a new one.');
    }
    const document = await this.findPendingPrimaryDocument(userId);
    if (!document) throw new BadRequestException('Upload an identity document before the selfie checks');

    const result = await this.kycProvider.getLivenessResult(session.provider_session_id);
    if (result.state === 'pending') {
      return {
        status: 'pending' as const,
        verified: false,
        retry_after_seconds: 3,
        message: 'Your liveness result is not ready yet. Please wait a moment.',
      };
    }
    if (result.state === 'failed') {
      const claim = await this.prisma.kycSdkSession.updateMany({
        where: { id: session.id, status: 'issued' },
        data: { status: 'failed', completed_at: new Date() },
      });
      if (!claim.count) throw new ConflictException('This liveness session has already been used or has expired');
      await this.saveCheck({
        userId,
        documentId: document.id,
        type: KycCheckType.liveness,
        status: KycCheckStatus.failed,
        providerReference: result.provider_reference,
        result: { passed: false },
        reviewReason: 'Liveness check failed',
      });
      return {
        status: 'failed' as const,
        verified: false,
        liveness: { passed: false },
        message: 'The liveness check did not pass. You can try again; your document stays pending administrator review.',
      };
    }

    // Passed. Claim the session so this result can only be used once.
    const claim = await this.prisma.kycSdkSession.updateMany({
      where: { id: session.id, status: 'issued' },
      data: { status: 'completed', completed_at: new Date() },
    });
    if (!claim.count) throw new ConflictException('This liveness session has already been used or has expired');

    const image = result.faceImage ? await this.kycProvider.fetchProviderImage(result.faceImage) : undefined;
    const kind = image ? this.imageKind(image) : undefined;
    if (!image || !kind || image.length > MAX_PRIVATE_DOCUMENT_SIZE) {
      // Liveness passed but there is no face to compare or keep for review: a human decides.
      await this.saveCheck({
        userId,
        documentId: document.id,
        type: KycCheckType.liveness,
        status: KycCheckStatus.inconclusive,
        providerReference: result.provider_reference,
        result: { passed: true },
        reviewReason: 'Liveness passed but the provider returned no usable face image; manual review required',
      });
      return {
        status: 'manual_review' as const,
        verified: false,
        liveness: { passed: true },
        message: 'Liveness passed. Your document is pending administrator review.',
      };
    }
    const file = {
      buffer: image,
      mimetype: kind === 'png' ? 'image/png' : 'image/jpeg',
      size: image.length,
      originalname: 'liveness-selfie',
      fieldname: 'selfie',
    } as Express.Multer.File;
    const outcome = await this.verifySelfie(userId, file, {
      liveness: { passed: true, provider_reference: result.provider_reference },
    });
    return { status: 'completed' as const, ...outcome };
  }

  async startDocumentCaptureSession(userId: string) {
    if (!this.kycProvider.documentCaptureEnabled()) {
      throw new BadRequestException('Document capture is not enabled for this account');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { first_name: true, last_name: true },
    });
    if (!user) throw new NotFoundException('User not found');
    // The VOVE refId is generated here, bound to this account, and used to read the result back.
    const sessionReference = randomUUID();
    const session = await this.kycProvider.createDocumentCaptureSession(sessionReference, {
      firstName: user.first_name,
      lastName: user.last_name,
    });
    const expiresAt = new Date(Date.now() + KYC_DOCUMENT_CAPTURE_SESSION_TTL_MS);
    await this.prisma.kycSdkSession.updateMany({
      where: { user_id: userId, kind: 'document_capture', status: 'issued' },
      data: { status: 'expired' },
    });
    await this.prisma.kycSdkSession.create({
      data: {
        user_id: userId,
        kind: 'document_capture',
        provider: this.kycProvider.providerName,
        session_reference: sessionReference,
        provider_session_id: session.sessionId,
        expires_at: expiresAt,
      },
    });
    const config = this.kycProvider.sdkConfig();
    return {
      session_id: sessionReference,
      session_token: session.sessionToken,
      metadata: { domyheritage_session_id: sessionReference },
      public_key: config.public_key,
      public_merchant_key: config.public_merchant_key,
      environment: config.environment,
      sandbox: config.sandbox,
      expires_at: expiresAt,
    };
  }

  // Document capture: the SDK scans the document in the app; the backend requires the
  // server-issued session ID and verifies that the provider result belongs to that session.
  async completeDocumentCapture(userId: string, dto: CompleteDocumentCaptureDto) {
    if (!this.kycProvider.documentCaptureEnabled()) {
      throw new BadRequestException('Document capture is not enabled for this account');
    }
    if (!PRIMARY_IDENTITY_TYPES.has(dto.document_type)) {
      throw new BadRequestException('Document capture supports primary identity documents only');
    }
    await this.ensureMethod(userId, KycVerificationMethod.document);

    const session = await this.prisma.kycSdkSession.findUnique({
      where: { session_reference: dto.session_id },
    });
    if (!session || session.user_id !== userId || session.kind !== 'document_capture') {
      throw new NotFoundException('Document capture session not found');
    }
    if (session.status !== 'issued') {
      throw new ConflictException('This document capture session has already been used or has expired');
    }
    if (session.expires_at.getTime() < Date.now()) {
      await this.prisma.kycSdkSession.updateMany({
        where: { id: session.id, status: 'issued' },
        data: { status: 'expired' },
      });
      throw new BadRequestException('This document capture session has expired. Start a new one.');
    }

    const fallback = (reason: string) => ({
      verified: false,
      fallback_required: true,
      next_step: 'upload' as const,
      message: `We could not confirm the captured document automatically (${reason}). Please upload the document instead and it will be reviewed.`,
    });

    // The result is read with the refId WE generated for this account's session, never with an
    // identifier supplied by the browser.
    const providerRef = session.provider_session_id ?? session.session_reference;
    let record: Record<string, any> | undefined;
    try {
      record = await this.kycProvider.getIdentityRecord(providerRef);
    } catch {
      return fallback('verification service unavailable');
    }
    const captureMethod = String(record?.method ?? '').toLowerCase().replace(/[-_]/g, '');
    if (!record || captureMethod !== 'documentcapture') return fallback('result not found or not a document-capture record');
    if (record.provider_state === 'pending') {
      // Not final yet. The session stays open so the client can ask again.
      return {
        status: 'pending' as const,
        verified: false,
        retry_after_seconds: KYC_RESULT_RETRY_AFTER_SECONDS,
        message: 'Your verification result is not ready yet. Please wait a moment.',
      };
    }
    const resultSessionId = record.metadata?.domyheritage_session_id;
    if (typeof resultSessionId !== 'string' || resultSessionId !== session.session_reference) {
      await this.prisma.kycSdkSession.updateMany({ where: { id: session.id, status: 'issued' }, data: { status: 'failed', completed_at: new Date() } });
      return fallback('the provider result could not be linked to this account session');
    }
    const claim = await this.prisma.kycSdkSession.updateMany({
      where: { id: session.id, status: 'issued' },
      data: { status: 'completed', completed_at: new Date() },
    });
    if (!claim.count) throw new ConflictException('This document capture session has already been used or has expired');

    const front = typeof record.fullDocumentFrontImage === 'string' ? record.fullDocumentFrontImage : undefined;
    const image = front ? await this.kycProvider.fetchProviderImage(front) : undefined;
    const kind = image ? this.imageKind(image) : undefined;
    if (!image || !kind || image.length > MAX_PRIVATE_DOCUMENT_SIZE) return fallback('no usable document image');

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { first_name: true, last_name: true } });
    if (!user) throw new NotFoundException('User not found');

    const file = {
      buffer: image,
      mimetype: kind === 'png' ? 'image/png' : 'image/jpeg',
      size: image.length,
      originalname: 'document-capture',
      fieldname: 'file',
    } as Express.Multer.File;
    const storage = await this.uploadService.uploadPrivateDocument(file, KYC_STORAGE_FOLDER);
    let document;
    try {
      document = await this.prisma.verificationDocument.create({
        data: {
          user_id: userId,
          document_type: dto.document_type,
          document_purpose: KycDocumentPurpose.primary_identity,
          status: 'pending',
          storage_object_id: storage.storage_object_id,
          storage_format: storage.storage_format,
          storage_resource_type: storage.storage_resource_type,
          mime_type: storage.mime_type,
          file_size: storage.file_size,
        },
      });
    } catch (error) {
      await this.uploadService.deletePrivateFile(storage.storage_object_id, storage.mime_type, storage.storage_resource_type);
      throw error;
    }

    const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
    const nameMatches = namesMatch(user, {
      first_name: [str(record.firstName), str(record.fullName)].filter(Boolean).join(' '),
      middle_name: str(record.middleName),
      last_name: str(record.lastName),
    });
    const documentNumber = str(record.documentNumber);
    const expiry = str(record.dateOfExpiry);
    const expired = this.isExpired(expiry);
    const hasCoreFields = Boolean(documentNumber && str(record.dateOfBirth));
    const autoPass = this.kycProvider.documentAutoPass();

    let status: KycCheckStatus;
    let reviewReason: string | undefined;
    const integrityNotes: string[] = Array.isArray(record.integrity_notes) ? record.integrity_notes.map(String) : [];
    if (expired) {
      status = KycCheckStatus.failed;
      reviewReason = 'The document has expired';
    } else if (record.integrity_ok !== true) {
      status = KycCheckStatus.inconclusive;
      reviewReason = `Provider integrity checks need review${integrityNotes.length ? ` (${integrityNotes.join('; ')})` : ''}`;
    } else if (!nameMatches) {
      status = KycCheckStatus.inconclusive;
      reviewReason = 'The name on the document could not be matched to the account name';
    } else if (!hasCoreFields) {
      status = KycCheckStatus.inconclusive;
      reviewReason = 'The captured document is missing required fields';
    } else if (!autoPass) {
      status = KycCheckStatus.inconclusive;
      reviewReason = 'Document captured; administrator confirmation required';
    } else {
      status = KycCheckStatus.passed;
    }
    await this.saveCheck({
      userId,
      documentId: document.id,
      type: KycCheckType.document_analysis,
      status,
      issuingCountry: (dto.issuing_country ?? str(record.Country))?.toUpperCase(),
      documentType: dto.document_type,
      providerReference: providerRef,
      result: {
        source: 'document_capture',
        name_match: nameMatches,
        expired,
        integrity_ok: record.integrity_ok === true,
        integrity_notes: integrityNotes,
        face_match_level: typeof record.match_level === 'number' ? record.match_level : undefined,
        provider_status: str(record.status),
        detected_document_type: str(record.documentType),
        document_number_last4: documentNumber?.slice(-4),
        date_of_birth: str(record.dateOfBirth),
        expiry_date: expiry,
        auto_pass_enabled: autoPass,
      },
      reviewReason,
    });

    const passed = status === KycCheckStatus.passed;
    const additionalChecksRequired = this.kycProvider.isEnabled('liveness') || this.kycProvider.isEnabled('faceMatch');
    if (passed && !additionalChecksRequired) {
      await this.prisma.verificationDocument.update({
        where: { id: document.id },
        data: { status: 'approved', reviewed_at: new Date() },
      });
      document.status = 'approved';
    }
    await this.recomputeKycStatus(this.prisma, userId);
    return {
      message: passed && !additionalChecksRequired
        ? 'Document captured and verified successfully.'
        : passed
          ? 'Document captured successfully. Complete the required selfie checks before final approval.'
          : 'Document captured. It is pending administrator review.',
      next_step: passed && additionalChecksRequired ? 'selfie' : passed ? 'none' : 'admin_review',
      document: this.toPublicDocument({ ...document, reason: reviewReason ?? null }),
    };
  }

  // Admin only: every automated check recorded for a user, with its stored evidence.
  async getKycChecks(userId: string) {
    return this.prisma.kycCheck.findMany({
      where: { user_id: userId },
      select: {
        id: true, type: true, status: true, provider: true, provider_reference: true,
        issuing_country: true, document_type: true, result: true, review_reason: true, created_at: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async getPendingVerifications(pagination: PaginationDto = {}) {
    const page = Math.max(1, pagination.page ?? 1);
    const limit = Math.min(100, Math.max(1, pagination.limit ?? 20));
    const where = { status: 'pending' as const, document_purpose: KycDocumentPurpose.primary_identity };
    const documents = await this.prisma.verificationDocument.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        document_type: true,
        document_purpose: true,
        status: true,
        mime_type: true,
        file_size: true,
        storage_object_id: true,
        selfie_storage_object_id: true,
        created_at: true,
        kyc_checks: {
          select: { type: true, status: true, review_reason: true, created_at: true },
          orderBy: { created_at: 'desc' },
        },
        user: { select: { id: true, first_name: true, last_name: true, email: true, role: true, kyc_verification_method: true } },
      },
      orderBy: { created_at: 'desc' },
    });
    // Built field by field on purpose: no file link or storage reference is
    // ever returned here. Admins open a file through getDocumentViewUrl().
    const items = documents.map((document) => ({
      id: document.id,
      document_type: document.document_type,
      document_purpose: document.document_purpose,
      status: document.status,
      mime_type: document.mime_type,
      file_size: document.file_size,
      viewable: Boolean(document.storage_object_id),
      selfie_viewable: Boolean(document.selfie_storage_object_id),
      created_at: document.created_at,
      checks: document.kyc_checks,
      user: document.user,
    }));
    const total = await this.prisma.verificationDocument.count({ where });
    return { items, page, limit, total, total_pages: Math.ceil(total / limit) };
  }

  async screenAml(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { first_name: true, last_name: true, date_of_birth: true, nationality: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (!this.kycProvider.isEnabled('amlScreening')) {
      await this.saveCheck({
        userId,
        type: KycCheckType.aml_screening,
        status: KycCheckStatus.inconclusive,
        provider: null,
        reviewReason: 'AML screening is not enabled for this account; administrator review required',
      });
      return {
        message: 'Automated AML screening is unavailable. Your case has been referred for administrator review.',
        passed: false,
        review_required: true,
      };
    }
    const result = await this.kycProvider.screenAml({
      name: `${user.first_name} ${user.last_name}`,
      dateOfBirth: user.date_of_birth?.toISOString().slice(0, 10),
      nationality: user.nationality ?? undefined,
    });
    await this.saveCheck({
      userId,
      type: KycCheckType.aml_screening,
      status: result.passed ? KycCheckStatus.passed : KycCheckStatus.inconclusive,
      result: {
        passed: result.passed, status: result.status, match_status: result.match_status,
        risk_level: result.risk_level, reason: result.reason, evidence: result.evidence,
      },
      providerReference: result.provider_reference,
      reviewReason: result.passed
        ? undefined
        : `AML screening not cleared (${result.match_status ?? 'unknown'}${result.reason ? `: ${result.reason}` : ''}); administrator review required`,
    });
    // Never return match details or evidence to the customer.
    return { message: result.passed ? 'AML screening passed' : 'AML screening requires review', passed: result.passed };
  }

  // Admin only: full AML history and the stored evidence for a user.
  async getAmlChecks(userId: string) {
    return this.prisma.kycCheck.findMany({
      where: { user_id: userId, type: KycCheckType.aml_screening },
      select: {
        id: true, status: true, provider: true, provider_reference: true,
        result: true, review_reason: true, created_at: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async getDocumentViewUrl(documentId: string, adminId: string) {
    const document = await this.prisma.verificationDocument.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        document_type: true,
        storage_object_id: true,
        storage_format: true,
        storage_resource_type: true,
        mime_type: true,
      },
    });
    if (!document) throw new NotFoundException('Document not found');
    if (document.document_type === 'bvn' || document.document_type === 'nin') {
      throw new BadRequestException('BVN and NIN checks have no document file');
    }
    if (!document.storage_object_id) {
      throw new NotFoundException(
        'This document was uploaded before private storage was introduced. Ask the user to resubmit it.',
      );
    }
    const url = await this.uploadService.createTemporaryDownloadUrl(
      document.storage_object_id,
      document.storage_format || 'raw',
      document.mime_type,
      document.storage_resource_type,
      KYC_VIEW_URL_TTL_SECONDS,
    );
    // Audit trail: who opened which document. Never log the URL itself.
    this.logger.log(`KYC document ${documentId} viewed by admin ${adminId}`);
    return {
      url,
      expires_at: new Date(Date.now() + KYC_VIEW_URL_TTL_SECONDS * 1000).toISOString(),
    };
  }

  async getSelfieViewUrl(documentId: string, adminId: string) {
    const document = await this.prisma.verificationDocument.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        user_id: true,
        selfie_storage_object_id: true,
        selfie_storage_format: true,
        selfie_storage_resource_type: true,
        selfie_mime_type: true,
      },
    });
    if (!document) throw new NotFoundException('Verification document not found');
    if (!document.selfie_storage_object_id) {
      throw new NotFoundException(
        'No stored selfie is available for this verification. The user may need to submit a new selfie.',
      );
    }

    // Audit first, then issue the link: if the audit row cannot be written, no
    // link is handed out, so every link that exists has a record of who asked.
    // The link itself is never written anywhere.
    await this.prisma.auditLog.create({
      data: {
        admin_id: adminId,
        user_id: document.user_id,
        action: KYC_SELFIE_VIEWED_ACTION,
        details: { verification_document_id: document.id },
      },
    });

    const url = await this.uploadService.createTemporaryDownloadUrl(
      document.selfie_storage_object_id,
      document.selfie_storage_format || 'jpg',
      document.selfie_mime_type,
      document.selfie_storage_resource_type || 'image',
      KYC_VIEW_URL_TTL_SECONDS,
    );
    this.logger.log(`KYC selfie for document ${documentId} viewed by admin ${adminId}`);
    return {
      url,
      expires_at: new Date(Date.now() + KYC_VIEW_URL_TTL_SECONDS * 1000).toISOString(),
    };
  }

  async updateDocumentStatus(documentId: string, status: 'approved' | 'rejected', adminId: string, reason?: string) {
    const document = await this.prisma.verificationDocument.findUnique({ where: { id: documentId } });
    if (!document) throw new NotFoundException('Document not found');
    if (document.document_type === 'bvn' || document.document_type === 'nin') {
      throw new BadRequestException('BVN and NIN are verified automatically by the identity provider and cannot be manually reviewed');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.verificationDocument.update({
        where: { id: documentId },
        data: {
          status,
          reviewed_by: adminId,
          reviewed_at: new Date(),
          rejection_reason: status === 'rejected' ? (reason ?? null) : null,
        },
      });
      await this.recomputeKycStatus(tx, document.user_id);
    });
    this.logger.log(`KYC document ${documentId} ${status} by admin ${adminId}`);
    return { message: `Document ${status} successfully` };
  }

  async reviewSelfie(
    documentId: string,
    status: 'approved' | 'rejected',
    adminId: string,
    reason?: string,
  ) {
    const document = await this.prisma.verificationDocument.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        user_id: true,
        document_purpose: true,
        status: true,
        selfie_storage_object_id: true,
        kyc_checks: {
          where: { type: { in: [KycCheckType.liveness, KycCheckType.face_match, KycCheckType.manual_review] } },
          select: { id: true },
        },
      },
    });
    if (!document) throw new NotFoundException('Document not found');
    if (document.document_purpose !== KycDocumentPurpose.primary_identity) {
      throw new BadRequestException('Selfie review is only available for a primary identity document');
    }
    if (!document.selfie_storage_object_id) {
      throw new BadRequestException('This document has no stored selfie to review');
    }
    if (!document.kyc_checks.length) {
      throw new BadRequestException('This document has no selfie verification checks to review');
    }
    if (document.status !== 'pending') {
      throw new BadRequestException(`This document has already been ${document.status}`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.verificationDocument.update({
        where: { id: documentId },
        data: {
          status,
          reviewed_by: adminId,
          reviewed_at: new Date(),
          rejection_reason: status === 'rejected' ? (reason ?? null) : null,
        },
      });
      await tx.kycCheck.updateMany({
        where: { id: { in: document.kyc_checks.map((check) => check.id) } },
        data: { reviewed_by: adminId },
      });
      await this.recomputeKycStatus(tx, document.user_id);
    });

    this.logger.log(`Selfie fallback for KYC document ${documentId} ${status} by admin ${adminId}`);
    return { message: `Selfie verification ${status} successfully` };
  }
}