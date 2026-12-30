import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class ListMyListingsDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;

  @ApiPropertyOptional({ enum: ['draft', 'pending', 'approved', 'rejected'], description: 'Omit to see every status' })
  @IsOptional()
  @IsIn(['draft', 'pending', 'approved', 'rejected'])
  status?: 'draft' | 'pending' | 'approved' | 'rejected';
}

export class ListingFeeQueryDto {
  @ApiProperty({ enum: ['buy', 'lease', 'rent', 'shortlet', 'invest'], description: 'The Sell / Lease / Rent card the user picked' })
  @IsIn(['buy', 'lease', 'rent', 'shortlet', 'invest'])
  property_category!: string;

  @ApiPropertyOptional({ example: 450000000, description: 'Listing price, used to estimate percentage fees' })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ example: 'NGN' })
  @IsOptional()
  currency?: string;
}