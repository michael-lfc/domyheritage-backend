import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class CreateIncomeDto {
  @ApiProperty({ example: '250000.00' })
  @Matches(/^\d+(\.\d{1,2})?$/)
  amount!: string;

  @ApiPropertyOptional({ example: 'NGN', default: 'NGN' })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency = 'NGN';

  @ApiProperty({ example: '2026-10-01', description: 'Date the payment was received.' })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  received_on!: string;

  @ApiProperty({ example: '2026-10-01' })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  period_start!: string;

  @ApiProperty({ example: '2026-10-31' })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  period_end!: string;

  @ApiPropertyOptional({ example: 'Tenant not registered on DomyHeritage' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  tenant_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}