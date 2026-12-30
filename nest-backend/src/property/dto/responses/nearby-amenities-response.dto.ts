import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class NearbyAmenityResponseDto {
  @ApiProperty({ example: 'ChIJ_example_place_id' })
  place_id!: string;

  @ApiProperty({ example: 'Example School' })
  name!: string;

  @ApiProperty({ example: 'Lekki, Lagos, Nigeria' })
  formatted_address!: string;

  @ApiProperty({ example: 6.45 })
  latitude!: number;

  @ApiProperty({ example: 3.47 })
  longitude!: number;

  @ApiProperty({ example: ['school', 'point_of_interest'] })
  types!: string[];

  @ApiPropertyOptional({ example: 4.5 })
  rating?: number;

  @ApiPropertyOptional({ example: 120 })
  user_ratings_total?: number;

  @ApiPropertyOptional({ example: true })
  open_now?: boolean;

  @ApiPropertyOptional({ example: 'OPERATIONAL' })
  business_status?: string;
}

export class NearbyAmenitiesCenterResponseDto {
  @ApiProperty({ example: 6.4474 })
  latitude!: number;

  @ApiProperty({ example: 3.4736 })
  longitude!: number;
}

export class NearbyAmenitiesResponseDto {
  @ApiProperty({ type: NearbyAmenitiesCenterResponseDto })
  center!: NearbyAmenitiesCenterResponseDto;

  @ApiProperty({ example: 5000 })
  radius_m!: number;

  @ApiProperty({ type: [NearbyAmenityResponseDto] })
  amenities!: NearbyAmenityResponseDto[];
}
