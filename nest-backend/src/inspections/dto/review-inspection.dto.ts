import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const REVIEW_DECISIONS = ['approve', 'request_revision'] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

/** Body for POST /inspections/:id/review (admin only) */
export class ReviewInspectionDto {
  @ApiProperty({
    enum: REVIEW_DECISIONS,
    example: 'approve',
    description:
      '`approve` closes the inspection. `request_revision` sends it back to the inspector (a note is then required).',
  })
  @IsIn(REVIEW_DECISIONS)
  decision!: ReviewDecision;

  @ApiPropertyOptional({
    example: 'Please add photos of the roof and the back fence.',
    maxLength: 1000,
    description: 'Required when decision is `request_revision`.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}