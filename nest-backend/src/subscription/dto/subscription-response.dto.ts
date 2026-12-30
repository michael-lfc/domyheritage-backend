import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlanResponseDto } from '../../plan/dto/plan-response.dto';

export class SubscriptionResponseDto {
  @ApiProperty({
    example: '7f3c9e12-8b21-4c56-a789-123456789abc',
    description: 'Unique subscription ID',
  })
  id!: string;

  @ApiProperty({
    example: 'user-123',
    description: 'ID of the subscribed user',
  })
  user_id!: string;

  @ApiProperty({
    example: 'plan-123',
    description: 'ID of the subscribed plan',
  })
  plan_id!: string;

  @ApiProperty({
    example: 'SUB-1755467890123-A1B2C3D4',
    description: 'Unique subscription/payment reference',
  })
  reference!: string;

  @ApiProperty({
    example: true,
    description: 'Whether the subscription is currently active',
  })
  is_active!: boolean;

  @ApiPropertyOptional({
    example: '2026-09-17T20:00:00.000Z',
    description: 'Subscription expiration date',
  })
  expires_at!: Date | null;

  @ApiProperty({
    example: '2026-08-17T20:00:00.000Z',
    description: 'Subscription creation date',
  })
  created_at!: Date;

  @ApiProperty({
    example: '2026-08-17T20:00:00.000Z',
    description: 'Subscription last update date',
  })
  updated_at!: Date;

  @ApiProperty({
    type: () => PlanResponseDto,
    description: 'Subscription plan details',
  })
  plan!: PlanResponseDto;
}

export class SubscriptionMutationResponseDto {
  @ApiProperty({
    example: 'Subscribed successfully. Pending payment validation.',
    description: 'Operation result message',
  })
  message!: string;

  @ApiProperty({
    type: () => SubscriptionResponseDto,
    description: 'Subscription details',
  })
  subscription!: SubscriptionResponseDto;
}

export class SubscriptionMetricsResponseDto {
  @ApiProperty({
    example: 150,
    description: 'Total number of subscriptions',
  })
  total!: number;

  @ApiProperty({
    example: 120,
    description: 'Number of active subscriptions',
  })
  active!: number;

  @ApiProperty({
    example: 30,
    description: 'Number of inactive subscriptions',
  })
  inactive!: number;
}