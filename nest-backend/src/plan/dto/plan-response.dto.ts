import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Plan object returned by the API.
 */
export class PlanResponseDto {
  @ApiProperty({
    example: '7f3c9e12-8b21-4c56-a789-123456789abc',
    description: 'Unique plan ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Premium',
    description: 'Name of the subscription plan',
  })
  name!: string;

  @ApiProperty({
    example: 'Premium features for property owners',
    description: 'Description of the subscription plan',
  })
  description!: string;

  @ApiProperty({
    example: '50000.00',
    description: 'Price of the subscription plan',
  })
  price!: string;

  @ApiProperty({
    example: 'NGN',
    description: 'Currency of the plan',
  })
  currency!: string;

  @ApiProperty({
    example: '30 days',
    description: 'Duration of the subscription plan',
  })
  duration!: string;

  @ApiProperty({
    example: ['Priority listing', 'Featured exposure', 'Email support'],
    description: 'Features included in the subscription plan',
    type: [String],
  })
  features!: string[];

  @ApiProperty({
    example: 10,
    description: 'Maximum number of properties allowed',
  })
  properties_limit!: number;

  @ApiProperty({
    example: 30,
    description: 'Number of days each property listing remains active',
  })
  listing_duration!: number;

  @ApiProperty({
    example: 20,
    description: 'Maximum number of media uploads allowed',
  })
  media_uploads!: number;

  @ApiProperty({
    example: 100,
    description: 'Maximum number of customer inquiries allowed',
  })
  inquiries!: number;

  @ApiProperty({
    example: 'High',
    description: 'Level of property exposure provided by the plan',
  })
  exposure!: string;

  @ApiProperty({
    example: true,
    description: 'Whether email support is included',
  })
  email_support!: boolean;

  @ApiProperty({
    example: true,
    description: 'Whether the plan is available for new subscriptions',
  })
  is_active!: boolean;

  @ApiProperty({
    example: '2026-08-17T20:00:00.000Z',
    description: 'Date the plan was created',
  })
  created_at!: Date;

  @ApiProperty({
    example: '2026-08-17T20:00:00.000Z',
    description: 'Date the plan was last updated',
  })
  updated_at!: Date;
}

/**
 * Response returned after creating or updating a plan.
 */
export class PlanMutationResponseDto {
  @ApiProperty({
    example: 'Plan created successfully',
    description: 'Operation result message',
  })
  message!: string;

  @ApiProperty({
    type: () => PlanResponseDto,
    description: 'Created or updated plan',
  })
  plan!: PlanResponseDto;
}

/**
 * Response returned after deleting a plan.
 */
export class DeletePlanResponseDto {
  @ApiProperty({
    example: 'Subscription plan deleted successfully',
    description: 'Operation result message',
  })
  message!: string;

  @ApiPropertyOptional({
    description: 'Present when the plan was deactivated to preserve existing subscriptions',
    example: { id: '7f3c9e12-8b21-4c56-a789-123456789abc', is_active: false },
  })
  data?: { id: string; is_active: boolean };
}
