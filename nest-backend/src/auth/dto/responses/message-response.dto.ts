import { ApiProperty } from '@nestjs/swagger';

export class AuthMessageResponseDto {
  @ApiProperty({
    example: 'Operation completed successfully',
  })
  message!: string;
}