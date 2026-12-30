import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const NEARBY_AMENITY_TYPES = [
  'school',
  'hospital',
  'pharmacy',
  'bank',
  'police',
  'transit_station',
  'bus_station',
  'train_station',
  'supermarket',
  'shopping_mall',
  'restaurant',
  'lodging',
] as const;

export class NearbyAmenityDto {
  @ApiProperty({ example: 6.4474, description: 'Latitude of the search centre.' })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @ApiProperty({ example: 3.4736, description: 'Longitude of the search centre.' })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;

  @ApiPropertyOptional({
    example: 5000,
    default: 5000,
    description: 'Search radius in metres. Google allows up to 50,000 metres.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(50000)
  radius_m = 5000;

  @ApiPropertyOptional({
    example: 'school',
    enum: NEARBY_AMENITY_TYPES,
    description: 'Optional Google Place type filter.',
  })
  @IsOptional()
  @IsIn(NEARBY_AMENITY_TYPES)
  type?: (typeof NEARBY_AMENITY_TYPES)[number];

  @ApiPropertyOptional({
    example: 'international school',
    description: 'Optional free-text keyword for the nearby-place search.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  keyword?: string;
}
