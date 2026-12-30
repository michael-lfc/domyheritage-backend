import { ApiProperty } from '@nestjs/swagger';

export class PendingVerificationUserDto {
  @ApiProperty({
    example: 'a3f1c2d4-5b6e-4f70-8a91-0b1c2d3e4f50',
  })
  id!: string;

  @ApiProperty({
    example: 'Michael',
  })
  first_name!: string;

  @ApiProperty({
    example: 'Agwogie',
  })
  last_name!: string;

  @ApiProperty({
    example: 'michael@example.com',
  })
  email!: string;

  @ApiProperty({
    example: 'user',
  })
  role!: string;

  @ApiProperty({
    example: 'document',
    enum: ['identity_number', 'document'],
    nullable: true,
  })
  kyc_verification_method!: string | null;
}

export class PendingVerificationCheckDto {
  @ApiProperty({
    example: 'face_match',
    enum: ['government_lookup', 'document_analysis', 'liveness', 'face_match', 'aml_screening', 'manual_review'],
    description: 'Which automated check this result belongs to.',
  })
  type!: string;

  @ApiProperty({
    example: 'failed',
    enum: ['pending', 'processing', 'passed', 'failed', 'inconclusive', 'skipped'],
  })
  status!: string;

  @ApiProperty({
    example: 'Selfie did not sufficiently match the document photo',
    nullable: true,
    description: 'Why this check needs a human look. Null when the check passed.',
  })
  review_reason!: string | null;

  @ApiProperty({
    example: '2026-10-29T09:15:00.000Z',
  })
  created_at!: Date;
}

export class PendingVerificationResponseDto {
  @ApiProperty({
    example: 'c8d7a8f2-2f3b-4f8e-9f12-123456789abc',
    description: 'Primary identity document UUID. Use this id for every document and selfie endpoint, not the user id.',
  })
  id!: string;

  @ApiProperty({
    example: 'national_id',
  })
  document_type!: string;

  @ApiProperty({
    example: 'primary_identity',
    enum: ['primary_identity', 'proof_of_address'],
  })
  document_purpose!: string;

  @ApiProperty({
    example: 'image/jpeg',
    nullable: true,
  })
  mime_type!: string | null;

  @ApiProperty({
    example: 245120,
    description: 'File size in bytes',
    nullable: true,
  })
  file_size!: number | null;

  @ApiProperty({
    example: true,
    description:
      'True when the document is in private storage and can be opened with GET /verification/document/:id/view. ' +
      'False for documents uploaded before private storage; ask the user to resubmit them.',
  })
  viewable!: boolean;

  @ApiProperty({
    example: true,
    description:
      'True when a selfie was stored for this verification and can be opened with GET /verification/selfie/:id/view. ' +
      'False when none was stored (for example selfies sent before this feature existed); ask the user to submit a new selfie.',
  })
  selfie_viewable!: boolean;

  @ApiProperty({
    example: 'pending',
  })
  status!: string;

  @ApiProperty({
    example: '2026-10-29T09:10:00.000Z',
  })
  created_at!: Date;

  @ApiProperty({
    type: [PendingVerificationCheckDto],
    description: 'Automated check results, newest first. Use them to decide how closely to review the selfie.',
  })
  checks!: PendingVerificationCheckDto[];

  @ApiProperty({
    type: PendingVerificationUserDto,
  })
  user!: PendingVerificationUserDto;
}

export class PendingVerificationPageDto {
  @ApiProperty({ type: [PendingVerificationResponseDto] })
  items!: PendingVerificationResponseDto[];

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 3 })
  total_pages!: number;
}