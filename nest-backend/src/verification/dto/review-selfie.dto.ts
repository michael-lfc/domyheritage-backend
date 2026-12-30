import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewSelfieDto {
  @ApiPropertyOptional({
    example: 'The selfie does not match the identity document. Please try again in good lighting.',
    description: 'Shown to the user when the manual selfie review is rejected.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}