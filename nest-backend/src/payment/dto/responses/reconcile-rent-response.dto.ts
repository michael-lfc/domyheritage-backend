import { ApiProperty } from '@nestjs/swagger';

/**
 * Result of one rent-payment reconciliation sweep (admin/scheduler only).
 */
export class ReconcileRentResponseDto {
  @ApiProperty({ example: '2026-10-31T09:40:00.000Z' })
  ran_at!: string;

  @ApiProperty({ example: 3, description: 'Stale pending rent payments re-verified with Paystack' })
  pending_checked!: number;

  @ApiProperty({
    example: { failed: 1, abandoned: 1, in_escrow: 1 },
    description:
      'Outcome per verified payment, keyed by resulting status. ' +
      '`failed`/`abandoned`/`reversed` release the application so the tenant can retry; ' +
      '`needs_attention` means a paid rent charge could not be applied and was flagged.',
    type: 'object',
    additionalProperties: { type: 'number' },
  })
  pending_outcomes!: Record<string, number>;

  @ApiProperty({ example: 2, description: 'Automatic refunds retried (failed_to_initiate or abandoned initiating)' })
  refunds_retried!: number;

  @ApiProperty({ example: 1, description: 'Retried refunds Paystack accepted (pending/processing/processed)' })
  refunds_accepted!: number;

  @ApiProperty({ example: 1, description: 'Retried refunds that failed again' })
  refunds_failed!: number;

  @ApiProperty({
    example: 0,
    description:
      'Disputed rent payments that need a human: refund failed at Paystack, retries exhausted, or flagged for review. ' +
      'Also logged at ERROR level.',
  })
  manual_review_required!: number;
}