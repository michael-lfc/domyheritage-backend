import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateNegotiationMessageDto {
  @ApiProperty({ example: 'Would you consider a slightly lower annual rent?' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;
}