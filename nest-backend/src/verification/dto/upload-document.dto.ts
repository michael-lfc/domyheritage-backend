import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum DocumentTypeDto {
  national_id = 'national_id',
  drivers_license = 'drivers_license',
  international_passport = 'international_passport',
  voters_card = 'voters_card',
  proof_of_address = 'proof_of_address',
  utility_bill = 'utility_bill',
  bank_statement = 'bank_statement',
}

export enum KycDocumentPurposeDto {
  primary_identity = 'primary_identity',
  proof_of_address = 'proof_of_address',
}

export enum DocumentSidesDto {
  identity_page = 'identity_page',
  front_back = 'front_back',
}

// Text fields that come with the multipart upload. The file itself is sent in
// the "file" part and is handled by the controller, never by this DTO.
export class UploadDocumentDto {
  @ApiPropertyOptional({
    enum: DocumentSidesDto,
    description:
      'Use identity_page for a passport. Use front_back for a national ID or driver’s licence; include both sides in the PDF or image upload.',
  })
  @IsOptional()
  @IsEnum(DocumentSidesDto)
  document_sides?: DocumentSidesDto;

  @ApiPropertyOptional({
    example: 'NG',
    description: 'ISO country code of the authority that issued the document.',
  })
  @IsOptional()
  @IsString()
  @Length(2, 3)
  issuing_country?: string;

  @ApiProperty({
    enum: DocumentTypeDto,
    example: DocumentTypeDto.international_passport,
    description: 'Primary identity document, or optional proof of address.',
  })
  @IsEnum(DocumentTypeDto)
  document_type!: DocumentTypeDto;

  @ApiPropertyOptional({
    enum: KycDocumentPurposeDto,
    example: KycDocumentPurposeDto.primary_identity,
    description: 'Optional; the backend infers and validates it from document_type.',
  })
  @IsOptional()
  @IsEnum(KycDocumentPurposeDto)
  document_purpose?: KycDocumentPurposeDto;
}
