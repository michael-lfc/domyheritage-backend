import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsISO8601,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { TravelMode } from './travel-mode.enum';

/**
 * Query string for GET /property/:id/map/route
 *
 * The property is the START of the trip (taken from the URL id);
 * these query parameters describe the END of the trip.
 */
export class RouteQueryDto {
  @ApiProperty({
    example: 6.4281,
    minimum: -90,
    maximum: 90,
    description: 'Latitude of the destination (for example the user\'s workplace).',
  })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  destination_lat!: number;

  @ApiProperty({
    example: 3.4219,
    minimum: -180,
    maximum: 180,
    description: 'Longitude of the destination.',
  })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  destination_lng!: number;

  @ApiPropertyOptional({
    enum: TravelMode,
    default: TravelMode.DRIVE,
    example: TravelMode.DRIVE,
    description: 'Travel mode. Defaults to DRIVE.',
  })
  @IsOptional()
  @IsEnum(TravelMode)
  mode: TravelMode = TravelMode.DRIVE;
}

/**
 * Query string for GET /property/:id/map/commute
 *
 * Same as the route query, plus an optional departure time so the
 * UI can answer "how long is the commute at 7:30 on Monday morning?".
 */
export class CommuteQueryDto extends RouteQueryDto {
  @ApiPropertyOptional({
    example: '2026-10-26T07:30:00Z',
    description:
      'When the trip starts, as an ISO 8601 date-time. Must not be in the past and at most 90 days ahead. Leave it out to get the commute for right now. Only DRIVE uses live/predicted traffic; TRANSIT uses it for timetables.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  departure_time?: string;
}