import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { UploadVaultDocumentDto } from './dto/upload-document.dto';
import { DocumentCategory, getDocumentCategory } from './document-category';
import { UploadPrivateVaultDocumentDto } from './dto/upload-private-document.dto';
import { DocumentStatus } from '@prisma/client';
import * as crypto from 'crypto';
import { UploadService } from '../upload/upload.service';

// Lowercase hex, 32 random bytes = 64 characters.
const QR_TOKEN_REGEX = /^[a-f0-9]{64}$/;

// Text shown to anyone who scans a QR code. Never includes the admin's reason.
const PUBLIC_STATUS_MESSAGES: Record<DocumentStatus, string> = {
  verified: 'This document has been reviewed and verified by DomyHeritage.',
  pending:
    'This document is registered with DomyHeritage but has NOT been verified yet.',
  rejected:
    'This document was reviewed by DomyHeritage and was NOT accepted. Do not rely on it.',
  revoked:
    'This document was previously verified but is no longer valid. Do not rely on it.',
};

@Injectable()
export class DocumentVaultService {
  private readonly logger = new Logger(DocumentVaultService.name);

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private uploadService: UploadService,
  ) {}

  // Base address the QR code points to. Configure this to the public frontend
  // page, for example https://www.domyheritage.com/verify.
  private get verifyBaseUrl(): string {
    const base = this.config.get<string>('DOCUMENT_VERIFY_BASE_URL');
    if (!base) {
      throw new InternalServerErrorException(
        'Document verification URL is not configured',
      );
    }
    return base.replace(/\/+$/, '');
  }

  // ── PRIVATE FILE UPLOAD ──────────────────────────────────────
  async uploadPrivateDocument(
    userId: string,
    userRole: string,
    dto: UploadPrivateVaultDocumentDto,
    file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('A document file is required');

    if (dto.property_id) {
      await this.assertCanAttachToProperty(
        dto.property_id,
        userId,
        userRole,
        dto.document_type,
      );
    }

    // Fail fast (500) if the verification URL is not configured: reading it also runs
    // when the response is built, which would otherwise happen after the file is
    // uploaded and the record is saved.
    void this.verifyBaseUrl;
    const storage = await this.uploadService.uploadPrivateDocument(file);
    // The QR link is built from qr_token whenever a document is read, so only the
    // token is stored (the full URL would go stale if the base URL ever changes).
    const qrToken = crypto.randomBytes(32).toString('hex');

    try {
      const document = await this.prisma.documentVault.create({
        data: {
          user_id: userId,
          property_id: dto.property_id ?? null,
          document_name: dto.document_name,
          document_type: dto.document_type as any,
          document_url: null,
          storage_object_id: storage.storage_object_id,
          storage_format: storage.storage_format,
          storage_resource_type: storage.storage_resource_type,
          mime_type: storage.mime_type,
          file_size: storage.file_size,
          qr_token: qrToken,
          is_verified: false,
        },
        include: {
          property: {
            select: { id: true, property_title: true, city: true, state: true },
          },
        },
      });

      this.logger.log(`Private document uploaded: ${document.id} by user ${userId}`);
      return {
        message: 'Document uploaded successfully. Pending admin verification.',
        document: this.sanitizeDocument(document),
      };
    } catch (error) {
      await this.uploadService.deletePrivateFile(
        storage.storage_object_id,
        storage.mime_type,
        storage.storage_resource_type,
      );
      throw error;
    }
  }

  /**
   * Temporary migration bridge for existing frontend clients.
   *
   * New clients must use uploadPrivateDocument(). This route only accepts
   * HTTPS Cloudinary delivery URLs produced by POST /upload, never arbitrary
   * external URLs, and is intentionally marked deprecated for removal after
   * frontend migration.
   */
  async uploadLegacyDocument(
    userId: string,
    userRole: string,
    dto: UploadVaultDocumentDto,
  ) {
    if (dto.property_id) {
      await this.assertCanAttachToProperty(
        dto.property_id,
        userId,
        userRole,
        dto.document_type,
      );
    }

    this.validateLegacyCloudinaryUrl(dto.document_url);

    const qrToken = crypto.randomBytes(32).toString('hex');
    const document = await this.prisma.documentVault.create({
      data: {
        user_id: userId,
        property_id: dto.property_id ?? null,
        document_name: dto.document_name,
        document_type: dto.document_type as any,
        document_url: dto.document_url,
        qr_token: qrToken,
        is_verified: false,
      },
      include: {
        property: {
          select: { id: true, property_title: true, city: true, state: true },
        },
      },
    });

    this.logger.warn(
      `Deprecated document-vault/upload used by user ${userId}; migrate this client to /upload-private`,
    );

    return {
      message:
        'Document registered through a deprecated route. Migrate to /document-vault/upload-private.',
      document: this.sanitizeDocument(document),
    };
  }

  private validateLegacyCloudinaryUrl(documentUrl: string): void {
    let parsed: URL;
    try {
      parsed = new URL(documentUrl);
    } catch {
      throw new BadRequestException('Document URL must be a valid HTTPS Cloudinary URL');
    }

    if (parsed.protocol !== 'https:') {
      throw new BadRequestException('Document URL must use HTTPS');
    }

    const cloudName = this.config.get<string>('cloudinary.cloudName');
    const hostname = parsed.hostname.toLowerCase();
    const isCloudinaryHost =
      hostname === 'res.cloudinary.com' || hostname.endsWith('.cloudinary.com');
    // The cloud name must be the FIRST path segment. Checking "contains" would
    // let another Cloudinary account pass with a path like /evil/.../<ours>/x.pdf.
    const belongsToConfiguredCloud =
      !!cloudName &&
      parsed.pathname.toLowerCase().startsWith(`/${cloudName.toLowerCase()}/`);

    if (!isCloudinaryHost || !belongsToConfiguredCloud) {
      throw new BadRequestException(
        'Document URL must be an HTTPS URL generated by the configured Cloudinary account',
      );
    }
  }

  // Who may attach a document to a property depends on WHAT the document is:
  //
  //   Property / land documents (title deed, C of O, survey plan, "other", ...)
  //     -> an admin, the property owner or the landlord. Nobody else.
  //
  //   Participant / transaction documents (proof of payment, ID, ...)
  //     -> the three above, plus anyone who has an offer, a booking or a
  //        payment on this property.
  //
  // A viewing alone grants nothing. Everyone else gets 403. Both upload
  // routes use this, and it runs before anything is sent to Cloudinary.
  private async assertCanAttachToProperty(
    propertyId: string,
    userId: string,
    userRole: string,
    documentType: string,
  ) {
    const property = await this.prisma.property.findUnique({ where: { id: propertyId } });
    if (!property) throw new NotFoundException('Property not found');

    const isOwnerOrAdmin =
      userRole === 'admin' || property.user_id === userId || property.landlord_id === userId;
    if (isOwnerOrAdmin) return;

    if (getDocumentCategory(documentType) === DocumentCategory.PROPERTY) {
      throw new ForbiddenException(
        'Only an admin, the property owner or the landlord can upload property or land documents',
      );
    }

    const where = { user_id: userId, property_id: propertyId };
    const [offer, booking, payment] = await Promise.all([
      this.prisma.offer.findFirst({ where, select: { id: true } }),
      this.prisma.booking.findFirst({ where, select: { id: true } }),
      this.prisma.transaction.findFirst({ where, select: { id: true } }),
    ]);
    if (!offer && !booking && !payment) {
      throw new ForbiddenException(
        'Only an admin, the property owner, the landlord or a participant in an offer, booking or payment on this property can upload this document. A viewing alone is not enough',
      );
    }
  }

  private sanitizeDocument<
    T extends {
      document_url?: string | null;
      qr_code?: string | null;
      qr_token?: string | null;
    },
  >(document: T) {
    const {
      document_url: _legacyUrl,
      qr_code: _storedQrCode,
      qr_token,
      ...safeDocument
    } = document;

    return {
      ...safeDocument,
      // qr_token is the canonical identifier. Build the public link at read
      // time so changing DOCUMENT_VERIFY_BASE_URL does not break old QR codes.
      qr_code: qr_token ? `${this.verifyBaseUrl}/${qr_token}` : null,
    };
  }

  private canAccessDocument(document: { user_id: string; property?: { user_id: string; landlord_id: string | null } | null }, userId: string, userRole: string) {
    return (
      userRole === 'admin' ||
      document.user_id === userId ||
      document.property?.user_id === userId ||
      document.property?.landlord_id === userId
    );
  }

  async getDownloadUrl(documentId: string, userId: string, userRole: string) {
    const document = await this.prisma.documentVault.findUnique({
      where: { id: documentId },
      include: { property: { select: { user_id: true, landlord_id: true } } },
    });
    if (!document) throw new NotFoundException('Document not found');
    if (!this.canAccessDocument(document, userId, userRole)) {
      throw new ForbiddenException('You are not authorized to download this document');
    }
    if (!document.storage_object_id) {
      throw new NotFoundException('This document has not been migrated to private storage');
    }

    return {
      url: await this.uploadService.createTemporaryDownloadUrl(
        document.storage_object_id,
        document.storage_format || 'raw',
        document.mime_type,
        document.storage_resource_type,
      ),
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    };
  }

  // ── GET MY DOCUMENTS ────────────────────────────────────────
  async getMyDocuments(userId: string) {
    const documents = await this.prisma.documentVault.findMany({
      where: { user_id: userId },
      include: {
        property: {
          select: { id: true, property_title: true, city: true, state: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return { data: documents.map((document) => this.sanitizeDocument(document)), total: documents.length };
  }

  // ── GET PROPERTY DOCUMENTS ──────────────────────────────────
  // Admins and the property's owner/landlord see every document.
  // Anyone else only sees the documents they uploaded themselves.
  async getPropertyDocuments(
    propertyId: string,
    userId: string,
    userRole: string,
  ) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
    });
    if (!property) throw new NotFoundException('Property not found');

    const isPrivileged =
      userRole === 'admin' ||
      property.user_id === userId ||
      property.landlord_id === userId;

    const documents = await this.prisma.documentVault.findMany({
      where: {
        property_id: propertyId,
        ...(isPrivileged ? {} : { user_id: userId }),
      },
      include: {
        user: {
          select: { id: true, first_name: true, last_name: true, email: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return {
      property_id: propertyId,
      property_title: property.property_title,
      data: documents.map((document) => this.sanitizeDocument(document)),
      total: documents.length,
    };
  }

  // ── GET DOCUMENT BY ID ──────────────────────────────────────
  async getDocumentById(documentId: string, userId: string, userRole: string) {
    const document = await this.prisma.documentVault.findUnique({
      where: { id: documentId },
      include: {
        property: {
          select: {
            id: true,
            property_title: true,
            city: true,
            state: true,
            user_id: true,
            landlord_id: true,
          },
        },
        user: {
          select: { id: true, first_name: true, last_name: true, email: true },
        },
      },
    });

    if (!document) throw new NotFoundException('Document not found');

    if (!this.canAccessDocument(document, userId, userRole)) {
      throw new ForbiddenException('You are not authorized to view this document');
    }

    return this.sanitizeDocument(document);
  }

  // ── PUBLIC: VERIFY BY QR TOKEN ──────────────────────────────
  // Safe for anyone to call. Never returns document_url, emails, IDs or the
  // internal reason an admin gave (it may mention suspected fraud).
  //   verified -> an admin reviewed and approved this document
  //   pending  -> registered, not reviewed yet
  //   rejected -> reviewed and NOT accepted
  //   revoked  -> was verified once, but is no longer trusted
  //   404      -> no such record
  async verifyDocumentByToken(rawToken: string) {
    // Tolerate stray spaces (QR scanners/chat apps sometimes add them).
    const token = (rawToken ?? '').trim().toLowerCase();
    if (!QR_TOKEN_REGEX.test(token)) {
      throw new NotFoundException('Document not found or QR code is invalid');
    }

    const document = await this.prisma.documentVault.findUnique({
      where: { qr_token: token },
      include: {
        user: { select: { first_name: true, last_name: true } },
        property: {
          select: { property_title: true, city: true, state: true },
        },
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found or QR code is invalid');
    }

    const lastInitial = document.user?.last_name?.charAt(0);
    const status = document.status;
    const isVerified = status === 'verified';

    return {
      // `verified` and `is_admin_verified` are kept for the existing frontend
      // screens, which read them. Both are true ONLY when status is "verified".
      verified: isVerified,
      is_admin_verified: isVerified,
      status,
      message: PUBLIC_STATUS_MESSAGES[status],
      document_name: document.document_name,
      document_type: document.document_type,
      owner_name: document.user
        ? `${document.user.first_name} ${lastInitial ? lastInitial + '.' : ''}`.trim()
        : null,
      // Same masked name in the shape the frontend already reads.
      owner: document.user
        ? {
            first_name: document.user.first_name,
            last_name: lastInitial ? `${lastInitial}.` : '',
          }
        : null,
      property: document.property,
      uploaded_at: document.created_at,
      verified_at: isVerified ? document.verified_at : null,
      status_changed_at: document.status_changed_at,
    };
  }

  // ── ADMIN: STATUS CHANGES ───────────────────────────────────
  // Allowed moves (anything else returns 409):
  //   verify  : pending | rejected -> verified
  //   reject  : pending            -> rejected   (reason required)
  //   revoke  : verified           -> revoked    (reason required)
  //   restore : rejected | revoked -> pending    (back to review)
  adminVerifyDocument(documentId: string, adminId: string) {
    return this.changeStatus(documentId, adminId, 'verified', ['pending', 'rejected']);
  }

  adminRejectDocument(documentId: string, adminId: string, reason: string) {
    return this.changeStatus(documentId, adminId, 'rejected', ['pending'], reason);
  }

  adminRevokeDocument(documentId: string, adminId: string, reason: string) {
    return this.changeStatus(documentId, adminId, 'revoked', ['verified'], reason);
  }

  adminRestoreDocument(documentId: string, adminId: string, reason?: string) {
    return this.changeStatus(documentId, adminId, 'pending', ['rejected', 'revoked'], reason);
  }

  private async changeStatus(
    documentId: string,
    adminId: string,
    to: DocumentStatus,
    allowedFrom: DocumentStatus[],
    reason?: string,
  ) {
    const document = await this.prisma.documentVault.findUnique({
      where: { id: documentId },
    });
    if (!document) throw new NotFoundException('Document not found');

    if (!allowedFrom.includes(document.status)) {
      throw new ConflictException(
        `A ${document.status} document cannot be changed to ${to}`,
      );
    }

    const now = new Date();
    const result = await this.prisma.documentVault.updateMany({
      // The status condition makes this safe when two admins act at once:
      // only the first change applies, the second finds nothing to update.
      where: { id: documentId, status: { in: allowedFrom } },
      data: {
        status: to,
        status_reason: reason?.trim() || null,
        status_changed_at: now,
        status_changed_by: adminId,
        // Kept in sync for older code and screens that still read it.
        is_verified: to === 'verified',
        // verified_at/by describe the approval itself: set on approve,
        // kept when revoked (history), cleared otherwise.
        ...(to === 'verified'
          ? { verified_at: now, verified_by: adminId }
          : to === 'revoked'
            ? {}
            : { verified_at: null, verified_by: null }),
      },
    });

    if (result.count === 0) {
      throw new ConflictException(
        'This document was just changed by someone else. Refresh and try again.',
      );
    }

    this.logger.log(
      `Document ${documentId}: ${document.status} -> ${to} by admin ${adminId}`,
    );

    return { message: `Document ${to} successfully`, status: to };
  }

  // ── ADMIN: GET ALL DOCUMENTS ────────────────────────────────
  // Filter with ?status=pending|verified|rejected|revoked.
  // The older ?is_verified=true|false filter still works.
  async getAllDocuments(isVerified?: string, status?: DocumentStatus) {
    const where: any = {};
    if (status) {
      where.status = status;
    } else if (isVerified !== undefined) {
      where.is_verified = isVerified === 'true';
    }

    const documents = await this.prisma.documentVault.findMany({
      where,
      include: {
        user: {
          select: { id: true, first_name: true, last_name: true, email: true },
        },
        property: { select: { id: true, property_title: true, city: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    const count = (st: DocumentStatus) =>
      documents.filter((d) => d.status === st).length;

    return {
      data: documents.map((document) => this.sanitizeDocument(document)),
      total: documents.length,
      verified: count('verified'),
      pending: count('pending'),
      rejected: count('rejected'),
      revoked: count('revoked'),
    };
  }

  // ── DELETE DOCUMENT ─────────────────────────────────────────
  async deleteDocument(documentId: string, userId: string, userRole: string) {
    const document = await this.prisma.documentVault.findUnique({
      where: { id: documentId },
    });
    if (!document) throw new NotFoundException('Document not found');

    if (document.user_id !== userId && userRole !== 'admin') {
      throw new ForbiddenException('You are not authorized to delete this document');
    }

    if (document.status === 'verified') {
      throw new ConflictException(
        'Verified documents cannot be deleted. Revoke the document instead.',
      );
    }

    await this.prisma.documentVault.delete({ where: { id: documentId } });
    await this.uploadService.deletePrivateFile(
      document.storage_object_id || '',
      document.mime_type,
      document.storage_resource_type,
    );

    this.logger.log(`Document deleted: ${documentId}`);

    return { message: 'Document deleted successfully' };
  }
}