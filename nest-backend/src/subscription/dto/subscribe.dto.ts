import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SubscribeDto {
  @ApiProperty({ example: 'uuid-plan-id' })
  @IsString()
  plan_id!: string;

  @ApiProperty({ example: 'DMH-REF-123' })
  @IsString()
  reference!: string;
}