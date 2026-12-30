import { IsString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateEscrowDto {
  @ApiPropertyOptional({ example: 'Buyer confirmed property receipt' })
  @IsOptional()
  @IsString()
  reason?: string;
}