import { ApiProperty } from '@nestjs/swagger';

export class NotificationResponseDto {
  @ApiProperty({
    example: 'abc123',
    description: 'Notification ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Payment Successful',
    description: 'Notification title',
  })
  title!: string;

  @ApiProperty({
    example: 'Your payment has been successfully processed.',
    description: 'Notification message',
  })
  message!: string;

  @ApiProperty({
    example: 'payment',
    description: 'Notification type',
  })
  type!: string;

  @ApiProperty({
    example: false,
    description: 'Whether the notification has been read',
  })
  is_read!: boolean;

  @ApiProperty({
    example: '2026-08-17T18:30:00.000Z',
    description: 'Date the notification was created',
  })
  created_at!: Date;

  @ApiProperty({
    example: '2026-08-17T18:30:00.000Z',
    description: 'Date the notification was last updated',
  })
  updated_at!: Date;
}

export class NotificationMessageResponseDto {
  @ApiProperty({
    example: 'Notification marked as read',
    description: 'Operation result message',
  })
  message!: string;
}