import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class ListWalletTransactionsDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ enum: ['in', 'out'], description: 'Matches the All / In / Out tabs on the wallet screen' })
  @IsOptional()
  @IsIn(['in', 'out'])
  direction?: 'in' | 'out';

  @ApiPropertyOptional({ enum: ['deposit', 'withdrawal', 'exchange_in', 'exchange_out', 'payment', 'payment_refund'] })
  @IsOptional()
  @IsIn(['deposit', 'withdrawal', 'exchange_in', 'exchange_out', 'payment', 'payment_refund'])
  type?: 'deposit' | 'withdrawal' | 'exchange_in' | 'exchange_out' | 'payment' | 'payment_refund';

  @ApiPropertyOptional({ enum: ['pending', 'completed', 'failed', 'reversed'] })
  @IsOptional()
  @IsIn(['pending', 'completed', 'failed', 'reversed'])
  status?: 'pending' | 'completed' | 'failed' | 'reversed';

  @ApiPropertyOptional({ example: 'NGN' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;
}