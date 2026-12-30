import { IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterAdminDto {
  @ApiProperty({ example: 'Jane' })
  @IsString()
  first_name!: string;

  @ApiProperty({ example: 'Admin' })
  @IsString()
  last_name!: string;

  @ApiProperty({ example: 'admin@domyheritage.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: '+2348012345678',
    required: false,
    description: 'Optional phone number in E.164 format',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/, {
    message: 'Phone number must be in E.164 format, e.g. +2348012345678',
  })
  phone?: string;

  @ApiProperty({ example: 'a-very-strong-passphrase', minLength: 12 })
  @IsString()
  @MinLength(12)
  password!: string;
}