import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ValidateSubscriptionDto {
  @ApiProperty({ example: 'DMH-REF-123' })
  @IsString()
  reference!: string;
}