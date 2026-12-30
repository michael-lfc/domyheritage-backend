import { ApiProperty } from '@nestjs/swagger';

export class ResendOtpResponseDto {
  @ApiProperty({ example: 'OTP resent successfully. Check your phone.' })
  message!: string;
}