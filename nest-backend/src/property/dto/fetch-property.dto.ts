import { IsOptional, IsString, IsNumber, IsEnum, IsBoolean, IsUUID, IsISO31661Alpha2, IsISO4217CurrencyCode } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { PaginationDto } from '../../common/dto/pagination.dto';

export enum PropertySortDto {
  price_asc = 'price_asc',
  price_desc = 'price_desc',
  newest = 'newest',
  oldest = 'oldest',
}

export class FetchPropertyDto extends PaginationDto {
  @ApiPropertyOptional({ example: 'Lagos' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'Lagos' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ example: 'NG', description: 'ISO 3166-1 alpha-2 country code.' })
  @IsOptional()
  @IsISO31661Alpha2()
  country_code?: string;

  @ApiPropertyOptional({
    example: 'USD',
    description:
      'ISO 4217 currency code. Only listings priced in this currency are returned, so min_price/max_price are never compared across currencies.',
  })
  @IsOptional()
  @IsISO4217CurrencyCode()
  currency?: string;

  @ApiPropertyOptional({
    example: false,
    default: false,
    description:
      'When true, no country restriction is applied (the default is Nigeria when country_code is omitted).',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  worldwide?: boolean;

  @ApiPropertyOptional({ example: 'buy' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: 'Duplex' })
  @IsOptional()
  @IsString()
  property_type?: string;

  @ApiPropertyOptional({ example: 50000000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  min_price?: number;

  @ApiPropertyOptional({ example: 200000000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  max_price?: number;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  bedrooms?: number;

  @ApiPropertyOptional({ example: 3, description: 'Minimum number of bedrooms' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  min_bedrooms?: number;

  @ApiPropertyOptional({ example: 5, description: 'Maximum number of bedrooms' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  max_bedrooms?: number;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  bathrooms?: number;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @IsString()
  is_verified?: string;

  @ApiPropertyOptional({ example: 'available' })
  @IsOptional()
  @IsString()
  availability_status?: string;

  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Filter to properties listed by this user. Must be a valid UUID.',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ enum: PropertySortDto })
  @IsOptional()
  @IsEnum(PropertySortDto)
  sort?: PropertySortDto;
}