import { ApiProperty } from '@nestjs/swagger';

/**
 * Property information included in an escrow transaction.
 */
export class EscrowPropertyResponseDto {
  @ApiProperty({
    example: 'clproperty123',
    description: 'Property ID',
  })
  id!: string;

  @ApiProperty({
    example: '4 Bedroom Detached Duplex',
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
    description: 'Property price in NGN',
  })
  price!: string;
}

/**
 * User/buyer information included in an escrow transaction.
 */
export class EscrowUserResponseDto {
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
    description: 'User email address',
  })
  email!: string;
}

/**
 * Transaction information included in an escrow response.
 */
export class EscrowTransactionResponseDto {
  @ApiProperty({
    example: 'cltransaction123',
    description: 'Transaction ID',
  })
  id!: string;

  @ApiProperty({
    example: 'DMH-1754567890123-A1B2C3D4',
    description: 'Payment transaction reference',
  })
  reference!: string;

  @ApiProperty({
    example: '85000000',
    description: 'Transaction amount in NGN',
  })
  amount!: string;

  @ApiProperty({
    example: 'NGN',
    description: 'Transaction currency',
  })
  currency!: string;

  @ApiProperty({
    example: 'in_escrow',
    enum: ['in_escrow', 'completed', 'disputed', 'refunded'],
    description: 'Current transaction status',
  })
  status!: string;

  @ApiProperty({
    example: 'property_purchase',
    description: 'Transaction type',
  })
  type!: string;

  @ApiProperty({
    example: 'clproperty123',
    nullable: true,
    description: 'Associated property ID',
  })
  property_id!: string | null;

  @ApiProperty({
    type: () => EscrowPropertyResponseDto,
    nullable: true,
    description: 'Associated property',
  })
  property!: EscrowPropertyResponseDto | null;

  @ApiProperty({
    type: () => EscrowUserResponseDto,
    description: 'Transaction owner/buyer',
  })
  user!: EscrowUserResponseDto;
}

/**
 * Full escrow response.
 */
export class EscrowResponseDto {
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
    description: 'Date the escrow was created',
  })
  created_at!: string;

  @ApiProperty({
    example: '2026-08-18T10:30:00.000Z',
    nullable: true,
    description: 'Date the escrow was released',
  })
  released_at!: string | null;

  @ApiProperty({
    type: () => EscrowTransactionResponseDto,
    description: 'Associated transaction and related information',
  })
  transaction!: EscrowTransactionResponseDto;
}

/**
 * Response returned after an escrow action.
 *
 * Used by release, dispute, and refund endpoints.
 */
export class EscrowActionResponseDto {
  @ApiProperty({
    example: 'Escrow operation completed successfully.',
    description: 'Result of the escrow operation',
  })
  message!: string;
}

/**
 * Admin escrow metrics response.
 */
export class EscrowMetricsResponseDto {
  @ApiProperty({
    example: 20,
    description: 'Number of escrows currently held',
  })
  held!: number;

  @ApiProperty({
    example: 45,
    description: 'Number of released escrows',
  })
  released!: number;

  @ApiProperty({
    example: 5,
    description: 'Number of disputed escrows',
  })
  disputed!: number;

  @ApiProperty({
    example: 10,
    description: 'Number of refunded escrows',
  })
  refunded!: number;

  @ApiProperty({
    example: 80,
    description: 'Total number of escrows',
  })
  total!: number;
}