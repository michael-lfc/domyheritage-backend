import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ViewingStatus } from '@prisma/client';

export class ViewingPropertyResponseDto {
  @ApiProperty({
    example: 'property_123',
    description: 'Property ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Luxury 4 Bedroom Duplex',
    description: 'Property title',
  })
  property_title!: string;

  @ApiProperty({
    example: '12 Admiralty Way',
    description: 'Property address',
  })
  address!: string;

  @ApiProperty({
    example: 'Lekki',
    description: 'Property city',
  })
  city!: string;
}

export class ViewingImageResponseDto {
  @ApiProperty({
    example: 'image_123',
    description: 'Property image ID',
  })
  id!: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/example/image/upload/property.jpg',
    description: 'Property image URL',
  })
  image_url!: string;
}

export class ViewingPropertyWithImageResponseDto
  extends ViewingPropertyResponseDto
{
  @ApiProperty({
    type: () => [ViewingImageResponseDto],
    description: 'Primary property image',
  })
  images!: ViewingImageResponseDto[];
}

export class ViewingItemResponseDto {
  @ApiProperty({
    example: 'viewing_123',
    description: 'Viewing schedule ID',
  })
  id!: string;

  @ApiProperty({
    example: 'user_123',
    description: 'User who scheduled the viewing',
  })
  user_id!: string;

  @ApiProperty({
    example: 'property_123',
    description: 'Property being viewed',
  })
  property_id!: string;

  @ApiProperty({
    example: '2026-08-25T14:00:00.000Z',
    description: 'Scheduled viewing date and time',
  })
  scheduled_date!: string;

  @ApiProperty({
    enum: ViewingStatus,
    example: ViewingStatus.pending,
    description: 'Current viewing status',
  })
  status!: ViewingStatus;

  @ApiPropertyOptional({
    example: 'I would like to inspect the parking area.',
    nullable: true,
    description: 'Additional notes for the viewing',
  })
  notes!: string | null;

  @ApiProperty({
    example: '2026-08-17T20:00:00.000Z',
    description: 'Date the viewing was created',
  })
  created_at!: string;

  @ApiProperty({
    example: '2026-08-17T20:00:00.000Z',
    description: 'Date the viewing was last updated',
  })
  updated_at!: string;

  @ApiProperty({
    type: () => ViewingPropertyResponseDto,
    description: 'Property information',
  })
  property!: ViewingPropertyResponseDto;
}

export class ScheduleViewingResponseDto {
  @ApiProperty({
    example: 'Viewing scheduled successfully',
    description: 'Result message',
  })
  message!: string;

  @ApiProperty({
    type: () => ViewingItemResponseDto,
    description: 'Scheduled viewing',
  })
  viewing!: ViewingItemResponseDto;
}

export class UpdateViewingStatusResponseDto {
  @ApiProperty({
    example: 'Viewing confirmed successfully',
    description: 'Result message',
  })
  message!: string;
}