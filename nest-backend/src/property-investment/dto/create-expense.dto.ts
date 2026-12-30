import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export enum ExpenseCategoryDto {
  maintenance = 'maintenance',
  property_tax = 'property_tax',
  insurance = 'insurance',
  agency_fee = 'agency_fee',
  utilities = 'utilities',
  service_charge = 'service_charge',
  legal = 'legal',
  other = 'other',
}

export class CreateExpenseDto {
  @ApiProperty({ enum: ExpenseCategoryDto })
  @IsEnum(ExpenseCategoryDto)
  category!: ExpenseCategoryDto;

  @ApiProperty({ example: '125000.00' })
  @Matches(/^\d+(\.\d{1,2})?$/)
  amount!: string;

  @ApiPropertyOptional({ example: 'NGN', default: 'NGN' })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency = 'NGN';

  @ApiProperty({ example: '2026-09-12' })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  incurred_on!: string;

  @ApiPropertyOptional({ example: 'Generator servicing' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}