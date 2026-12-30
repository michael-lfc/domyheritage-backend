import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class RejectDocumentDto {
  @ApiPropertyOptional({
    example: 'The photo is blurry. Please upload a clearer copy.',
    description: 'Shown to the user so they know what to fix',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}