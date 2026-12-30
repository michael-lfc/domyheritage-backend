import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  INSPECTION_STATUSES,
  InspectionStatus,
} from '../inspection.constants';

/** Query string for GET /inspections */
export class ListInspectionsQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100, example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @ApiPropertyOptional({ enum: INSPECTION_STATUSES, example: 'submitted' })
  @IsOptional()
  @IsIn(INSPECTION_STATUSES)
  status?: InspectionStatus;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only inspections of this property.',
  })
  @IsOptional()
  @IsUUID()
  property_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only inspections assigned to this inspector.',
  })
  @IsOptional()
  @IsUUID()
  inspector_id?: string;

  @ApiPropertyOptional({
    example: '2026-11-01T00:00:00Z',
    description: 'Only inspections scheduled on or after this time.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  scheduled_from?: string;

  @ApiPropertyOptional({
    example: '2026-11-30T23:59:59Z',
    description: 'Only inspections scheduled on or before this time.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  scheduled_to?: string;

  @ApiPropertyOptional({
    enum: ['created_at', 'scheduled_for'],
    default: 'created_at',
  })
  @IsOptional()
  @IsIn(['created_at', 'scheduled_for'])
  sort_by: 'created_at' | 'scheduled_for' = 'created_at';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  order: 'asc' | 'desc' = 'desc';
}