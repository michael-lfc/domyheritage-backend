import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { TravelMode } from './travel-mode.enum';

export const MATRIX_MAX_PROPERTIES = 10;
export const MATRIX_MAX_DESTINATIONS = 25;

export class MatrixDestinationDto {
  @ApiProperty({
    example: 6.4281,
    minimum: -90,
    maximum: 90,
    description: 'Latitude of the destination.',
  })
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @ApiProperty({
    example: 3.4219,
    minimum: -180,
    maximum: 180,
    description: 'Longitude of the destination.',
  })
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @ApiPropertyOptional({
    example: 'Office - Victoria Island',
    maxLength: 100,
    description:
      'Your own name for this destination. It is echoed back as destination_label so the UI can match results to places without counting array positions.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;
}

/**
 * Body for POST /property/map/distance-matrix
 *
 * "How far is each of these properties from each of these places?"
 * The answer has one row per (property, destination) pair.
 */
export class DistanceMatrixDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    minItems: 1,
    maxItems: MATRIX_MAX_PROPERTIES,
    example: [
      '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11',
      '9a1e7b36-5c44-41f0-8f2d-0c7d6b5a4e22',
    ],
    description: `Ids of the properties to measure from (1 to ${MATRIX_MAX_PROPERTIES}, no duplicates). Only approved properties with map coordinates can be measured; the rest are listed in skipped_properties.`,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MATRIX_MAX_PROPERTIES)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  property_ids!: string[];

  @ApiProperty({
    type: [MatrixDestinationDto],
    minItems: 1,
    maxItems: MATRIX_MAX_DESTINATIONS,
    description: `Places to measure to (1 to ${MATRIX_MAX_DESTINATIONS}).`,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MATRIX_MAX_DESTINATIONS)
  @ValidateNested({ each: true })
  @Type(() => MatrixDestinationDto)
  destinations!: MatrixDestinationDto[];

  @ApiPropertyOptional({
    enum: TravelMode,
    default: TravelMode.DRIVE,
    example: TravelMode.DRIVE,
    description: 'Travel mode used for every pair. Defaults to DRIVE.',
  })
  @IsOptional()
  @IsEnum(TravelMode)
  mode: TravelMode = TravelMode.DRIVE;

  @ApiPropertyOptional({
    default: false,
    example: false,
    description:
      'DRIVE only. true = durations include traffic (slower, costs more, cached for 5 minutes). false = free-flow durations (cached for 6 hours). Ignored for other modes.',
  })
  @IsOptional()
  @IsBoolean()
  include_traffic: boolean = false;

  @ApiPropertyOptional({
    example: '2026-10-26T07:30:00Z',
    description:
      'ISO 8601 start time for traffic-aware results. Must not be in the past, at most 90 days ahead. Only used when include_traffic is true (or mode is TRANSIT).',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  departure_time?: string;
}