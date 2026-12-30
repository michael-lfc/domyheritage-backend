import { ApiProperty } from '@nestjs/swagger';

export class TransactionListResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  reference!: string;

  @ApiProperty()
  amount!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  type!: string;

  @ApiProperty()
  created_at!: string;

  @ApiProperty()
  property!: {
    id: string;
    property_title: string;
    city: string;
  };

  @ApiProperty()
  escrow!: {
    id: string;
    status: string;
  };
}