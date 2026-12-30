import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VaultDocumentType } from './document-type.enum';

export class UploadPrivateVaultDocumentDto {
  @ApiPropertyOptional({
    example: '3f2b7c1e-8a4d-4b6e-9c1a-2d5e6f7a8b9c',
    description: 'Property this document belongs to (optional)',
  })
  @IsOptional()
  @IsUUID()
  property_id?: string;

  @ApiProperty({ example: 'Land Title Document' })
  @IsString()
  @MaxLength(150)
  document_name!: string;

  @ApiProperty({ enum: VaultDocumentType, example: 'title_deed' })
  @IsEnum(VaultDocumentType)
  document_type!: VaultDocumentType;
}