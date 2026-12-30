import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VaultDocumentType } from '../document-type.enum';

export enum VaultDocumentStatus {
  pending = 'pending',
  verified = 'verified',
  rejected = 'rejected',
  revoked = 'revoked',
}

// These classes describe ONLY the `data` payload. ApiSuccessResponse() wraps
// them in { success, data } for Swagger, and the global ResponseInterceptor
// does the same at runtime.

export class VaultPropertySummaryDto {
  @ApiProperty({ example: '3f2b7c1e-8a4d-4b6e-9c1a-2d5e6f7a8b9c' })
  id!: string;

  @ApiProperty({ example: '4-Bedroom Duplex' })
  property_title!: string;

  @ApiProperty({ example: 'Lekki' })
  city!: string;

  @ApiProperty({ example: 'Lagos' })
  state!: string;
}

export class VaultOwnerDto {
  @ApiProperty({ example: '9a1c2d3e-4f50-6172-8394-a5b6c7d8e9f0' })
  id!: string;

  @ApiProperty({ example: 'John' })
  first_name!: string;

  @ApiProperty({ example: 'Doe' })
  last_name!: string;

  @ApiProperty({ example: 'john@example.com' })
  email!: string;
}

export class VaultDocumentDto {
  @ApiProperty({ example: 'b7e1a2c3-d4f5-4678-9abc-def012345678' })
  id!: string;

  @ApiProperty({ example: '9a1c2d3e-4f50-6172-8394-a5b6c7d8e9f0' })
  user_id!: string;

  @ApiPropertyOptional({
    example: '3f2b7c1e-8a4d-4b6e-9c1a-2d5e6f7a8b9c',
    nullable: true,
  })
  property_id!: string | null;

  @ApiProperty({ example: 'Land Title Document' })
  document_name!: string;

  @ApiProperty({ enum: VaultDocumentType, example: 'title_deed' })
  document_type!: VaultDocumentType;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Legacy field. New private documents never expose a permanent URL.',
  })
  document_url!: string | null;

  @ApiPropertyOptional({ example: 'domyheritage/document-vault/abc123', nullable: true })
  storage_object_id!: string | null;

  @ApiPropertyOptional({ example: 'pdf', nullable: true })
  storage_format!: string | null;

  @ApiPropertyOptional({ example: 'raw', nullable: true })
  storage_resource_type!: string | null;

  @ApiPropertyOptional({ example: 'application/pdf', nullable: true })
  mime_type!: string | null;

  @ApiPropertyOptional({ example: 245760, nullable: true })
  file_size!: number | null;

  @ApiPropertyOptional({
    description: 'Link encoded in the QR code',
    example: 'https://api.domyheritage.com/api/v1/document-vault/verify/<64-char-token>',
    nullable: true,
  })
  qr_code!: string | null;

  @ApiPropertyOptional({
    description: '64-character random token used in the QR link',
    example: 'a3f1c9e87b2d4056f1e8a7c6b5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f00112233a',
    nullable: true,
  })
  qr_token!: string | null;

  @ApiProperty({
    enum: VaultDocumentStatus,
    example: 'pending',
    description: 'pending = not reviewed, verified = approved, rejected = not accepted, revoked = was verified, no longer valid',
  })
  status!: VaultDocumentStatus;

  @ApiPropertyOptional({
    example: 'The title does not match the property owner.',
    nullable: true,
    description: 'Why the last status change was made (shown to the owner and admins)',
  })
  status_reason!: string | null;

  @ApiPropertyOptional({ example: '2026-07-02T00:00:00.000Z', nullable: true })
  status_changed_at!: Date | null;

  @ApiPropertyOptional({ example: 'c1d2e3f4-a5b6-4789-8abc-0123456789de', nullable: true })
  status_changed_by!: string | null;

  @ApiProperty({ example: false, description: 'true only when status is "verified" (older field, kept for compatibility)' })
  is_verified!: boolean;

  @ApiPropertyOptional({ example: '2026-07-02T00:00:00.000Z', nullable: true })
  verified_at!: Date | null;

  @ApiPropertyOptional({
    description: 'ID of the admin who verified the document',
    example: 'c1d2e3f4-a5b6-4789-8abc-0123456789de',
    nullable: true,
  })
  verified_by!: string | null;

  @ApiProperty({ example: '2026-07-01T00:00:00.000Z' })
  created_at!: Date;

  @ApiProperty({ example: '2026-07-01T00:00:00.000Z' })
  updated_at!: Date;

  @ApiPropertyOptional({ type: VaultPropertySummaryDto, nullable: true })
  property?: VaultPropertySummaryDto | null;
}

