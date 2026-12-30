import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  INSPECTION_MEDIA_TYPES,
  InspectionMediaType,
} from '../inspection.constants';

/** Body for POST /inspections/:id/media */
export class RegisterMediaDto {
  @ApiProperty({
    example: 'domyheritage/inspections/b1f0a2c4-0000-4000-8000-000000000001/5d1e6c0a-3b2f-4f1e-9a77-0c2d4e6f8a10',
    maxLength: 300,
    description:
      'The `public_id` that Cloudinary returned after the upload. It must be inside this inspection\'s folder (the same value the signature endpoint gave you).',
  })
  @IsString()
  @MaxLength(300)
  @Matches(/^[A-Za-z0-9_\-\/]+$/, {
    message: 'public_id may only contain letters, numbers, _, - and /',
  })
  public_id!: string;

  @ApiProperty({
    enum: INSPECTION_MEDIA_TYPES,
    example: 'photo',
    description: 'Must match the media_type you asked the signature for.',
  })
  @IsIn(INSPECTION_MEDIA_TYPES)
  media_type!: InspectionMediaType;

  @ApiProperty({
    example: 6.4475,
    minimum: -90,
    maximum: 90,
    description: 'Latitude where the media was captured.',
  })
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @ApiProperty({
    example: 3.4737,
    minimum: -180,
    maximum: 180,
    description: 'Longitude where the media was captured.',
  })
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @ApiPropertyOptional({
    example: 42.5,
    minimum: -500,
    maximum: 20000,
    description: 'Altitude in metres. Useful for drone media.',
  })
  @IsOptional()
  @IsNumber()
  @Min(-500)
  @Max(20000)
  altitude_m?: number;

  @ApiProperty({
    example: '2026-11-02T09:14:30Z',
    description:
      'When the media was captured (ISO 8601). This comes from the device, so it is recorded as a claim. It cannot be in the future or older than 30 days.',
  })
  @IsISO8601({ strict: true })
  captured_at!: string;

  @ApiPropertyOptional({
    example: 'Kitchen, north wall: water stain near the window',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  caption?: string;
}