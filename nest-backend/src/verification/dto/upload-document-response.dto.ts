import { ApiProperty } from '@nestjs/swagger';

// Deliberately has no file link or storage reference: the file is private and
// can only be opened by an admin through GET /verification/document/:id/view.
export class UploadedVerificationDocumentDto {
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
    example: 'pending',
  })
  status!: string;

  @ApiProperty({ example: 'document expired', nullable: true })
  reason!: string | null;

  @ApiProperty({
    example: '2026-08-17T20:30:00.000Z',
  })
  created_at!: Date;

  @ApiProperty({
    example: 'user-uuid',
  })
  user_id!: string;
}

export class UploadDocumentResponseDto {
  @ApiProperty({
    example: 'Document uploaded successfully. Pending admin review.',
  })
  message!: string;

  @ApiProperty({ enum: ['none', 'selfie', 'admin_review'], example: 'selfie' })
  next_step!: 'none' | 'selfie' | 'admin_review';

  @ApiProperty({
    type: UploadedVerificationDocumentDto,
  })
  document!: UploadedVerificationDocumentDto;
}
