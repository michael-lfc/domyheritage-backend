import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, IsUrl, Length, Min } from 'class-validator';

export class InitializeDepositDto {
  @ApiProperty({ example: 50000, description: 'Amount to add, in major units (e.g. naira)' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  amount!: number;

  @ApiPropertyOptional({ example: 'NGN', description: 'Wallet currency. Defaults to NGN.' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @ApiPropertyOptional({ example: 'https://www.domyheritage.com/wallet' })
  @IsOptional()
  @IsUrl({ require_tld: false })
  callback_url?: string;
}