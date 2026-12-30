import { IsEmail, IsString, MinLength, IsBoolean, Matches, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { OtpDeliveryMethod } from './otp-delivery-method.enum';
import { SignupRole } from './signup-role.enum';

export class RegisterDto {
  @ApiProperty({ example: 'John' })
  @IsString()
  first_name!: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
  last_name!: string;

  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: '+2348012345678',
    description: 'Phone number in E.164 format — required, used for the optional SMS OTP delivery channel',
  })
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/, {
    message: 'Phone number must be in E.164 format, e.g. +2348012345678',
  })
  phone!: string;

  @ApiProperty({ example: 'password123', minLength: 8 })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  terms_accepted!: boolean;

  @ApiProperty({
    enum: SignupRole,
    example: SignupRole.USER,
    description:
      'Account role chosen at signup. "admin" is not allowed here — admin accounts use a separate registration route.',
  })
  @IsEnum(SignupRole, {
    message: `role must be one of: ${Object.values(SignupRole).join(', ')}`,
  })
  role!: SignupRole;

  @ApiProperty({
    enum: OtpDeliveryMethod,
    example: OtpDeliveryMethod.EMAIL,
    required: false,
    description: 'How to deliver the registration OTP. Defaults to email if not provided.',
  })
  @IsOptional()
  @IsEnum(OtpDeliveryMethod)
  delivery_method?: OtpDeliveryMethod;
}