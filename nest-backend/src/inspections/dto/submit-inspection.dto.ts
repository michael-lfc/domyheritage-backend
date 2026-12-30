import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

/** Body for POST /inspections/:id/submit (assigned inspector) */
export class SubmitInspectionDto {
  @ApiProperty({
    example:
      'Two-storey duplex in good structural condition. Minor damp on the kitchen north wall. Roof and plumbing are in order.',
    minLength: 20,
    maxLength: 5000,
    description: 'The written inspection report.',
  })
  @IsString()
  @MinLength(20)
  @MaxLength(5000)
  summary!: string;

  @ApiProperty({
    example: 4,
    minimum: 1,
    maximum: 5,
    description: 'Overall condition: 1 = poor, 5 = excellent.',
  })
  @IsInt()
  @Min(1)
  @Max(5)
  condition_rating!: number;
}