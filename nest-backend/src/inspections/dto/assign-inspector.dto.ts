import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsUUID } from 'class-validator';

/** Body for PATCH /inspections/:id/assign (admin only) */
export class AssignInspectorDto {
  @ApiProperty({
    format: 'uuid',
    example: '7c2b8f0e-91a4-4d6e-b3a5-1f0e9d8c7b66',
    description:
      'User id of the inspector. The user must be active and have the role `agent` or `admin`.',
  })
  @IsUUID()
  inspector_id!: string;

  @ApiPropertyOptional({
    example: '2026-11-02T09:00:00Z',
    description:
      'Set or change the inspection time (ISO 8601, not in the past). Leave out to keep the current time.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  scheduled_for?: string;
}