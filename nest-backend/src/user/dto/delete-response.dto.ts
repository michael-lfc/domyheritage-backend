import { ApiProperty } from '@nestjs/swagger';

export class DeleteAccountResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({
    example: { message: 'Account deleted successfully' },
  })
  data!: { message: string };
}