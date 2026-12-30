import { IsString, Length, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyNinDto {
  @ApiProperty({ example: '12345678901', description: 'NIN must be 11 digits' })
  @IsString()
  @Length(11, 11, { message: 'NIN must be exactly 11 digits' })
  @Matches(/^\d+$/, { message: 'NIN must contain only numbers' })
  nin!: string;
}