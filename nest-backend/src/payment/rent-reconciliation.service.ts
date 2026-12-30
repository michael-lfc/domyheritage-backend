import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import {
  PaymentService,
  RENT_REFUND_MAX_ATTEMPTS,
  RENT_REFUND_STALE_AFTER_MS,
  TransactionStatus,
} from './payment.service';

export interface RentReconciliationResult {
  ran_at: string;
  pending_checked: number;
  pending_outcomes: Record<string, number>;
  refunds_retried: number;
  refunds_accepted: number;
  refunds_failed: number;
  manual_review_required: number;
}

/**
 * Keeps rent payments from getting stuck. One sweep:
 *  1. re-verifies rent payments that have been `pending` too long (abandoned
 *     checkouts) so the tenant's application is released for a retry;
 *  2. retries automatic refunds that never reached Paystack;
 *  3. counts disputed rent payments that need a human.
 *
 * Safe to run concurrently and repeatedly: every step is idempotent (verify is
 * claim-based and refund retries compare-and-set the refund state).
 */
@Injectable()
export class RentReconciliationService {
  private readonly logger = new Logger(RentReconciliationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentService,
    private readonly config: ConfigService,
  ) {}

  private numberSetting(key: string, fallback: number): number {
    const value = Number(this.config.get(key));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }

  async run(): Promise<RentReconciliationResult> {
    const verifyAfterMinutes = this.numberSetting('RENT_PENDING_VERIFY_AFTER_MINUTES', 30);
    const batchSize = Math.floor(this.numberSetting('RENT_RECONCILE_BATCH_SIZE', 25));

    const result: RentReconciliationResult = {
      ran_at: new Date().toISOString(),
      pending_checked: 0,
      pending_outcomes: {},
      refunds_retried: 0,
      refunds_accepted: 0,
      refunds_failed: 0,
      manual_review_required: 0,
    };

    // 1. Stale pending rent payments.
    const stale = await this.prisma.transaction.findMany({
      where: {
        rental_application_id: { not: null },
        status: TransactionStatus.Pending,
        created_at: { lt: new Date(Date.now() - verifyAfterMinutes * 60_000) },
      },
      select: { reference: true },
      orderBy: { created_at: 'asc' },
      take: batchSize,
    });

    for (const { reference } of stale) {
      result.pending_checked += 1;
      let outcome: string;
      try {
        const verified = await this.payments.verifyPayment(reference);
        outcome = String(verified.status);
      } catch (error) {
        // A paid charge that lost the race throws a BadRequest after being flagged.
        outcome = error instanceof BadRequestException ? 'needs_attention' : 'error';
        if (outcome === 'error') {
          this.logger.warn(`Could not verify stale rent payment ${reference}: ${String(error)}`);
        }
      }
      result.pending_outcomes[outcome] = (result.pending_outcomes[outcome] ?? 0) + 1;
    }

    // 2. Refunds that never reached Paystack.
    const refundStaleBefore = new Date(Date.now() - RENT_REFUND_STALE_AFTER_MS);
    const retryable = await this.prisma.transaction.findMany({
      where: {
        status: TransactionStatus.Disputed,
        rental_application_id: { not: null },
        refund_attempts: { lt: RENT_REFUND_MAX_ATTEMPTS },
        OR: [
          { refund_status: 'failed_to_initiate' },
          { refund_status: 'initiating', refund_requested_at: { lt: refundStaleBefore } },
        ],
      },
      select: { reference: true },
      orderBy: { refund_requested_at: 'asc' },
      take: batchSize,
    });

    for (const { reference } of retryable) {
      try {
        const retry: any = await this.payments.retryAutomaticRentRefund(reference);
        if (!retry.retried) continue;
        result.refunds_retried += 1;
        const refundStatus = String(retry.status ?? '').toLowerCase();
        if (
          retry.initiated &&
          ['pending', 'processing', 'processed'].includes(refundStatus)
        ) {
          result.refunds_accepted += 1;
        } else {
          result.refunds_failed += 1;
        }
      } catch (error) {
        result.refunds_failed += 1;
        this.logger.error(`Refund retry crashed for ${reference}: ${String(error)}`);
      }
    }

    // 3. Everything that now needs a person.
    result.manual_review_required = await this.prisma.transaction.count({
      where: {
        status: TransactionStatus.Disputed,
        rental_application_id: { not: null },
        OR: [
          { refund_status: null },
          { refund_status: { in: ['failed', 'needs-attention'] } },
          { refund_status: { in: ['failed_to_initiate', 'initiating'] }, refund_attempts: { gte: RENT_REFUND_MAX_ATTEMPTS } },
          { metadata: { path: ['requires_manual_refund_review'], equals: true } },
        ],
      },
    });

    if (result.manual_review_required > 0) {
      this.logger.error(
        `ALERT: ${result.manual_review_required} disputed rent payment(s) need manual refund review`,
      );
    }

    return result;
  }
}