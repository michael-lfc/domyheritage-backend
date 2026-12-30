import { IsString, Length, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyBvnDto {
  @ApiProperty({ example: '12345678901', description: 'BVN must be 11 digits' })
  @IsString()
  @Length(11, 11, { message: 'BVN must be exactly 11 digits' })
  @Matches(/^\d+$/, { message: 'BVN must contain only numbers' })
  bvn!: string;
}