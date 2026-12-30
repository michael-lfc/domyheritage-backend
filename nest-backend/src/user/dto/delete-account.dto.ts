import { IsString, IsNotEmpty, Equals } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export const DELETE_ACCOUNT_CONFIRMATION = 'DELETE MY ACCOUNT';

export class DeleteAccountDto {
  @ApiProperty({
    example: 'CurrentPassword123!',
    description:
      'Current password. Accounts created with Google must first set a password with "Forgot password".',
  })
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiProperty({
    example: DELETE_ACCOUNT_CONFIRMATION,
    description: `Must be exactly "${DELETE_ACCOUNT_CONFIRMATION}".`,
  })
  @IsString()
  @Equals(DELETE_ACCOUNT_CONFIRMATION, {
    message: `confirmation must be exactly "${DELETE_ACCOUNT_CONFIRMATION}"`,
  })
  confirmation!: string;
}
