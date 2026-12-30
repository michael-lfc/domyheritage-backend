import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  INSPECTION_MEDIA_TYPES,
  InspectionMediaType,
} from '../inspection.constants';

/** Body for POST /inspections/:id/media/upload-signature */
export class UploadSignatureDto {
  @ApiProperty({
    enum: INSPECTION_MEDIA_TYPES,
    example: 'photo',
    description:
      'What you are about to upload. It decides the allowed file formats and the maximum size.',
  })
  @IsIn(INSPECTION_MEDIA_TYPES)
  media_type!: InspectionMediaType;
}