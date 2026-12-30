import { ApiProperty } from '@nestjs/swagger';
import { PropertyListItemDto } from './property-list-response.dto';

/**
 * A property list item plus its distance from the search
 * centre and its coordinates for placing the map marker.
 */
export class PropertyMapItemDto extends PropertyListItemDto {
  @ApiProperty({ example: 6.4474 })
  latitude!: number;

  @ApiProperty({ example: 3.4736 })
  longitude!: number;

  @ApiProperty({
    example: '15 Admiralty Way, Lekki Phase 1, Lagos, Nigeria',
    nullable: true,
  })
  formatted_address!: string | null;

  @ApiProperty({
    example: 1.8,
    description: 'Straight-line distance from the search centre, in km.',
  })
  distance_km!: number;
}

/**
 * Describes where the search was actually centred, so the
 * frontend knows where to drop the map camera.
 */
export class MapSearchCenterDto {
  @ApiProperty({ example: 6.4474 })
  latitude!: number;

  @ApiProperty({ example: 3.4736 })
  longitude!: number;

  @ApiProperty({ example: 'Lekki Phase 1, Lagos, Nigeria' })
  formatted_address!: string;

  @ApiProperty({ example: 5 })
  radius_km!: number;
}

export class PropertyMapMetaDto {
  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 5 })
  total_pages!: number;
}

export class PropertyMapDataDto {
  @ApiProperty({ type: [PropertyMapItemDto] })
  data!: PropertyMapItemDto[];

  @ApiProperty({
    type: MapSearchCenterDto,
    nullable: true,
    description:
      'Null for bounds-based searches, which have no single centre point.',
  })
  center!: MapSearchCenterDto | null;

  @ApiProperty({ type: PropertyMapMetaDto })
  meta!: PropertyMapMetaDto;
}

export class PropertyMapResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: PropertyMapDataDto })
  data!: PropertyMapDataDto;
}

// ─────────────────────────────────────────────────────────
// AUTOCOMPLETE
// ─────────────────────────────────────────────────────────

export class LocationSuggestionDto {
  @ApiProperty({ example: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E' })
  place_id!: string;

  @ApiProperty({ example: 'Lekki Phase 1, Lagos, Nigeria' })
  description!: string;

  @ApiProperty({ example: 'Lekki Phase 1' })
  main_text!: string;

  @ApiProperty({ example: 'Lagos, Nigeria' })
  secondary_text!: string;

  @ApiProperty({
    example: 51.5072,
    nullable: true,
    description: 'Latitude resolved from the Google place_id; null if unavailable.',
  })
  latitude!: number | null;

  @ApiProperty({
    example: -0.1276,
    nullable: true,
    description: 'Longitude resolved from the Google place_id; null if unavailable.',
  })
  longitude!: number | null;
}

export class LocationAutocompleteDataDto {
  @ApiProperty({ type: [LocationSuggestionDto] })
  suggestions!: LocationSuggestionDto[];
}

export class LocationAutocompleteResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ type: LocationAutocompleteDataDto })
  data!: LocationAutocompleteDataDto;
}