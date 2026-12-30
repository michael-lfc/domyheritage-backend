import { IsOptional, IsString, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../common/dto/pagination.dto';

export enum TransactionStatusQuery {
  pending = 'pending',
  in_escrow = 'in_escrow',
  completed = 'completed',
  disputed = 'disputed',
  failed = 'failed',
  refunded = 'refunded',
}

export class TransactionQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: TransactionStatusQuery })
  @IsOptional()
  @IsEnum(TransactionStatusQuery)
  status?: TransactionStatusQuery;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsString()
  to?: string;
}