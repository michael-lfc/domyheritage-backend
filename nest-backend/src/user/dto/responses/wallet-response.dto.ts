import { ApiProperty } from '@nestjs/swagger';

export class WalletResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  user_id!: string;

  @ApiProperty()
  balance!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  is_active!: boolean;

  @ApiProperty()
  created_at!: string;
}