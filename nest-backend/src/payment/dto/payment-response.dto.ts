import { ApiProperty } from '@nestjs/swagger';
import { TransactionStatus } from '../payment.service';

/**
 * Response returned when a Paystack payment is initialized.
 */
export class InitializePaymentResponseDto {
  @ApiProperty({
    example: 'Payment initialized successfully',
    description: 'Human-readable payment initialization message',
  })
  message!: string;

  @ApiProperty({
    example: 'https://checkout.paystack.com/abc123',
    description: 'Paystack authorization URL where the user completes payment',
  })
  authorization_url!: string;

  @ApiProperty({
    example: '8q7f9xk2',
    description: 'Paystack access code',
  })
  access_code!: string;

  @ApiProperty({
    example: 'DMH-1754567890123-A1B2C3D4',
    description: 'Unique payment transaction reference',
  })
  reference!: string;
}

/**
 * Response returned when a payment is verified.
 */
export class VerifyPaymentResponseDto {
  @ApiProperty({
    example: 'Payment verified. Funds held in escrow.',
    description: 'Payment verification result message',
  })
  message!: string;

  @ApiProperty({
    enum: TransactionStatus,
    example: TransactionStatus.InEscrow,
    description: 'Current transaction status',
  })
  status!: TransactionStatus;

  @ApiProperty({
    example: 'DMH-1754567890123-A1B2C3D4',
    description: 'Payment transaction reference',
  })
  reference!: string;

  @ApiProperty({
    example: '85000000',
    description: 'Transaction amount',
  })
  amount!: string;

  @ApiProperty({
    example: 'pending',
    nullable: true,
    required: false,
    description: 'Paystack refund lifecycle status for a disputed rent payment; null when no refund has been initiated.',
  })
  refund_status?: string | null;
}

/**
 * Response returned by the Paystack webhook.
 */
export class PaymentWebhookResponseDto {
  @ApiProperty({
    example: 'Webhook processed',
    description: 'Webhook processing result',
  })
  message!: string;
}

/**
 * Admin payment summary response.
 */
export class PaymentSummaryResponseDto {
  @ApiProperty({
    example: 150,
    description: 'Total number of transactions',
  })
  total_transactions!: number;

  @ApiProperty({
    example: 80,
    description: 'Number of completed transactions',
  })
  completed!: number;

  @ApiProperty({
    example: 20,
    description: 'Number of pending transactions',
  })
  pending!: number;

  @ApiProperty({
    example: 30,
    description: 'Number of transactions currently held in escrow',
  })
  in_escrow!: number;

  @ApiProperty({
    example: 5,
    description: 'Number of disputed transactions',
  })
  disputed!: number;

  @ApiProperty({
    example: 10,
    description: 'Number of failed transactions',
  })
  failed!: number;

  @ApiProperty({
    example: 5,
    description: 'Number of refunded transactions',
  })
  refunded!: number;
}