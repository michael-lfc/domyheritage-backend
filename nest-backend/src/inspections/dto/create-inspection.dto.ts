import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/** Body for POST /inspections */
export class CreateInspectionDto {
  @ApiProperty({
    format: 'uuid',
    example: '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11',
    description:
      'Property to inspect. You must own it (or be its landlord), or be an admin. A property can have only one open inspection at a time.',
  })
  @IsUUID()
  property_id!: string;

  @ApiPropertyOptional({
    example: '2026-11-02T09:00:00Z',
    description:
      'Preferred inspection time (ISO 8601). Must not be in the past. An admin can change it when assigning an inspector.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  scheduled_for?: string;

  @ApiPropertyOptional({
    example: 'Gate code is 4521. Please call the caretaker on arrival.',
    maxLength: 1000,
    description: 'Anything the inspector should know before visiting.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}