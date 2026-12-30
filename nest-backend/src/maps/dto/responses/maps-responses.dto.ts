import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TravelMode } from '../travel-mode.enum';

// ─────────────────────────────────────────────────────────
// SHARED PIECES
// ─────────────────────────────────────────────────────────

export class MapPointDto {
  @ApiProperty({ example: 6.4281 })
  latitude!: number;

  @ApiProperty({ example: 3.4219 })
  longitude!: number;
}

export class MapPropertyPointDto extends MapPointDto {
  @ApiProperty({
    example: '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({ example: 'Cozy 3-Bedroom Bungalow' })
  title!: string;
}

/**
 * The measurements shared by route, commute and matrix answers.
 * All "_text" fields are ready to show in the UI as they are.
 */
export class TripMetricsDto {
  @ApiProperty({ example: 12430, description: 'Road distance in metres.' })
  distance_meters!: number;

  @ApiProperty({ example: 12.43, description: 'Road distance in kilometres (2 decimals).' })
  distance_km!: number;

  @ApiProperty({ example: '12.4 km', description: 'Display text for the distance.' })
  distance_text!: string;

  @ApiProperty({
    example: 2280,
    description:
      'Travel time in seconds. For DRIVE with traffic this includes traffic; otherwise it equals static_duration_seconds.',
  })
  duration_seconds!: number;

  @ApiProperty({ example: 38, description: 'Travel time rounded to whole minutes.' })
  duration_minutes!: number;

  @ApiProperty({ example: '38 min', description: 'Display text for the travel time, e.g. "38 min" or "1 hr 5 min".' })
  duration_text!: string;

  @ApiProperty({
    example: 1620,
    description: 'Travel time in seconds with no traffic at all (free-flow).',
  })
  static_duration_seconds!: number;

  @ApiPropertyOptional({
    type: Number,
    example: 660,
    nullable: true,
    description:
      'Extra seconds caused by traffic (duration_seconds minus static_duration_seconds). null when the answer is not traffic-aware.',
  })
  traffic_delay_seconds!: number | null;
}

// ─────────────────────────────────────────────────────────
// GET /property/:id/map/route
// ─────────────────────────────────────────────────────────

export class RouteResponseDto extends TripMetricsDto {
  @ApiProperty({ type: MapPropertyPointDto, description: 'Start of the trip (the property).' })
  property!: MapPropertyPointDto;

  @ApiProperty({ type: MapPointDto, description: 'End of the trip, as you sent it.' })
  destination!: MapPointDto;

  @ApiProperty({ enum: TravelMode, example: TravelMode.DRIVE })
  travel_mode!: TravelMode;

  @ApiProperty({
    example: false,
    description: 'Always false for this endpoint. Use /map/commute for traffic-aware times.',
  })
  traffic_aware!: boolean;

  @ApiProperty({
    example: 'a~l~Fjk~uOwHJy@P',
    description:
      'The route line as a Google encoded polyline (precision 5). Decode it on the client to draw it: google.maps.geometry.encoding.decodePath(polyline), or the @mapbox/polyline package.',
  })
  polyline!: string;
}

// ─────────────────────────────────────────────────────────
// GET /property/:id/map/commute
// ─────────────────────────────────────────────────────────

export class CommuteResponseDto extends TripMetricsDto {
  @ApiProperty({ type: MapPropertyPointDto, description: 'Start of the trip (the property).' })
  property!: MapPropertyPointDto;

  @ApiProperty({ type: MapPointDto, description: 'End of the trip, as you sent it.' })
  destination!: MapPointDto;

  @ApiProperty({ enum: TravelMode, example: TravelMode.DRIVE })
  travel_mode!: TravelMode;

  @ApiProperty({
    example: true,
    description:
      'true when duration_seconds includes traffic (DRIVE only). false for WALK, BICYCLE and TRANSIT.',
  })
  traffic_aware!: boolean;

  @ApiProperty({
    type: String,
    example: '2026-10-26T07:30:00.000Z',
    nullable: true,
    description:
      'The departure time used, as an ISO 8601 string. null means "right now".',
  })
  departure_time!: string | null;
}

// ─────────────────────────────────────────────────────────
// POST /property/map/distance-matrix
// ─────────────────────────────────────────────────────────

export class DistanceMatrixResultDto {
  @ApiProperty({
    example: '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11',
    format: 'uuid',
  })
  property_id!: string;

  @ApiProperty({
    example: 0,
    description: 'Position of the destination in the request\'s destinations array (0-based).',
  })
  destination_index!: number;

  @ApiPropertyOptional({
    example: 'Office - Victoria Island',
    description: 'The label you sent for this destination, if any.',
  })
  destination_label?: string;

  @ApiProperty({
    example: true,
    description:
      'false when Google could not find a route for this pair. The metric fields are then null.',
  })
  route_found!: boolean;

  @ApiProperty({ type: Number, example: 12430, nullable: true })
  distance_meters!: number | null;

  @ApiProperty({ type: Number, example: 12.43, nullable: true })
  distance_km!: number | null;

  @ApiProperty({ type: String, example: '12.4 km', nullable: true })
  distance_text!: string | null;

  @ApiProperty({ type: Number, example: 2280, nullable: true })
  duration_seconds!: number | null;

  @ApiProperty({ type: Number, example: 38, nullable: true })
  duration_minutes!: number | null;

  @ApiProperty({ type: String, example: '38 min', nullable: true })
  duration_text!: string | null;

  @ApiProperty({ type: Number, example: 1620, nullable: true })
  static_duration_seconds!: number | null;
}

export enum MatrixSkipReason {
  NOT_FOUND = 'NOT_FOUND',
  NO_COORDINATES = 'NO_COORDINATES',
}

export class DistanceMatrixSkippedDto {
  @ApiProperty({
    example: '9a1e7b36-5c44-41f0-8f2d-0c7d6b5a4e22',
    format: 'uuid',
  })
  property_id!: string;

  @ApiProperty({
    enum: MatrixSkipReason,
    example: MatrixSkipReason.NO_COORDINATES,
    description:
      'NOT_FOUND: no approved property has this id. NO_COORDINATES: the property exists but has no map position yet.',
  })
  reason!: MatrixSkipReason;
}

export class DistanceMatrixResponseDto {
  @ApiProperty({ enum: TravelMode, example: TravelMode.DRIVE })
  travel_mode!: TravelMode;

  @ApiProperty({
    example: false,
    description: 'true when the durations include traffic.',
  })
  traffic_aware!: boolean;

  @ApiProperty({
    type: String,
    example: null,
    nullable: true,
    description: 'The departure time used (ISO 8601), or null for "right now".',
  })
  departure_time!: string | null;

  @ApiProperty({
    type: [DistanceMatrixResultDto],
    description:
      'One entry per (property, destination) pair, ordered by property then destination. Empty when no property could be measured.',
  })
  results!: DistanceMatrixResultDto[];

  @ApiProperty({
    type: [DistanceMatrixSkippedDto],
    description:
      'Properties that were left out of the calculation, and why. Always check this: a request still succeeds (200) when some properties are skipped.',
  })
  skipped_properties!: DistanceMatrixSkippedDto[];
}

// ─────────────────────────────────────────────────────────
// ERRORS (documentation only)
// ─────────────────────────────────────────────────────────

/**
 * Every error from this API has this shape. `message` is a string,
 * or an array of strings for validation errors (400).
 */
export class MapsErrorResponseDto {
  @ApiProperty({ example: false })
  success!: false;

  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({
    oneOf: [
      { type: 'string', example: 'No route found between the property and the destination for this travel mode' },
      {
        type: 'array',
        items: { type: 'string' },
        example: ['destination_lat must not be greater than 90'],
      },
    ],
  })
  message!: string | string[];

  @ApiProperty({ example: '2026-10-24T09:15:30.123Z' })
  timestamp!: string;

  @ApiProperty({ example: '/api/v1/property/3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11/map/route?destination_lat=6.4281' })
  path!: string;
}