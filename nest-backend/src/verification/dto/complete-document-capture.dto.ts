import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentTypeDto } from './upload-document.dto';

export class CompleteDocumentCaptureDto {
  @ApiProperty({ description: 'DomyHeritage session_id returned by POST /verification/document/capture/session. Start the VOVE ID SDK with the returned session_token and public_key.' })
  @IsString()
  @Length(8, 200)
  session_id!: string;

  @ApiPropertyOptional({ description: 'Deprecated and ignored. The result is read from VOVE ID using the server-issued session_id.' })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  capture_id?: string;

  @ApiProperty({ enum: DocumentTypeDto, description: 'Primary identity document type that was captured' })
  @IsEnum(DocumentTypeDto)
  document_type!: DocumentTypeDto;

  @ApiPropertyOptional({ description: 'ISO 3166 alpha-2 issuing country' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  issuing_country?: string;
}