import {
  IsNotEmpty,
  IsString,
  MinLength,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ResetPasswordPhoneDto {
  @ApiProperty({ example: '+2348028529233' })
  @IsNotEmpty()
  @IsString()
  phone!: string;

  @ApiProperty({ example: '228145' })
  @IsNotEmpty()
  @Matches(/^\d{4,10}$/, {
    message: 'OTP code must be numeric',
  })
  code!: string;

  @ApiProperty({
    example: 'newPassword123',
    minLength: 8,
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  password!: string;
}
