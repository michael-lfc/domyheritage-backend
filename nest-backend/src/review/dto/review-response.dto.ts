import { ApiProperty } from '@nestjs/swagger';

export class ReviewUserResponseDto {
  @ApiProperty({
    example: 'user_123',
    description: 'User ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Michael',
    description: 'Reviewer first name',
  })
  first_name!: string;

  @ApiProperty({
    example: 'Agwogie',
    description: 'Reviewer last name',
  })
  last_name!: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/avatar.jpg',
    nullable: true,
    description: 'Reviewer avatar URL',
  })
  avatar!: string | null;
}

export class ReviewItemResponseDto {
  @ApiProperty({
    example: 'review_123',
    description: 'Review ID',
  })
  id!: string;

  @ApiProperty({
    example: 'user_123',
    description: 'ID of the user who submitted the review',
  })
  user_id!: string;

  @ApiProperty({
    example: 'property_123',
    description: 'ID of the reviewed property',
  })
  property_id!: string;

  @ApiProperty({
    example: 5,
    description: 'Rating given to the property',
    minimum: 1,
    maximum: 5,
  })
  rating!: number;

  @ApiProperty({
    example: 'Beautiful property and excellent location.',
    nullable: true,
    description: 'Review comment',
  })
  comment!: string | null;

  @ApiProperty({
    example: '2026-08-17T18:30:00.000Z',
    description: 'Date the review was created',
  })
  created_at!: string;

  @ApiProperty({
    type: () => ReviewUserResponseDto,
    description: 'User who submitted the review',
  })
  user!: ReviewUserResponseDto;
}

/**
 * Response returned after successfully creating a review.
 */
export class CreateReviewResponseDto {
  @ApiProperty({
    example: 'Review submitted successfully',
    description: 'Result message',
  })
  message!: string;

  @ApiProperty({
    type: () => ReviewItemResponseDto,
    description: 'Created review',
  })
  review!: ReviewItemResponseDto;
}

/**
 * Response returned when retrieving reviews for a property.
 */
export class PropertyReviewsResponseDto {
  @ApiProperty({
    type: () => [ReviewItemResponseDto],
    description: 'Reviews belonging to the property',
  })
  data!: ReviewItemResponseDto[];

  @ApiProperty({
    example: 4.5,
    description: 'Average rating for the property',
  })
  avg_rating!: number;

  @ApiProperty({
    example: 24,
    description: 'Total number of reviews',
  })
  total!: number;
}