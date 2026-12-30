import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

export type StoredAsset = {
  public_id: string;
  resource_type: string;
  /** Cloudinary delivery type. Private files are "authenticated". */
  type: string;
  format: string | null;
  bytes: number;
  /** ISO time Cloudinary received the file. */
  created_at: string | null;
};

/**
 * The ONLY class that talks to Cloudinary for inspections.
 *
 * Think of Cloudinary as a warehouse. The frontend carries the box there
 * itself (direct upload), but only with a pass this class signed. When the
 * inspector then says "I delivered box X", this class phones the warehouse
 * to check that box X really is there and is what they claim.
 */
@Injectable()
export class InspectionStorageClient {
  private readonly logger = new Logger(InspectionStorageClient.name);

  constructor(private readonly config: ConfigService) {
    cloudinary.config({
      cloud_name: this.config.get<string>('cloudinary.cloudName'),
      api_key: this.config.get<string>('cloudinary.apiKey'),
      api_secret: this.config.get<string>('cloudinary.apiSecret'),
    });
  }

  get cloudName(): string {
    return this.config.get<string>('cloudinary.cloudName', '');
  }

  get apiKey(): string {
    return this.config.get<string>('cloudinary.apiKey', '');
  }

  /** Signs upload parameters so the browser can upload directly. */
  signUpload(params: Record<string, string | number>): string {
    return cloudinary.utils.api_sign_request(
      params,
      this.config.get<string>('cloudinary.apiSecret', ''),
    );
  }

  /** Asks Cloudinary about an uploaded file. Returns null when it is not there. */
  async getAsset(
    publicId: string,
    resourceType: string,
  ): Promise<StoredAsset | null> {
    try {
      const asset = await cloudinary.api.resource(publicId, {
        type: 'authenticated',
        resource_type: resourceType,
      });

      return {
        public_id: asset.public_id,
        resource_type: asset.resource_type,
        type: asset.type,
        format: asset.format ?? null,
        bytes: asset.bytes,
        created_at: asset.created_at ?? null,
      };
    } catch (error: any) {
      const code = error?.error?.http_code ?? error?.http_code;
      if (code === 404) {
        return null;
      }
      throw error;
    }
  }

  /** Best-effort delete: a Cloudinary hiccup must not fail the request. */
  async deleteAsset(publicId: string, resourceType: string): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId, {
        type: 'authenticated',
        resource_type: resourceType,
        invalidate: true,
      });
    } catch (error) {
      this.logger.warn(
        `Could not delete Cloudinary asset ${publicId}: ${(error as Error).message}`,
      );
    }
  }

  /** A download link that stops working after `ttlSeconds`. */
  createTemporaryUrl(
    publicId: string,
    format: string | null,
    resourceType: string,
    ttlSeconds: number,
  ): { url: string; expires_at: Date } {
    const expiresAtSeconds = Math.floor(Date.now() / 1000) + ttlSeconds;

    const url = cloudinary.utils.private_download_url(publicId, format || 'jpg', {
      resource_type: resourceType,
      type: 'authenticated',
      expires_at: expiresAtSeconds,
      attachment: false,
    });

    return { url, expires_at: new Date(expiresAtSeconds * 1000) };
  }
}