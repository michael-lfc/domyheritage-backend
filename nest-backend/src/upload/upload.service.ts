import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UploadApiResponse, v2 as cloudinary } from 'cloudinary';

// 4 MB, not higher: Vercel rejects any request body over 4.5 MB before it reaches
// this app, and multipart encoding adds overhead. Do not raise this unless uploads
// move to direct-to-Cloudinary. Keep the controller and the frontend in sync.
export const MAX_PRIVATE_DOCUMENT_SIZE = 4 * 1024 * 1024;

const ALLOWED_PRIVATE_DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export interface PrivateUploadResult {
  /** Cloudinary public_id used as the private storage reference. */
  storage_object_id: string;
  /** Cloudinary format, for example pdf, jpg or png. */
  storage_format: string;
  /** Resource type returned by Cloudinary: image, video or raw. */
  storage_resource_type: string;
  /** MIME type supplied by the multipart upload. */
  mime_type: string;
  /** Size in bytes. */
  file_size: number;
}

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(private readonly config: ConfigService) {
    cloudinary.config({
      cloud_name: this.config.get<string>('cloudinary.cloudName'),
      api_key: this.config.get<string>('cloudinary.apiKey'),
      api_secret: this.config.get<string>('cloudinary.apiSecret'),
    });
  }

  /**
   * Existing general-purpose upload used by avatars and other public media.
   * Document Vault uploads must use uploadPrivateDocument() instead.
   */
  async uploadFile(
    file: Express.Multer.File,
  ): Promise<{ url: string; public_id: string }> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('No file provided');
    }

    const result = await this.uploadBuffer(file.buffer, {
      folder: 'domyheritage',
      resource_type: 'auto',
      transformation: [{ quality: 'auto', fetch_format: 'auto' }],
    });

    return {
      url: result.secure_url,
      public_id: result.public_id,
    };
  }

  /**
   * Upload a Document Vault file as an authenticated Cloudinary asset.
   * The returned storage_object_id is safe to persist; the permanent
   * secure_url must not be persisted or returned to clients for vault files.
   */
  async uploadPrivateDocument(
    file: Express.Multer.File,
    folder = 'domyheritage/document-vault',
  ): Promise<PrivateUploadResult> {
    this.validatePrivateDocument(file);

    const result = await this.uploadBuffer(file.buffer, {
      folder,
      resource_type: 'auto',
      type: 'authenticated',
      access_mode: 'authenticated',
      use_filename: false,
      unique_filename: true,
      overwrite: false,
    });

    return {
      storage_object_id: result.public_id,
      storage_format: result.format || this.formatFromMimeType(file.mimetype),
      storage_resource_type: result.resource_type,
      mime_type: file.mimetype,
      file_size: result.bytes || file.size,
    };
  }

  /**
   * Generate a Cloudinary private download URL (ten minutes unless ttlSeconds
   * says otherwise). Authorization must be completed by the calling service first.
   */
  async createTemporaryDownloadUrl(
    storageObjectId: string,
    storageFormat: string,
    mimeType?: string | null,
    storageResourceType?: string | null,
    ttlSeconds = 10 * 60,
  ): Promise<string> {
    if (!storageObjectId) {
      throw new BadRequestException('Document storage reference is missing');
    }

    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    const resourceType =
      storageResourceType || this.resourceTypeFromMimeType(mimeType);

    return cloudinary.utils.private_download_url(
      storageObjectId,
      storageFormat || 'raw',
      {
        resource_type: resourceType,
        type: 'authenticated',
        expires_at: expiresAt,
        attachment: false,
      },
    );
  }

  /**
   * Delete an authenticated Cloudinary asset. Cleanup is intentionally
   * best-effort so a successful database deletion is not turned into a 500
   * solely because Cloudinary cleanup is temporarily unavailable.
   */
  async deletePrivateFile(
    storageObjectId: string,
    mimeType?: string | null,
    storageResourceType?: string | null,
  ): Promise<void> {
    if (!storageObjectId) return;

    const resourceType =
      storageResourceType || this.resourceTypeFromMimeType(mimeType);

    try {
      await cloudinary.uploader.destroy(storageObjectId, {
        resource_type: resourceType,
        type: 'authenticated',
        invalidate: true,
      });
    } catch (error) {
      this.logger.warn(
        `Unable to delete private Cloudinary asset ${storageObjectId}: ${String(error)}`,
      );
    }
  }

  async uploadMultipleFiles(
    files: Express.Multer.File[],
  ): Promise<{ url: string; public_id: string }[]> {
    if (!files?.length) {
      throw new BadRequestException('No files provided');
    }

    return Promise.all(files.map((file) => this.uploadFile(file)));
  }

  async deleteFile(publicId: string): Promise<void> {
    if (!publicId) return;
    await cloudinary.uploader.destroy(publicId);
  }

  private validatePrivateDocument(file: Express.Multer.File): void {
    if (!file?.buffer?.length) {
      throw new BadRequestException('No document file provided');
    }

    if (file.size > MAX_PRIVATE_DOCUMENT_SIZE) {
      throw new BadRequestException(
        `Document file must not exceed ${MAX_PRIVATE_DOCUMENT_SIZE / 1024 / 1024} MB`,
      );
    }

    if (!ALLOWED_PRIVATE_DOCUMENT_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        'Unsupported document type. Only PDF, JPEG, PNG and WebP files are allowed.',
      );
    }

    // file.mimetype is supplied by the sender, so also check the file's real
    // first bytes and make sure they match the type that was claimed.
    const detected = this.detectMimeType(file.buffer);
    if (detected !== file.mimetype) {
      throw new BadRequestException(
        'The file content does not match its type. Upload a real PDF, JPEG, PNG or WebP file.',
      );
    }
  }

  private detectMimeType(buffer: Buffer): string | null {
    const startsWith = (bytes: number[], offset = 0) =>
      buffer.length >= offset + bytes.length &&
      bytes.every((byte, i) => buffer[offset + i] === byte);

    // PDF: "%PDF-" may appear anywhere in the first 1024 bytes.
    if (buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
      return 'application/pdf';
    }
    if (startsWith([0xff, 0xd8, 0xff])) return 'image/jpeg';
    if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
      return 'image/png';
    }
    // WebP: "RIFF" + 4 size bytes + "WEBP".
    if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
      return 'image/webp';
    }
    return null;
  }

  private async uploadBuffer(
    buffer: Buffer,
    options: Record<string, unknown>,
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        options,
        (error, result) => {
          if (error) {
            reject(new BadRequestException(error.message));
          } else if (!result) {
            reject(new BadRequestException('Cloudinary upload returned no result'));
          } else {
            resolve(result);
          }
        },
      ).end(buffer);
    });
  }

  private resourceTypeFromMimeType(mimeType?: string | null): string {
    if (mimeType?.startsWith('image/')) return 'image';
    if (mimeType?.startsWith('video/')) return 'video';
    return 'raw';
  }

  private formatFromMimeType(mimeType: string): string {
    switch (mimeType) {
      case 'application/pdf':
        return 'pdf';
      case 'image/jpeg':
        return 'jpg';
      case 'image/png':
        return 'png';
      case 'image/webp':
        return 'webp';
      default:
        return 'raw';
    }
  }
}