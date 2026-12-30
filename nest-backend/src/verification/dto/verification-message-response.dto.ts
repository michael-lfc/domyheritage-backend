import { ApiProperty } from '@nestjs/swagger';

export class VerificationMessageResponseDto {
  @ApiProperty({
    example: 'Document approved successfully',
  })
  message!: string;
}