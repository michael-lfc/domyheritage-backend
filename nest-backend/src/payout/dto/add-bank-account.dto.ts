import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AddBankAccountDto {
  @ApiProperty({ example: 'Guaranty Trust Bank' })
  @IsString()
  bank_name!: string;

  @ApiProperty({ example: '058', description: 'Paystack bank code' })
  @IsString()
  bank_code!: string;

  @ApiProperty({ example: '0123456789' })
  @IsString()
  @Length(10, 10, { message: 'Account number must be exactly 10 digits' })
  account_number!: string;
}