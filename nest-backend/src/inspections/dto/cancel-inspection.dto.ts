import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/** Body for POST /inspections/:id/cancel */
export class CancelInspectionDto {
  @ApiProperty({
    example: 'Property was sold before the inspection date.',
    minLength: 3,
    maxLength: 500,
    description: 'Why the inspection is being cancelled. Saved in the history.',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}