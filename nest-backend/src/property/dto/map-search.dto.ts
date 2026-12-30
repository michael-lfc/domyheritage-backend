import {
  IsOptional,
  IsString,
  IsNumber,
  IsEnum,
  IsBoolean,
  IsISO31661Alpha2,
  Min,
  Max,
  MinLength,
} from 'class-validator';
import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { FetchPropertyDto } from './fetch-property.dto';

/**
 * How map results should be ordered.
 * `distance` is the default and only makes sense here.
 */
export enum MapSortDto {
  distance = 'distance',
  price_asc = 'price_asc',
  price_desc = 'price_desc',
  newest = 'newest',
  oldest = 'oldest',
}

/**
 * "Properties near a place."
 *
 * The caller supplies the centre point in ONE of three ways,
 * in descending order of precision:
 *
 *   1. place_id      — from the autocomplete dropdown (best)
 *   2. lat + lng     — from a map pin or the device's GPS
 *   3. location      — a free-text place name we geocode
 */
export class NearbyPropertyDto extends FetchPropertyDto {
  @ApiPropertyOptional({
    example: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E',
    description:
      'Google place_id from the autocomplete endpoint. Most precise option.',
  })
  @IsOptional()
  @IsString()
  place_id?: string;

  @ApiPropertyOptional({
    example: 'Lekki Phase 1, Lagos',
    description:
      'Free-text location name. Used only when place_id and lat/lng are absent.',
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({
    example: 6.4474,
    description: 'Latitude of the search centre. Must be sent with lng.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ApiPropertyOptional({
    example: 3.4736,
    description: 'Longitude of the search centre. Must be sent with lat.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @ApiPropertyOptional({
    example: 5,
    default: 5,
    description: 'Search radius in kilometres (0.1 – 200).',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(200)
  radius_km?: number = 5;

  @ApiPropertyOptional({
    enum: MapSortDto,
    default: MapSortDto.distance,
  })
  @IsOptional()
  @IsEnum(MapSortDto)
  map_sort?: MapSortDto = MapSortDto.distance;

  @ApiPropertyOptional({
    example: false,
    default: false,
    description: 'When true, location resolution is worldwide instead of using the default or country_code.',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  worldwide?: boolean = false;
}

/**
 * "Properties inside the rectangle the user is currently
 * looking at" — used when someone drags or zooms the map.
 *
 * The four values are the corners of the visible viewport,
 * which every Google Maps SDK exposes as `map.getBounds()`.
 */
export class MapBoundsDto extends FetchPropertyDto {
  @ApiPropertyOptional({
    example: false,
    default: false,
    description: 'When true, do not apply the default or selected country filter.',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  worldwide?: boolean = false;

  @ApiProperty({
    example: 6.4801,
    description: 'North-east corner latitude of the visible map area.',
  })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  ne_lat!: number;

  @ApiProperty({
    example: 3.5204,
    description: 'North-east corner longitude of the visible map area.',
  })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  ne_lng!: number;

  @ApiProperty({
    example: 6.4142,
    description: 'South-west corner latitude of the visible map area.',
  })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  sw_lat!: number;

  @ApiProperty({
    example: 3.4021,
    description: 'South-west corner longitude of the visible map area.',
  })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  sw_lng!: number;
}

/**
 * Input for the location search-box suggestions.
 */
export class LocationAutocompleteDto {
  @ApiProperty({
    example: 'Lekki',
    description: 'What the user has typed so far (minimum 2 characters).',
  })
  @IsString()
  @MinLength(2)
  input!: string;

  @ApiPropertyOptional({
    example: 'NG',
    description: 'Optional ISO country code. Defaults to Nigeria when worldwide is false.',
  })
  @IsOptional()
  @IsString()
  @IsISO31661Alpha2()
  country_code?: string;

  @ApiPropertyOptional({
    example: false,
    default: false,
    description: 'Search globally instead of applying a country restriction.',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  worldwide?: boolean = false;
}
