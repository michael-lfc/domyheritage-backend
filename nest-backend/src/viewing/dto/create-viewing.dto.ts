import { IsString, IsDateString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateViewingDto {
  @ApiProperty({ example: 'uuid-property-id' })
  @IsString()
  property_id!: string;

  @ApiProperty({ example: '2026-07-20T10:00:00Z' })
  @IsDateString()
  scheduled_date!: string;

  @ApiPropertyOptional({ example: 'Please call before arriving' })
  @IsOptional()
  @IsString()
  notes?: string;
}