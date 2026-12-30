import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { GeocodingService } from '../geocoding/geocoding.service';
import { InspectionStorageClient } from './storage/inspection-storage.client';
import { loadInspectionWithAccess } from './inspection-loader';
import { Actor, canDeleteMedia, canSeeReport } from './inspection-access';
import {
  INSPECTION_LIMITS,
  inspectionFolder,
  InspectionMediaType,
  MEDIA_RULES,
} from './inspection.constants';
import { UploadSignatureDto } from './dto/upload-signature.dto';
import { RegisterMediaDto } from './dto/register-media.dto';
import {
  DeleteMediaResponseDto,
  InspectionMediaDto,
  InspectionMediaUrlDto,
  UploadSignatureResponseDto,
} from './dto/responses/inspection-responses.dto';

/** A row of the inspection_media table, as far as this service uses it. */
export type MediaRow = {
  id: string;
  inspection_id: string;
  uploaded_by: string;
  media_type: InspectionMediaType;
  storage_object_id: string;
  storage_format: string | null;
  storage_resource_type: string;
  mime_type: string | null;
  file_size: number | null;
  latitude: number;
  longitude: number;
  altitude_m: number | null;
  captured_at: Date;
  distance_from_property_m: number | null;
  location_verified: boolean | null;
  provider_uploaded_at: Date | null;
  caption: string | null;
  created_at: Date;
};

