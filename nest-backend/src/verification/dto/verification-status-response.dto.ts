import { ApiProperty } from '@nestjs/swagger';

export class VerificationStatusDocumentDto {
  @ApiProperty({
    example: 'c8d7a8f2-2f3b-4f8e-9f12-123456789abc',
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
    example: 'pending',
  })
  status!: string;

  @ApiProperty({
    example: 'The photo is blurry. Please upload a clearer copy.',
    nullable: true,
  })
  rejection_reason!: string | null;

  @ApiProperty({ example: 'document expired', nullable: true })
  reason!: string | null;

  @ApiProperty({
    example: '2026-08-17T20:30:00.000Z',
  })
  created_at!: Date;
}

export class VerificationStatusResponseDto {
  @ApiProperty({
    example: 'document',
    enum: ['identity_number', 'document'],
    nullable: true,
  })
  verification_method!: string | null;

  @ApiProperty({ enum: ['none', 'selfie', 'admin_review'], example: 'selfie' })
  next_step!: 'none' | 'selfie' | 'admin_review';

  @ApiProperty({
    example: 'submitted',
  })
  kyc_status!: string;

  @ApiProperty({
    example: '2026-08-17T20:30:00.000Z',
    nullable: true,
  })
  kyc_verified_at!: Date | null;

  @ApiProperty({
    example: false,
    description:
      'KYC verification flag. True only when kyc_status is "verified" (an admin approved a document, or BVN/NIN passed). ' +
      'It stays false while documents are pending review.',
  })
  is_verified!: boolean;

  @ApiProperty({
    example: true,
    description:
      'Email/phone/Google sign-up verification flag. Unrelated to KYC: it is true for any user who confirmed their OTP.',
  })
  account_verified!: boolean;

  @ApiProperty({
    example: true,
  })
  bvn_verified!: boolean;

  @ApiProperty({
    example: '8901',
    nullable: true,
  })
  bvn_last4!: string | null;

  @ApiProperty({
    example: true,
  })
  nin_verified!: boolean;

  @ApiProperty({
    example: '2109',
    nullable: true,
  })
  nin_last4!: string | null;

  @ApiProperty({
    type: [VerificationStatusDocumentDto],
  })
  documents!: VerificationStatusDocumentDto[];
}
