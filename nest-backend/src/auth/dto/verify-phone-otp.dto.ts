import { IsNotEmpty, IsString, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyPhoneOtpDto {
  @ApiProperty({ example: '+2348028529233' })
  @IsNotEmpty()
  @IsString()
  phone!: string;

  @ApiProperty({ example: '161904' })
  @IsNotEmpty()
  @Matches(/^\d{4,10}$/, { message: 'OTP code must be numeric' })
  code!: string;
}