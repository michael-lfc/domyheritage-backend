import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export enum ValuationSourceDto {
  owner_estimate = 'owner_estimate',
  professional_valuation = 'professional_valuation',
  sale_price = 'sale_price',
}

export class CreateValuationDto {
  @ApiProperty({ example: '50000000.00', description: 'Positive monetary amount, at most two decimal places.' })
  @Matches(/^\d+(\.\d{1,2})?$/)
  value!: string;

  @ApiPropertyOptional({ example: 'NGN', default: 'NGN' })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency = 'NGN';

  @ApiProperty({ example: '2026-10-25' })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  valued_on!: string;

  @ApiProperty({ enum: ValuationSourceDto })
  @IsEnum(ValuationSourceDto)
  source!: ValuationSourceDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}