@Injectable()
export class InspectionMediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: InspectionStorageClient,
    private readonly config: ConfigService,
  ) {}

  // ─────────────────────────────────────────────────────────
  // STEP 1: get a signed pass to upload straight to Cloudinary
  // ─────────────────────────────────────────────────────────

  async createUploadSignature(
    actor: Actor,
    inspectionId: string,
    dto: UploadSignatureDto,
  ): Promise<UploadSignatureResponseDto> {
    const { inspection, relation } = await loadInspectionWithAccess(
      this.prisma,
      inspectionId,
      actor,
    );

    if (!relation.isInspector) {
      throw new ForbiddenException(
        'Only the inspector assigned to this inspection can upload media',
      );
    }

    if (inspection.status !== 'in_progress') {
      throw new ConflictException(
        'Media can only be uploaded while the inspection is in progress. Check in first.',
      );
    }

    await this.assertRoomForMore(inspectionId);

    const rule = MEDIA_RULES[dto.media_type];
    const timestamp = Math.floor(Date.now() / 1000);

    // The server picks the file's name. The browser cannot choose where
    // the file goes or overwrite someone else's file.
    const publicId = `${inspectionFolder(inspectionId)}/${randomUUID()}`;
    const allowedFormats = rule.formats.join(',');

    // overwrite=false is part of the signature: the same signed pass can
    // never be used a second time to replace a file that is already stored.
    const signedParams = {
      allowed_formats: allowedFormats,
      overwrite: 'false',
      public_id: publicId,
      timestamp,
      type: 'authenticated',
    };

    return {
      upload_url: `https://api.cloudinary.com/v1_1/${this.storage.cloudName}/${rule.resource_type}/upload`,
      fields: {
        api_key: this.storage.apiKey,
        timestamp,
        signature: this.storage.signUpload(signedParams),
        public_id: publicId,
        type: 'authenticated',
        allowed_formats: allowedFormats,
        overwrite: 'false',
      },
      resource_type: rule.resource_type,
      allowed_formats: rule.formats,
      max_file_bytes: rule.max_bytes,
      expires_at: new Date(
        (timestamp + INSPECTION_LIMITS.upload_signature_ttl_seconds) * 1000,
      ).toISOString(),
    };
  }

  // ─────────────────────────────────────────────────────────
  // STEP 2: tell the backend the upload finished
  // ─────────────────────────────────────────────────────────

  async register(
    actor: Actor,
    inspectionId: string,
    dto: RegisterMediaDto,
  ): Promise<InspectionMediaDto> {
    const { inspection, relation } = await loadInspectionWithAccess(
      this.prisma,
      inspectionId,
      actor,
    );

    if (!relation.isInspector) {
      throw new ForbiddenException(
        'Only the inspector assigned to this inspection can add media',
      );
    }

    if (inspection.status !== 'in_progress') {
      throw new ConflictException(
        'Media can only be added while the inspection is in progress',
      );
    }

    // The file must sit inside THIS inspection's folder.
    if (!dto.public_id.startsWith(`${inspectionFolder(inspectionId)}/`)) {
      throw new BadRequestException(
        'This upload does not belong to this inspection',
      );
    }

    const capturedAt = this.parseCapturedAt(dto.captured_at);

    const duplicate = await this.prisma.inspectionMedia.findUnique({
      where: { storage_object_id: dto.public_id },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException('This upload has already been registered');
    }

    await this.assertRoomForMore(inspectionId);

    // Ask Cloudinary what was REALLY uploaded. Never trust the browser.
    const rule = MEDIA_RULES[dto.media_type];
    const asset = await this.storage.getAsset(dto.public_id, rule.resource_type);

    if (!asset) {
      throw new BadRequestException(
        'We could not find that upload. Finish uploading the file, then register it.',
      );
    }

    const problem = this.checkAsset(asset, dto.media_type);
    if (problem) {
      // Remove the unwanted file so it does not sit in storage unused.
      await this.storage.deleteAsset(dto.public_id, rule.resource_type);
      throw new BadRequestException(problem);
    }

    const { distance, verified } = this.measureFromProperty(
      inspection.property,
      dto.latitude,
      dto.longitude,
    );

    let created: MediaRow;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        // Lock the inspection, but only while it is STILL in progress and
        // still assigned to this inspector. If the report was submitted (or
        // the inspector changed) while we were asking Cloudinary, nothing
        // matches and the file is not saved. Holding this lock also makes a
        // simultaneous submit wait until this row is saved.
        const stillOpen = await tx.inspection.updateMany({
          where: {
            id: inspectionId,
            status: 'in_progress',
            inspector_id: actor.id,
          },
          data: { updated_at: new Date() },
        });

        if (stillOpen.count !== 1) {
          throw new ConflictException(
            'The inspection is no longer in progress, so this file was not added',
          );
        }

        // Counted again under the lock, so two uploads at the same moment
        // cannot both squeeze past the limit.
        const count = await tx.inspectionMedia.count({
          where: { inspection_id: inspectionId },
        });
        if (count >= INSPECTION_LIMITS.max_media_per_inspection) {
          throw new UnprocessableEntityException(
            `An inspection can have at most ${INSPECTION_LIMITS.max_media_per_inspection} media files`,
          );
        }

        return (await tx.inspectionMedia.create({
          data: {
            inspection_id: inspectionId,
            uploaded_by: actor.id,
            media_type: dto.media_type,
            storage_object_id: dto.public_id,
            storage_format: asset.format,
            storage_resource_type: rule.resource_type,
            mime_type: this.mimeFor(rule.resource_type, asset.format),
            file_size: asset.bytes,
            latitude: dto.latitude,
            longitude: dto.longitude,
            altitude_m: dto.altitude_m ?? null,
            captured_at: capturedAt,
            distance_from_property_m: distance,
            location_verified: verified,
            provider_uploaded_at: asset.created_at
              ? new Date(asset.created_at)
              : null,
            caption: dto.caption ?? null,
          },
        })) as MediaRow;
      });
    } catch (error: any) {
      // Two requests registering the same file at the same moment.
      if (error?.code === 'P2002') {
        throw new ConflictException('This upload has already been registered');
      }
      throw error;
    }

    return this.toResponse(created);
  }

  // ─────────────────────────────────────────────────────────
  // READ A FRESH LINK
  // ─────────────────────────────────────────────────────────

  async getMediaUrl(
    actor: Actor,
    inspectionId: string,
    mediaId: string,
  ): Promise<InspectionMediaUrlDto> {
    const { inspection, relation } = await loadInspectionWithAccess(
      this.prisma,
      inspectionId,
      actor,
    );

    if (!canSeeReport(relation, inspection.status)) {
      throw new ForbiddenException(
        'The report is not available to you yet',
      );
    }

    const row = (await this.prisma.inspectionMedia.findFirst({
      where: { id: mediaId, inspection_id: inspectionId },
    })) as MediaRow | null;

    if (!row) {
      throw new NotFoundException('Media not found');
    }

    const link = this.storage.createTemporaryUrl(
      row.storage_object_id,
      row.storage_format,
      row.storage_resource_type,
      INSPECTION_LIMITS.signed_url_ttl_seconds,
    );

    return {
      media_id: row.id,
      url: link.url,
      url_expires_at: link.expires_at.toISOString(),
    };
  }

  // ─────────────────────────────────────────────────────────
  // DELETE
  // ─────────────────────────────────────────────────────────

  async deleteMedia(
    actor: Actor,
    inspectionId: string,
    mediaId: string,
  ): Promise<DeleteMediaResponseDto> {
    const { inspection, relation } = await loadInspectionWithAccess(
      this.prisma,
      inspectionId,
      actor,
    );

    if (!canDeleteMedia(relation, inspection.status)) {
      throw new ForbiddenException(
        'You cannot delete media from this inspection right now',
      );
    }

    const row = (await this.prisma.inspectionMedia.findFirst({
      where: { id: mediaId, inspection_id: inspectionId },
    })) as MediaRow | null;

    if (!row) {
      throw new NotFoundException('Media not found');
    }

    // The row, the audit note and a check that the inspection is still in
    // the status we saw are all saved together. A report that was submitted
    // a moment ago can no longer lose a file.
    await this.prisma.$transaction(async (tx) => {
      const unchanged = await tx.inspection.updateMany({
        where: { id: inspectionId, status: inspection.status },
        data: { updated_at: new Date() },
      });

      if (unchanged.count !== 1) {
        throw new ConflictException(
          'This inspection was changed by someone else. Reload it and try again.',
        );
      }

      const removed = await tx.inspectionMedia.deleteMany({
        where: { id: row.id, inspection_id: inspectionId },
      });

      if (removed.count !== 1) {
        throw new NotFoundException('Media not found');
      }

      await tx.inspectionStatusHistory.create({
        data: {
          inspection_id: inspectionId,
          from_status: inspection.status,
          to_status: inspection.status,
          changed_by: actor.id,
          note: `Media removed: ${row.media_type} ${row.id}`,
        },
      });
    });

    await this.storage.deleteAsset(row.storage_object_id, row.storage_resource_type);

    return { deleted: true, media_id: row.id };
  }

  // ─────────────────────────────────────────────────────────
  // SHAPING
  // ─────────────────────────────────────────────────────────

  /** Turns a database row into the API shape, with a temporary link. */
  toResponse(row: MediaRow): InspectionMediaDto {
    const link = this.storage.createTemporaryUrl(
      row.storage_object_id,
      row.storage_format,
      row.storage_resource_type,
      INSPECTION_LIMITS.signed_url_ttl_seconds,
    );

    return {
      id: row.id,
      media_type: row.media_type,
      url: link.url,
      url_expires_at: link.expires_at.toISOString(),
      mime_type: row.mime_type,
      file_size: row.file_size,
      latitude: row.latitude,
      longitude: row.longitude,
      altitude_m: row.altitude_m,
      captured_at: row.captured_at.toISOString(),
      distance_from_property_m: row.distance_from_property_m,
      location_verified: row.location_verified,
      provider_uploaded_at: row.provider_uploaded_at
        ? row.provider_uploaded_at.toISOString()
        : null,
      caption: row.caption,
      uploaded_by: row.uploaded_by,
      created_at: row.created_at.toISOString(),
    };
  }

  // ─────────────────────────────────────────────────────────
  // HELPERS
  // ─────────────────────────────────────────────────────────

  private async assertRoomForMore(inspectionId: string): Promise<void> {
    const count = await this.prisma.inspectionMedia.count({
      where: { inspection_id: inspectionId },
    });

    if (count >= INSPECTION_LIMITS.max_media_per_inspection) {
      throw new UnprocessableEntityException(
        `An inspection can have at most ${INSPECTION_LIMITS.max_media_per_inspection} media files`,
      );
    }
  }

  private parseCapturedAt(value: string): Date {
    const at = new Date(value);
    const now = Date.now();

    if (at.getTime() > now + INSPECTION_LIMITS.captured_at_future_skew_ms) {
      throw new BadRequestException('captured_at cannot be in the future');
    }

    const maxAgeMs = INSPECTION_LIMITS.captured_at_max_age_days * 24 * 60 * 60 * 1000;
    if (at.getTime() < now - maxAgeMs) {
      throw new BadRequestException(
        `captured_at cannot be older than ${INSPECTION_LIMITS.captured_at_max_age_days} days`,
      );
    }

    return at;
  }

  /** Returns a sentence describing what is wrong, or null when it is fine. */
  private checkAsset(
    asset: { type: string; format: string | null; bytes: number },
    mediaType: InspectionMediaType,
  ): string | null {
    const rule = MEDIA_RULES[mediaType];

    if (asset.type !== 'authenticated') {
      return 'The file was not uploaded as a private file';
    }

    if (!asset.format || !rule.formats.includes(asset.format.toLowerCase())) {
      return `A ${mediaType} must be one of: ${rule.formats.join(', ')}`;
    }

    if (asset.bytes > rule.max_bytes) {
      const limitMb = Math.round(rule.max_bytes / (1024 * 1024));
      return `The file is too large. The limit for a ${mediaType} is ${limitMb} MB`;
    }

    return null;
  }

  /**
   * The SERVER measures how far the media was from the property. The
   * client's coordinates are only a claim; the distance and the verdict
   * are ours. No property coordinates means "could not be checked" (null),
   * never "verified".
   */
  private measureFromProperty(
    property: { latitude: number | null; longitude: number | null },
    latitude: number,
    longitude: number,
  ): { distance: number | null; verified: boolean | null } {
    if (property.latitude === null || property.longitude === null) {
      return { distance: null, verified: null };
    }

    const meters =
      GeocodingService.distanceKm(
        property.latitude,
        property.longitude,
        latitude,
        longitude,
      ) * 1000;

    const maxMeters = Number(
      this.config.get('inspections.maxDistanceMeters') ??
        INSPECTION_LIMITS.default_max_distance_meters,
    );

    return {
      distance: Math.round(meters * 10) / 10,
      verified: meters <= maxMeters,
    };
  }

  private mimeFor(resourceType: string, format: string | null): string | null {
    if (!format) return null;
    const normalized = format.toLowerCase() === 'jpg' ? 'jpeg' : format.toLowerCase();
    return `${resourceType}/${normalized}`;
  }
}