import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SignupRole } from './signup-role.enum';

export class GoogleLoginDto {
  @ApiProperty({
    example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...',
    description:
      'Google ID token obtained on the client after a successful Google Sign-In',
  })
  @IsString()
  id_token!: string;

  @ApiProperty({
    enum: SignupRole,
    required: false,
    example: SignupRole.USER,
    description:
      'Role for a NEW account created through Google. Ignored for existing accounts. Defaults to "user". "admin" is not allowed.',
  })
  @IsOptional()
  @IsEnum(SignupRole)
  role?: SignupRole;
}