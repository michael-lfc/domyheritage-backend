import { IsEmail, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OtpDeliveryMethod } from './otp-delivery-method.enum';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({
    enum: OtpDeliveryMethod,
    example: OtpDeliveryMethod.EMAIL,
    default: OtpDeliveryMethod.EMAIL,
    description: 'Where to send the reset code — email (default) or SMS. SMS requires a phone number on file.',
  })
  @IsOptional()
  @IsEnum(OtpDeliveryMethod)
  delivery_method?: OtpDeliveryMethod;
}