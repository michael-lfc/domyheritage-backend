import {
  IsString,
  IsUUID,
  IsDateString,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateBookingDto {
  @ApiProperty({ example: 'uuid-property-id' })
  @IsUUID() // a non-UUID would otherwise crash the database query with a 500
  property_id!: string;

  @ApiProperty({ example: '2026-08-01' })
  @IsDateString()
  check_in!: string;

  @ApiProperty({ example: '2026-08-05' })
  @IsDateString()
  check_out!: string;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  guests?: number;

  @ApiPropertyOptional({ example: 'Late check-in requested' })
  @IsOptional()
  @IsString()
  notes?: string;
}