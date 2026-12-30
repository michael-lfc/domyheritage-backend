import { ApiProperty } from '@nestjs/swagger';

/**
 * Primary property image returned with a transaction.
 */
export class TransactionPropertyImageResponseDto {
  @ApiProperty({
    example: 'climage123',
    description: 'Property image ID',
  })
  id!: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/property.jpg',
    description: 'Property image URL',
  })
  url!: string;

  @ApiProperty({
    example: true,
    description: 'Whether this is the primary property image',
  })
  is_primary!: boolean;
}

/**
 * Property information returned with a transaction.
 */
export class TransactionPropertyResponseDto {
  @ApiProperty({
    example: 'clproperty123',
    description: 'Property ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Luxury 4 Bedroom Duplex',
    description: 'Property title',
  })
  property_title!: string;

  @ApiProperty({
    example: 'Lekki',
    description: 'Property city',
  })
  city!: string;

  @ApiProperty({
    example: 'Lagos',
    description: 'Property state',
  })
  state!: string;

  @ApiProperty({
    example: '85000000',
    description: 'Property price',
    required: false,
  })
  price?: string;

  @ApiProperty({
    type: () => [TransactionPropertyImageResponseDto],
    description: 'Primary property image',
  })
  images!: TransactionPropertyImageResponseDto[];
}

/**
 * Escrow information associated with a transaction.
 */
export class TransactionEscrowResponseDto {
  @ApiProperty({
    example: 'clescrow123',
    description: 'Escrow ID',
  })
  id!: string;

  @ApiProperty({
    example: 'cltransaction123',
    description: 'Associated transaction ID',
  })
  transaction_id!: string;

  @ApiProperty({
    example: 'held',
    enum: ['held', 'released', 'disputed', 'refunded'],
    description: 'Current escrow status',
  })
  status!: string;

  @ApiProperty({
    example: '2026-08-17T20:30:00.000Z',
    description: 'Escrow creation date',
  })
  created_at!: string;

  @ApiProperty({
    example: '2026-08-18T10:30:00.000Z',
    nullable: true,
    description: 'Date escrow was released',
  })
  released_at!: string | null;
}

/**
 * User information returned in admin transaction results.
 */
export class TransactionUserResponseDto {
  @ApiProperty({
    example: 'cluser123',
    description: 'User ID',
  })
  id!: string;

  @ApiProperty({
    example: 'Michael',
    description: 'User first name',
  })
  first_name!: string;

  @ApiProperty({
    example: 'Agwogie',
    description: 'User last name',
  })
  last_name!: string;

  @ApiProperty({
    example: 'michael@example.com',
    description: 'User email',
  })
  email!: string;
}

/**
 * Transaction record returned by the API.
 */
export class TransactionResponseDto {
  @ApiProperty({
    example: 'cltransaction123',
    description: 'Transaction ID',
  })
  id!: string;

  @ApiProperty({
    example: 'DMH-1754567890123-A1B2C3D4',
    description: 'Unique payment transaction reference',
  })
  reference!: string;

  @ApiProperty({
    example: '85000000',
    description: 'Transaction amount',
  })
  amount!: string;

  @ApiProperty({
    example: 'NGN',
    description: 'Transaction currency',
  })
  currency!: string;

  @ApiProperty({
    example: 'in_escrow',
    enum: [
      'pending',
      'in_escrow',
      'completed',
      'disputed',
      'failed',
      'refunded',
    ],
    description: 'Current transaction status',
  })
  status!: string;

  @ApiProperty({
    example: 'property_purchase',
    description: 'Transaction type',
  })
  type!: string;

  @ApiProperty({
    example: 'cluser123',
    description: 'ID of the user who created the transaction',
  })
  user_id!: string;

  @ApiProperty({
    example: 'clproperty123',
    nullable: true,
    description: 'Associated property ID',
  })
  property_id!: string | null;

  @ApiProperty({
    example: '2026-08-17T20:30:00.000Z',
    description: 'Transaction creation date',
  })
  created_at!: string;

  @ApiProperty({
    example: '2026-08-17T21:00:00.000Z',
    description: 'Transaction last update date',
  })
  updated_at!: string;

  @ApiProperty({
    type: () => TransactionPropertyResponseDto,
    nullable: true,
    description: 'Associated property',
  })
  property!: TransactionPropertyResponseDto | null;

  @ApiProperty({
    type: () => TransactionEscrowResponseDto,
    nullable: true,
    description: 'Associated escrow',
  })
  escrow!: TransactionEscrowResponseDto | null;

  @ApiProperty({
    type: () => TransactionUserResponseDto,
    required: false,
    description: 'Transaction owner. Returned in admin transaction results.',
  })
  user?: TransactionUserResponseDto;
}

/**
 * Pagination metadata.
 */
export class TransactionPaginationMetaDto {
  @ApiProperty({
    example: 25,
    description: 'Total number of matching transactions',
  })
  total!: number;

  @ApiProperty({
    example: 1,
    description: 'Current page',
  })
  page!: number;

  @ApiProperty({
    example: 10,
    description: 'Number of transactions per page',
  })
  limit!: number;

  @ApiProperty({
    example: 3,
    description: 'Total number of pages',
  })
  total_pages!: number;
}

/**
 * User transaction history response.
 */
export class TransactionHistoryResponseDto {
  @ApiProperty({
    type: () => [TransactionResponseDto],
    description: 'User transaction history',
  })
  data!: TransactionResponseDto[];

  @ApiProperty({
    type: () => TransactionPaginationMetaDto,
    description: 'Pagination information',
  })
  meta!: TransactionPaginationMetaDto;
}

/**
 * User transaction statistics.
 */
export class TransactionStatsResponseDto {
  @ApiProperty({
    example: 25,
    description: 'Total number of transactions',
  })
  total_transactions!: number;

  @ApiProperty({
    example: 10,
    description: 'Number of completed transactions',
  })
  completed!: number;

  @ApiProperty({
    example: 5,
    description: 'Number of pending transactions',
  })
  pending!: number;

  @ApiProperty({
    example: 7,
    description: 'Number of transactions currently in escrow',
  })
  in_escrow!: number;

  @ApiProperty({
    example: 2,
    description: 'Number of disputed transactions',
  })
  disputed!: number;

  @ApiProperty({
    example: 1,
    description: 'Number of refunded transactions',
  })
  refunded!: number;

  @ApiProperty({
    example: 125000000,
    description: 'Total amount spent on completed transactions',
  })
  total_amount_spent!: number;
}

/**
 * Transaction summary information.
 */
export class TransactionSummaryDto {
  @ApiProperty({
    example: 450000000,
    description: 'Total revenue from completed transactions',
  })
  total_revenue!: number;
}

/**
 * Admin transaction summary response.
 */
export class AdminTransactionSummaryResponseDto {
  @ApiProperty({
    type: () => [TransactionResponseDto],
    description: 'Transactions matching the requested filters',
  })
  data!: TransactionResponseDto[];

  @ApiProperty({
    type: () => TransactionPaginationMetaDto,
    description: 'Pagination information',
  })
  meta!: TransactionPaginationMetaDto;

  @ApiProperty({
    type: () => TransactionSummaryDto,
    description: 'Transaction summary information',
  })
  summary!: TransactionSummaryDto;
}
