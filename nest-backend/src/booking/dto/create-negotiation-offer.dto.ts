import { IsNumber, IsOptional, IsString, Length, Max, Min, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateNegotiationOfferDto {
  @ApiProperty({ example: 4500000, description: 'Offer amount in the property currency.' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1000000000000)
  amount!: number;

  @ApiPropertyOptional({ example: 'NGN', description: 'Must match the property currency.' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @ApiPropertyOptional({ example: 'I can pay immediately if we agree on this amount.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  message?: string;
}