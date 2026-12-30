import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CompleteLivenessDto {
  @ApiProperty({ description: 'DomyHeritage session_id returned by POST /verification/liveness/session (not the provider SDK session id)' })
  @IsString()
  @Length(8, 200)
  session_id!: string;
}