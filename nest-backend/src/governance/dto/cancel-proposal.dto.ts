import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelProposalDto {
  @ApiPropertyOptional({ example: 'Superseded by proposal PROP-2027-B1C2' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}