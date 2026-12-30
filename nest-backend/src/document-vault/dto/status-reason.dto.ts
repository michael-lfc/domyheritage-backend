import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Used by reject and revoke: the admin must say why.
export class StatusReasonDto {
  @ApiProperty({
    example: 'The title does not match the property owner.',
    description: 'Why the status is being changed (3-500 characters)',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

// Used by restore: the reason is optional.
export class OptionalStatusReasonDto {
  @ApiPropertyOptional({
    example: 'Owner uploaded a corrected copy.',
    description: 'Optional note (up to 500 characters)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}