import { IsString, IsEmail } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTicketDto {
  @ApiProperty({ example: 'realmike44@gmail.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Payment not reflecting' })
  @IsString()
  issue_title!: string;

  @ApiProperty({ example: 'I made a payment but it is not showing on my dashboard' })
  @IsString()
  issue_description!: string;
}