export class VaultDocumentDetailDto extends VaultDocumentDto {
  @ApiProperty({ type: VaultOwnerDto })
  user!: VaultOwnerDto;
}

export class VaultDocumentWithOwnerDto extends VaultDocumentDto {
  @ApiProperty({ type: VaultOwnerDto })
  user!: VaultOwnerDto;
}

export class UploadVaultDocumentResponseDto {
  @ApiProperty({
    example: 'Document uploaded successfully. Pending admin verification.',
  })
  message!: string;

  @ApiProperty({ type: VaultDocumentDto })
  document!: VaultDocumentDto;
}

export class MyDocumentsResponseDto {
  @ApiProperty({ type: [VaultDocumentDto] })
  data!: VaultDocumentDto[];

  @ApiProperty({ example: 1 })
  total!: number;
}

export class PropertyDocumentsResponseDto {
  @ApiProperty({ example: '3f2b7c1e-8a4d-4b6e-9c1a-2d5e6f7a8b9c' })
  property_id!: string;

  @ApiProperty({ example: '4-Bedroom Duplex' })
  property_title!: string;

  @ApiProperty({ type: [VaultDocumentWithOwnerDto] })
  data!: VaultDocumentWithOwnerDto[];

  @ApiProperty({ example: 1 })
  total!: number;
}

export class AdminDocumentsResponseDto {
  @ApiProperty({ type: [VaultDocumentWithOwnerDto] })
  data!: VaultDocumentWithOwnerDto[];

  @ApiProperty({ example: 10 })
  total!: number;

  @ApiProperty({ example: 7 })
  verified!: number;

  @ApiProperty({ example: 3 })
  pending!: number;

  @ApiProperty({ example: 1 })
  rejected!: number;

  @ApiProperty({ example: 0 })
  revoked!: number;
}

export class VaultMessageResponseDto {
  @ApiProperty({ example: 'Document verified successfully' })
  message!: string;
}

export class VaultStatusChangeResponseDto {
  @ApiProperty({ example: 'Document verified successfully' })
  message!: string;

  @ApiProperty({ enum: VaultDocumentStatus, example: 'verified' })
  status!: VaultDocumentStatus;
}

export class PublicVerifyOwnerDto {
  @ApiProperty({ example: 'John' })
  first_name!: string;

  @ApiProperty({ example: 'D.', description: 'Last name initial only' })
  last_name!: string;
}

export class PublicVerifyResponseDto {
  @ApiProperty({
    description: 'true ONLY when an admin has verified the document',
    example: true,
  })
  verified!: boolean;

  @ApiProperty({
    description: 'Same value as `verified` (kept for existing frontend screens)',
    example: true,
  })
  is_admin_verified!: boolean;

  @ApiProperty({
    enum: VaultDocumentStatus,
    description:
      '"verified" = an admin approved it. "pending" = not reviewed yet. "rejected" = reviewed and not accepted. "revoked" = was verified, no longer valid. Only "verified" should be trusted.',
    example: 'verified',
  })
  status!: VaultDocumentStatus;

  @ApiProperty({
    example: 'This document has been reviewed and verified by DomyHeritage.',
  })
  message!: string;

  @ApiProperty({ example: 'Land Title Document' })
  document_name!: string;

  @ApiProperty({ enum: VaultDocumentType, example: 'title_deed' })
  document_type!: VaultDocumentType;

  @ApiPropertyOptional({ description: 'Masked: first name + last initial', example: 'John D.', nullable: true })
  owner_name!: string | null;

  @ApiPropertyOptional({ type: PublicVerifyOwnerDto, nullable: true })
  owner!: PublicVerifyOwnerDto | null;

  @ApiPropertyOptional({
    example: { property_title: '4-Bedroom Duplex', city: 'Lekki', state: 'Lagos' },
    nullable: true,
  })
  property!: { property_title: string; city: string; state: string } | null;

  @ApiProperty({ example: '2026-07-01T00:00:00.000Z' })
  uploaded_at!: Date;

  @ApiPropertyOptional({ example: '2026-07-02T00:00:00.000Z', nullable: true, description: 'Only set when status is "verified"' })
  verified_at!: Date | null;

  @ApiPropertyOptional({ example: '2026-07-02T00:00:00.000Z', nullable: true, description: 'When the status last changed' })
  status_changed_at!: Date | null;
}