import { ApiProperty } from '@nestjs/swagger';

export class NewsletterResponseDto {
  @ApiProperty({
    example: 'c8d7a8f2-2f3b-4f8e-9f12-123456789abc',
  })
  id!: string;

  @ApiProperty({
    example: 'michael@example.com',
  })
  email!: string;

  @ApiProperty({
    example: 'user-uuid-123',
    nullable: true,
  })
  user_id!: string | null;

  @ApiProperty({
    example: '2026-08-17T20:30:00.000Z',
  })
  created_at!: Date;
}