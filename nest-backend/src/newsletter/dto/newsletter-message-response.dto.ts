import { ApiProperty } from '@nestjs/swagger';

export class NewsletterMessageResponseDto {
  @ApiProperty({
    example: 'Unsubscribed from newsletter successfully',
  })
  message!: string;
}