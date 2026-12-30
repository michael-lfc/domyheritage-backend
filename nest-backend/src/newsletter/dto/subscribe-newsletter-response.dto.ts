import { ApiProperty } from '@nestjs/swagger';
import { NewsletterResponseDto } from './newsletter-response.dto';

export class SubscribeNewsletterResponseDto {
  @ApiProperty({
    example: 'Subscribed to newsletter successfully',
  })
  message!: string;

  @ApiProperty({
    type: NewsletterResponseDto,
  })
  newsletter!: NewsletterResponseDto;
}