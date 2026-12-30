import { IsEnum, IsOptional, IsString, IsUUID, IsUrl, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VaultDocumentType } from './document-type.enum';

/** @deprecated Use UploadPrivateVaultDocumentDto and multipart uploads instead. */
export class UploadVaultDocumentDto {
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

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/document.jpg',
    description: 'HTTPS Cloudinary URL returned by the general upload route',
  })
  @IsString()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  document_url!: string;
}