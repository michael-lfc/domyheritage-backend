import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';

export class WithdrawDto {
  @ApiProperty({ example: 25000, description: 'Amount to send to your saved bank account' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  amount!: number;

  @ApiPropertyOptional({ example: 'NGN', description: 'Only NGN withdrawals are supported' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;
}