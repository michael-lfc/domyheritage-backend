import { ApiProperty } from '@nestjs/swagger';

export class SubscriptionResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  user_id!: string;

  @ApiProperty()
  plan_id!: string;

  @ApiProperty()
  is_active!: boolean;

  @ApiProperty()
  expires_at!: string;

  @ApiProperty()
  plan!: {
    id: string;
    name: string;
    price: string;
    duration: string;
  };
}