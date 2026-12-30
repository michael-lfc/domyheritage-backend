import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  InternalServerErrorException,
  Logger,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { InitializePaymentDto } from './dto/initialize-payment.dto';
import { ModuleRef } from '@nestjs/core';
import { WalletService } from '../wallet/wallet.service';
import { WALLET_DEPOSIT_REFERENCE_PREFIX } from '../wallet/wallet.constants';
import { Prisma } from '@prisma/client';
import axios, { AxiosError } from 'axios';
import * as crypto from 'crypto';

// ── Enums ───────────────────────────────────────────────────
export enum TransactionStatus {
  Pending = 'pending',
  InEscrow = 'in_escrow',
  Completed = 'completed',
  Disputed = 'disputed',
  Failed = 'failed',
  Refunded = 'refunded',
}

/** A refund stuck in `initiating` longer than this is considered abandoned and may be retried. */
export const RENT_REFUND_STALE_AFTER_MS = 5 * 60 * 1000;

/** After this many attempts an automatic refund is left for manual review. */
export const RENT_REFUND_MAX_ATTEMPTS = 5;

/**
 * Thrown inside the rent-payment DB transaction when another tenant already
 * secured the property (or the application is no longer payable). Only this
 * error triggers an automatic refund; any other failure is parked for manual review.
 */
export class RentClaimLostError extends BadRequestException {}

// ── Paystack Response Interfaces ────────────────────────────
interface PaystackInitializeResponse {
  status: boolean;
  message: string;
  data: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

interface PaystackVerifyResponse {
  status: boolean;
  message: string;
  data: {
    id?: number;
    status: string;
    reference: string;
    amount: number;
    currency: string;
    paid_at: string;
    channel: string;
    gateway_response: string;
    fees: number;
    customer: {
      email: string;
    };
    metadata: {
      user_id: string;
      property_id?: string;
      payment_type: string;
    };
  };
}

interface PaystackWebhookPayload {
  event: string;
  data: {
    id?: number;
    reference: string;
    status: string;
    amount: number;
    currency: string;
    paid_at: string;
    channel: string;
    gateway_response: string;
    fees: number;
    customer: {
      email: string;
    };
    metadata: {
      user_id: string;
      property_id?: string;
      payment_type: string;
    };
  };
}

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    // The wallet is looked up lazily (see `wallet` below) so this module does not
    // have to import WalletModule, which keeps PaymentModule loadable on its own in tests.
    @Optional() private readonly moduleRef?: ModuleRef,
  ) {}

  /** The wallet service when the wallet module is part of the running app, otherwise undefined. */
  private get wallet(): WalletService | undefined {
    try {
      return this.moduleRef?.get(WalletService, { strict: false });
    } catch {
      return undefined;
    }
  }

  // ── Config getters ──────────────────────────────────────────
  private get paystackSecret(): string {
    const secret = this.config.get<string>('paystack.secretKey');

    if (!secret) {
      throw new Error('Paystack secret key is not configured');
    }

    return secret;
  }

  private get paystackBaseUrl(): string {
    return (
      this.config.get<string>('paystack.baseUrl') ??
      'https://api.paystack.co'
    );
  }

  private get paystackHeaders() {
    return {
      Authorization: `Bearer ${this.paystackSecret}`,
      'Content-Type': 'application/json',
    };
  }

  // ── Helper: handle Paystack API errors ──────────────────────
  private handlePaystackError(
    error: unknown,
    defaultMessage: string,
  ): never {
    this.logger.error(`Paystack error: ${defaultMessage}`, error);

    if (error instanceof AxiosError) {
      const message = error.response?.data?.message ?? defaultMessage;
      throw new BadRequestException(`Paystack error: ${message}`);
    }

    throw new InternalServerErrorException(defaultMessage);
  }

  // ── INITIALIZE PAYMENT ──────────────────────────────────────
  async initializePayment(userId: string, dto: InitializePaymentDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        first_name: true,
        last_name: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // For property purchases, the database is the source of truth.
    // Never trust a client-supplied amount without comparing it
    // against the property's actual stored price.
    let amountToCharge = dto.amount ?? 0;
    let currencyToCharge = (dto.currency ?? 'NGN').toUpperCase();

    let rentalApplicationId: string | undefined;
    let rentalPropertyId: string | undefined;
    let bookingId: string | undefined;
    let bookingPropertyId: string | undefined;

    if (dto.type === 'rent_payment') {
      if (!dto.rental_application_id) {
        throw new BadRequestException('rental_application_id is required for a rent payment');
      }

      const application = await this.prisma.rentalApplication.findUnique({
        where: { id: dto.rental_application_id },
        include: { property: { select: { price: true, currency: true, status: true, availability_status: true } } },
      });
      if (!application) throw new NotFoundException('Rental application not found');
      if (application.applicant_id !== userId) {
        throw new BadRequestException('You are not authorized to pay for this rental application');
      }
      if (dto.property_id && dto.property_id !== application.property_id) {
        throw new BadRequestException('property_id does not match the rental application');
      }
      if (application.status !== 'approved' && application.status !== 'payment_pending') {
        throw new BadRequestException('Landlord approval is required before rent payment');
      }

      const agreedAmount = Number(application.listed_price.toString());
      const approvedCurrency = String(application.currency ?? 'NGN').toUpperCase();
      // The application stores the immutable final price agreed by the parties.
      // It may be the advertised price or an accepted negotiated offer. A later
      // edit to the public listing price must not rewrite that agreement.
      if (
        application.property.status !== 'approved' ||
        application.property.availability_status !== 'available'
      ) {
        throw new BadRequestException('The property is no longer available for rent');
      }
      if (!Number.isFinite(agreedAmount) || agreedAmount <= 0) {
        throw new InternalServerErrorException('Rental application has an invalid approved price');
      }
      if (dto.amount !== undefined && Math.round(dto.amount * 100) !== Math.round(agreedAmount * 100)) {
        throw new BadRequestException('Payment amount must match the agreed rental price');
      }
      if (dto.currency && dto.currency.toUpperCase() !== approvedCurrency) {
        throw new BadRequestException(`Currency must match the agreed rental price (${approvedCurrency})`);
      }
      const existingPendingAttempt = await this.prisma.transaction.findFirst({
        where: {
          rental_application_id: application.id,
          status: TransactionStatus.Pending,
        },
        select: { reference: true },
      });
      if (existingPendingAttempt) {
        throw new BadRequestException(
          `A payment attempt is already pending. Verify reference ${existingPendingAttempt.reference} before retrying.`,
        );
      }
      if (application.status === 'payment_pending') {
        throw new BadRequestException(
          'Payment initialization is already in progress. Please retry shortly or contact support if this persists.',
        );
      }

      amountToCharge = agreedAmount;
      currencyToCharge = approvedCurrency;
      rentalApplicationId = application.id;
      rentalPropertyId = application.property_id;
    } else if (dto.type === 'booking_payment') {
      if (!dto.booking_id) {
        throw new BadRequestException('booking_id is required for a booking payment');
      }
      const booking = await this.prisma.booking.findUnique({
        where: { id: dto.booking_id },
        include: { property: { select: { status: true, is_shortlet: true } } },
      });
      if (!booking) throw new NotFoundException('Booking not found');
      if (booking.user_id !== userId) {
        throw new BadRequestException('You are not authorized to pay for this booking');
      }
      if (booking.status !== 'pending') {
        throw new BadRequestException('Only pending bookings can be paid for');
      }
      if (booking.property.status !== 'approved' || !booking.property.is_shortlet) {
        throw new BadRequestException('This property is no longer available for booking');
      }
      const bookingTotal = Number(booking.total_amount.toString());
      const bookingCurrency = String(booking.currency ?? 'NGN').toUpperCase();
      if (!Number.isFinite(bookingTotal) || bookingTotal <= 0) {
        throw new InternalServerErrorException('Booking has an invalid total');
      }
      // The booking total stored in the database is the only price that counts.
      if (dto.amount !== undefined && Math.round(dto.amount * 100) !== Math.round(bookingTotal * 100)) {
        throw new BadRequestException('Payment amount must match the booking total');
      }
      if (dto.currency && dto.currency.toUpperCase() !== bookingCurrency) {
        throw new BadRequestException(`Currency must match the booking currency (${bookingCurrency})`);
      }
      if (dto.property_id && dto.property_id !== booking.property_id) {
        throw new BadRequestException('property_id does not match the booking');
      }
      amountToCharge = bookingTotal;
      currencyToCharge = bookingCurrency;
      bookingId = booking.id;
      bookingPropertyId = booking.property_id;
    } else if (dto.amount === undefined) {
      throw new BadRequestException('amount is required for this payment type');
    }

    if (dto.type === 'property_purchase' && !dto.property_id) {
      throw new BadRequestException(
        'property_id is required for a property purchase',
      );
    }

    if (dto.property_id) {
      const property = await this.prisma.property.findUnique({
        where: { id: dto.property_id },
      });

      if (!property) {
        throw new NotFoundException('Property not found');
      }

      if (property.status !== 'approved') {
        throw new BadRequestException(
          'Property is not available for purchase',
        );
      }

      if (dto.type === 'property_purchase') {
        const actualPropertyPrice = Number(property.price.toString());
        const propertyCurrency = String(
          property.currency ?? 'NGN',
        ).toUpperCase();

        if (
          !Number.isFinite(actualPropertyPrice) ||
          actualPropertyPrice <= 0
        ) {
          throw new InternalServerErrorException(
            'Property has an invalid configured price',
          );
        }

        if (currencyToCharge !== propertyCurrency) {
          throw new BadRequestException(
            `Currency must match the property's currency (${propertyCurrency})`,
          );
        }

        // Compare amounts in minor units to avoid floating-point
        // differences when comparing monetary values.
        if (
          Math.round(amountToCharge * 100) !==
          Math.round(actualPropertyPrice * 100)
        ) {
          throw new BadRequestException(
            'Payment amount must match the property price',
          );
        }

        // Use the verified database values for the payment.
        amountToCharge = actualPropertyPrice;
        currencyToCharge = propertyCurrency;
      }
    }

    // Paystack expects amounts in the currency's minor unit
    // (kobo for NGN).
    const amountInKobo = Math.round(amountToCharge * 100);

    // Generate a unique reference before contacting Paystack.
    const reference = `DMH-${Date.now()}-${crypto
      .randomBytes(4)
      .toString('hex')
      .toUpperCase()}`;

    const transactionData = {
      reference,
      amount: amountToCharge.toString(),
      currency: currencyToCharge,
      status: TransactionStatus.Pending,
      type: dto.type as any,
      user_id: userId,
      property_id: rentalPropertyId ?? bookingPropertyId ?? dto.property_id ?? null,
      rental_application_id: rentalApplicationId ?? null,
      booking_id: bookingId ?? null,
      metadata: {
        payment_type: dto.type,
        rental_application_id: rentalApplicationId ?? null,
        ...(bookingId ? { booking_id: bookingId } : {}),
      },
    };

    // Claim the approved application and persist its transaction BEFORE calling
    // Paystack. This closes the concurrent-initialization window: only one
    // request can transition approved -> payment_pending.
    if (rentalApplicationId) {
      await this.prisma.$transaction(async (tx) => {
        const propertyClaim = await tx.property.updateMany({
          where: {
            id: rentalPropertyId,
            status: 'approved',
            availability_status: 'available',
          },
          data: { updated_at: new Date() },
        });
        if (propertyClaim.count !== 1) {
          throw new BadRequestException('The property is no longer available for rent');
        }

        const claimed = await tx.rentalApplication.updateMany({
          where: {
            id: rentalApplicationId,
            applicant_id: userId,
            status: 'approved',
          },
          data: { status: 'payment_pending' },
        });
        if (claimed.count !== 1) {
          throw new BadRequestException('Rental application is no longer approved for payment');
        }
        await tx.transaction.create({ data: transactionData });
      });
    }

    // Bookings follow the same rule: lock the booking row, make sure nobody else
    // already has a live payment for it, and persist our pending transaction
    // BEFORE contacting Paystack. FOR UPDATE makes a second simultaneous request wait.
    if (bookingId) {
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${bookingId}::uuid FOR UPDATE`;

        const stillPending = await tx.booking.findFirst({
          where: { id: bookingId, user_id: userId, status: 'pending' },
          select: { id: true, property_id: true, check_in: true, check_out: true },
        });
        if (!stillPending) {
          throw new BadRequestException('Only pending bookings can be paid for');
        }

        const existingAttempt = await tx.transaction.findFirst({
          where: {
            booking_id: bookingId,
            status: { in: [TransactionStatus.Pending, TransactionStatus.InEscrow, TransactionStatus.Completed] },
          },
          select: { reference: true, status: true },
        });
        if (existingAttempt) {
          throw new BadRequestException(
            existingAttempt.status === TransactionStatus.Pending
              ? `A payment attempt is already pending. Verify reference ${existingAttempt.reference} before retrying.`
              : 'This booking has already been paid for',
          );
        }

        const dateClash = await tx.booking.findFirst({
          where: {
            id: { not: bookingId },
            property_id: stillPending.property_id,
            status: 'confirmed',
            check_in: { lt: stillPending.check_out },
            check_out: { gt: stillPending.check_in },
          },
          select: { id: true },
        });
        if (dateClash) {
          throw new BadRequestException('These dates have just been booked by someone else');
        }

        await tx.transaction.create({ data: transactionData });
      });
    }

    // Initialize payment with Paystack only after the rental application is locked.
    let paystackResponse: PaystackInitializeResponse;
    try {
      const response = await axios.post<PaystackInitializeResponse>(
        `${this.paystackBaseUrl}/transaction/initialize`,
        {
          email: user.email,
          amount: amountInKobo,
          reference,
          currency: currencyToCharge,
          callback_url: dto.callback_url,
          metadata: {
            user_id: userId,
            property_id: rentalPropertyId ?? bookingPropertyId ?? dto.property_id,
            payment_type: dto.type,
            rental_application_id: rentalApplicationId,
            booking_id: bookingId,
            full_name: `${user.first_name} ${user.last_name}`,
          },
        },
        { headers: this.paystackHeaders },
      );
      paystackResponse = response.data;
    } catch (error) {
      if (rentalApplicationId) {
        await this.prisma.$transaction(async (tx) => {
          await tx.transaction.updateMany({
            where: { reference, status: TransactionStatus.Pending },
            data: { status: TransactionStatus.Failed },
          });
          await tx.rentalApplication.updateMany({
            where: { id: rentalApplicationId, status: 'payment_pending' },
            data: { status: 'approved' },
          });
        });
      }
      if (bookingId) {
        await this.prisma.transaction.updateMany({
          where: { reference, status: TransactionStatus.Pending },
          data: { status: TransactionStatus.Failed },
        });
      }
      this.handlePaystackError(error, 'Payment initialization failed');
    }

    if (!paystackResponse.status) {
      if (rentalApplicationId) {
        await this.prisma.$transaction(async (tx) => {
          await tx.transaction.updateMany({
            where: { reference, status: TransactionStatus.Pending },
            data: { status: TransactionStatus.Failed },
          });
          await tx.rentalApplication.updateMany({
            where: { id: rentalApplicationId, status: 'payment_pending' },
            data: { status: 'approved' },
          });
        });
      }
      if (bookingId) {
        await this.prisma.transaction.updateMany({
          where: { reference, status: TransactionStatus.Pending },
          data: { status: TransactionStatus.Failed },
        });
      }
      throw new BadRequestException('Payment initialization failed');
    }

    if (rentalApplicationId || bookingId) {
      // The reference and pending transaction already exist. Access code metadata
      // is optional; do not turn a successful Paystack initialization into a
      // failed HTTP response if this non-essential metadata write is unavailable.
      try {
        await this.prisma.transaction.update({
          where: { reference },
          data: {
            metadata: {
              ...transactionData.metadata,
              paystack_access_code: paystackResponse.data.access_code,
            },
          },
        });
      } catch (error) {
        this.logger.warn(`Could not persist optional Paystack access-code metadata for ${reference}: ${String(error)}`);
      }
    } else {
      await this.prisma.transaction.create({
        data: {
          ...transactionData,
          metadata: {
            ...transactionData.metadata,
            paystack_access_code: paystackResponse.data.access_code,
          },
        },
      });
    }

    this.logger.log(
      `Payment initialized: ${reference} for user ${userId}`,
    );

    return {
      message: 'Payment initialized successfully',
      authorization_url: paystackResponse.data.authorization_url,
      access_code: paystackResponse.data.access_code,
      reference,
    };
  }

  private asRecord(value: unknown): Prisma.InputJsonObject {
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Prisma.InputJsonObject)
      : {};
  }

  /**
   * A rent charge succeeded at Paystack but could not be applied to the rental
   * (usually because another tenant secured the property first). The transaction
   * is parked as `disputed`. With `autoRefund` a full Paystack refund is requested;
   * otherwise it is left for a human to review.
   */
  private async flagLateRentPaymentForReconciliation(
    reference: string,
    reason: string,
    options: { autoRefund: boolean } = { autoRefund: true },
  ) {
    const current = await this.prisma.transaction.findUnique({
      where: { reference },
      select: { metadata: true },
    });

    await this.prisma.transaction.updateMany({
      where: { reference, status: TransactionStatus.Pending },
      data: {
        status: TransactionStatus.Disputed,
        disputed_at: new Date(),
        metadata: {
          ...this.asRecord(current?.metadata),
          payment_exception: reason,
          requires_manual_refund_review: !options.autoRefund,
        },
      },
    });

    if (!options.autoRefund) {
      this.logger.error(`Rent payment ${reference} needs manual review: ${reason}`);
      return;
    }

    this.logger.error(`Rent payment ${reference} requires an automatic refund: ${reason}`);
    await this.initiateAutomaticRentRefund(reference, reason);
  }

  /**
   * Requests a full Paystack refund for a successful rent charge that lost the
   * property-availability race. The database claim prevents duplicate refund
   * requests from simultaneous verify/webhook processing. The transaction is
   * only marked refunded after Paystack confirms refund.processed.
   */
  private async initiateAutomaticRentRefund(reference: string, reason: string) {
    const originalTransaction = await this.prisma.transaction.findUnique({ where: { reference } });
    if (!originalTransaction || !originalTransaction.rental_application_id) {
      return { initiated: false, reason: 'rental_transaction_not_found' };
    }

    const claim = await this.prisma.transaction.updateMany({
      where: {
        reference,
        status: TransactionStatus.Disputed,
        refund_status: null,
      },
      data: {
        refund_status: 'initiating',
        refund_requested_at: new Date(),
        refund_failure_reason: null,
        refund_attempts: { increment: 1 },
      },
    });

    if (claim.count !== 1) {
      this.logger.warn(`Automatic refund already claimed or not eligible for ${reference}`);
      return { initiated: false, reason: 'already_claimed_or_not_eligible' };
    }

    return this.submitRentRefund(originalTransaction, reason, false);
  }

  /**
   * Retries a refund that never reached Paystack: either the request failed
   * (`failed_to_initiate`) or the process died after claiming it (`initiating`
   * for longer than RENT_REFUND_STALE_AFTER_MS). Before creating a new refund it
   * asks Paystack whether one already exists, so a crash after Paystack accepted
   * the request can never produce a second refund.
   */
  async retryAutomaticRentRefund(reference: string) {
    const staleBefore = new Date(Date.now() - RENT_REFUND_STALE_AFTER_MS);

    const claim = await this.prisma.transaction.updateMany({
      where: {
        reference,
        status: TransactionStatus.Disputed,
        rental_application_id: { not: null },
        refund_attempts: { lt: RENT_REFUND_MAX_ATTEMPTS },
        OR: [
          { refund_status: 'failed_to_initiate' },
          { refund_status: 'initiating', refund_requested_at: { lt: staleBefore } },
        ],
      },
      data: {
        refund_status: 'initiating',
        refund_requested_at: new Date(),
        refund_failure_reason: null,
        refund_attempts: { increment: 1 },
      },
    });

    if (claim.count !== 1) {
      return { retried: false, reason: 'not_eligible' };
    }

    const transaction = await this.prisma.transaction.findUnique({ where: { reference } });
    if (!transaction) {
      return { retried: false, reason: 'transaction_not_found' };
    }

    const reason = String(
      this.asRecord(transaction.metadata)['payment_exception'] ?? 'Retry of automatic rent refund',
    );
    const result = await this.submitRentRefund(transaction, reason, true);
    return { retried: true, ...result };
  }

  /**
   * Lists refunds for the original Paystack transaction. Paystack's List Refunds
   * endpoint filters by its numeric transaction id, not our local reference.
   * If older metadata lacks that id, verify the original reference first and
   * persist the Paystack id before querying the refund list.
   */
  private async findExistingPaystackRefund(reference: string) {
    try {
      const localTransaction = await this.prisma.transaction.findUnique({ where: { reference } });
      if (!localTransaction) throw new Error('Local transaction not found');

      const localMetadata = this.asRecord(localTransaction.metadata);
      const storedPaystackId = Number(localMetadata.paystack_transaction_id);
      let paystackTransactionId: number | undefined =
        Number.isSafeInteger(storedPaystackId) && storedPaystackId > 0
          ? storedPaystackId
          : undefined;

      if (paystackTransactionId === undefined) {
        const verification = await axios.get<PaystackVerifyResponse>(
          `${this.paystackBaseUrl}/transaction/verify/${reference}`,
          { headers: this.paystackHeaders, timeout: 30000 },
        );
        const verified = verification.data?.data;
        if (
          !verification.data?.status ||
          verified?.reference !== reference ||
          String(verified?.status).toLowerCase() !== 'success' ||
          Number(verified?.amount) !== Math.round(Number(localTransaction.amount) * 100) ||
          String(verified?.currency).toUpperCase() !== String(localTransaction.currency).toUpperCase() ||
          !Number.isSafeInteger(Number(verified?.id))
        ) {
          throw new Error('Could not resolve the Paystack transaction id for refund lookup');
        }
        paystackTransactionId = Number(verified.id);
        await this.prisma.transaction.update({
          where: { reference },
          data: {
            metadata: { ...localMetadata, paystack_transaction_id: paystackTransactionId },
          },
        });
      }

      const transactionId = String(paystackTransactionId);
      const response = await axios.get(`${this.paystackBaseUrl}/refund`, {
        headers: this.paystackHeaders,
        params: { transaction: transactionId, perPage: 100, page: 1 },
        timeout: 30000,
      });
      if (!response.data?.status || !Array.isArray(response.data?.data)) {
        throw new Error('Paystack returned an invalid refund lookup response');
      }

      const refunds = response.data.data.filter((refund: any) => {
        const refundedTransaction = refund?.transaction?.id ?? refund?.transaction;
        return String(refundedTransaction) === transactionId;
      });
      if (refunds.length === 0 && response.data.data.length > 0) {
        throw new Error('Paystack refund lookup returned records whose transaction could not be confirmed');
      }
      if (refunds.length === 0) return null;

      // Include failed refunds. A failed Paystack refund is a manual-review
      // state; silently ignoring it and creating another refund is unsafe.
      refunds.sort((a: any, b: any) => {
        const aTime = new Date(a?.updatedAt ?? a?.createdAt ?? 0).getTime();
        const bTime = new Date(b?.updatedAt ?? b?.createdAt ?? 0).getTime();
        return bTime - aTime;
      });
      return refunds[0];
    } catch (error) {
      this.logger.warn(`Could not list existing Paystack refunds for ${reference}: ${String(error)}`);
      // Fail closed. Creating a new refund when lookup is unavailable could
      // double-refund a charge if Paystack accepted the earlier request.
      throw new Error(`Could not confirm whether Paystack already has a refund for ${reference}`);
    }
  }

  private async submitRentRefund(original: any, reason: string, lookupExisting: boolean) {
    const reference: string = original.reference;

    try {
      let refund = lookupExisting ? await this.findExistingPaystackRefund(reference) : null;

      if (!refund) {
        const response = await axios.post(
          `${this.paystackBaseUrl}/refund`,
          {
            transaction: reference,
            amount: Math.round(Number(original.amount) * 100),
            currency: String(original.currency ?? 'NGN').toUpperCase(),
            customer_note: 'Refund for rental payment: the property was secured by another applicant before this payment was confirmed.',
            merchant_note: `Automatic full refund for competing rental payment ${reference}. ${reason}`,
          },
          { headers: this.paystackHeaders, timeout: 30000 },
        );

        if (!response.data?.status || !response.data?.data) {
          throw new Error(response.data?.message ?? 'Paystack did not accept the refund request');
        }
        refund = response.data.data;
      }

      const refundStatus = String(refund.status ?? 'pending').toLowerCase();
      const processed = refundStatus === 'processed';
      const failed = refundStatus === 'failed' || refundStatus === 'needs-attention';
      const latestTransaction = await this.prisma.transaction.findUnique({ where: { reference } });
      const metadataBase = this.asRecord(latestTransaction?.metadata ?? original.metadata);

      await this.prisma.transaction.update({
        where: { reference },
        data: {
          refund_status: refundStatus,
          paystack_refund_id: refund.id != null ? String(refund.id) : null,
          refund_processed_at: processed ? (refund.refunded_at ? new Date(refund.refunded_at) : new Date()) : null,
          refund_failure_reason: failed ? `Paystack refund status: ${refundStatus}` : null,
          status: processed ? TransactionStatus.Refunded : TransactionStatus.Disputed,
          metadata: {
            ...metadataBase,
            automatic_refund: {
              status: refundStatus,
              refund_id: refund.id ?? null,
              refund_reference: refund.refund_reference ?? null,
              expected_at: refund.expected_at ?? null,
              customer_note: 'A refund has been requested from Paystack. The final status will be confirmed by webhook.',
            },
            requires_manual_refund_review: failed,
            payment_exception: reason,
          },
        },
      });

      this.logger.log(`Automatic Paystack refund ${refundStatus} for ${reference}`);
      return { initiated: true, status: refundStatus, refundId: refund.id ?? null };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const latestTransaction = await this.prisma.transaction.findUnique({ where: { reference } });
      const metadataBase = this.asRecord(latestTransaction?.metadata ?? original.metadata);
      await this.prisma.transaction.update({
        where: { reference },
        data: {
          refund_status: 'failed_to_initiate',
          refund_failure_reason: message.slice(0, 1000),
          metadata: {
            ...metadataBase,
            automatic_refund: { status: 'failed_to_initiate', failure_reason: message.slice(0, 1000) },
            payment_exception: reason,
            requires_manual_refund_review: true,
          },
        },
      });
      this.logger.error(`Could not initiate automatic Paystack refund for ${reference}: ${message}`);
      return { initiated: false, status: 'failed_to_initiate' };
    }
  }

  private async handleRefundWebhook(event: string, data: any) {
    const transactionReference = data?.transaction_reference ?? data?.reference;
    if (!transactionReference) {
      this.logger.warn(`Paystack ${event} webhook did not include a transaction reference`);
      return { message: 'Refund event missing transaction reference' };
    }

    const transaction = await this.prisma.transaction.findUnique({ where: { reference: transactionReference } });
    if (!transaction || !transaction.rental_application_id) {
      return { message: 'Refund transaction not found or not a rental payment' };
    }

    const statusByEvent: Record<string, string> = {
      'refund.pending': 'pending',
      'refund.processing': 'processing',
      'refund.needs-attention': 'needs-attention',
      'refund.failed': 'failed',
      'refund.processed': 'processed',
    };
    const refundStatus = statusByEvent[event];
    if (!refundStatus) return { message: 'Unsupported refund event' };

    // Webhooks can arrive out of order; never move a finished refund backwards.
    if (transaction.refund_status === 'processed' && refundStatus !== 'processed') {
      return { message: 'Refund already processed; event ignored' };
    }

    // Record (do not throw on) a mismatch: a 4xx would make Paystack retry the
    // same event forever. Paystack refund webhook amounts are in minor units.
    const amount = Number(data.amount);
    const expectedMinor = Math.round(Number(transaction.amount) * 100);
    const amountMatches = Number.isFinite(amount) && amount === expectedMinor;
    const currencyMatches =
      typeof data.currency === 'string' &&
      data.currency.toUpperCase() === String(transaction.currency).toUpperCase();
    const eventStatusMatches = String(data.status ?? '').toLowerCase() === refundStatus;

    if (!amountMatches || !currencyMatches || !eventStatusMatches) {
      this.logger.error(
        `Refund webhook mismatch for ${transactionReference}: expected ${expectedMinor} ${transaction.currency}, received ${data.amount} ${data.currency}`,
      );
      await this.prisma.transaction.update({
        where: { reference: transactionReference },
        data: {
          refund_failure_reason: 'Refund webhook amount/currency did not match the original transaction',
          metadata: {
            ...this.asRecord(transaction.metadata),
            requires_manual_refund_review: true,
            refund_webhook_mismatch: {
              event,
              amount: data.amount ?? null,
              currency: data.currency ?? null,
            },
          },
        },
      });
      return { message: 'Refund event recorded for manual review' };
    }

    const processed = refundStatus === 'processed';
    const failed = refundStatus === 'failed' || refundStatus === 'needs-attention';
    await this.prisma.transaction.update({
      where: { reference: transactionReference },
      data: {
        refund_status: refundStatus,
        paystack_refund_id: data.id != null ? String(data.id) : transaction.paystack_refund_id,
        refund_processed_at: processed ? (data.refunded_at ? new Date(data.refunded_at) : new Date()) : null,
        refund_failure_reason: failed ? `Paystack refund status: ${refundStatus}` : null,
        status: processed ? TransactionStatus.Refunded : TransactionStatus.Disputed,
        metadata: {
          ...this.asRecord(transaction.metadata),
          automatic_refund: {
            status: refundStatus,
            refund_reference: data.refund_reference ?? null,
            amount: data.amount ?? null,
            currency: data.currency ?? transaction.currency,
            expected_at: data.expected_at ?? null,
          },
          requires_manual_refund_review: failed,
        },
      },
    });

    return { message: `Refund status updated: ${refundStatus}`, status: refundStatus };
  }

  // ── VERIFY PAYMENT ──────────────────────────────────────────
  async verifyPayment(reference: string, requestingUserId?: string, requestingUserRole?: string) {
    const transaction = await this.prisma.transaction.findUnique({
      where: { reference },
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }
    if (requestingUserId && transaction.user_id !== requestingUserId && requestingUserRole !== 'admin') {
      throw new ForbiddenException('You are not authorized to verify this payment');
    }

    // Already verified — return early (idempotent).
    if (transaction.status === TransactionStatus.Disputed && transaction.rental_application_id) {
      return {
        message: transaction.refund_status
          ? 'The property was secured by another applicant. The automatic refund request is being tracked with Paystack.'
          : 'Your payment was received but could not be applied to this rental. Our team is reviewing it and will contact you.',
        status: transaction.status,
        reference,
        amount: transaction.amount,
        refund_status: transaction.refund_status ?? null,
      };
    }

    if (transaction.status === TransactionStatus.Refunded && transaction.rental_application_id) {
      return {
        message: 'The rental payment was refunded by Paystack.',
        status: TransactionStatus.Disputed,
        reference,
        amount: transaction.amount,
        refund_status: transaction.refund_status ?? 'processed',
      };
    }

    if (
      transaction.status === TransactionStatus.InEscrow ||
      transaction.status === TransactionStatus.Completed
    ) {
      return {
        message: 'Payment already verified',
        status: transaction.status,
        reference,
        amount: transaction.amount,
      };
    }

    // Verify with Paystack.
    let paystackResponse: PaystackVerifyResponse;

    try {
      const response = await axios.get<PaystackVerifyResponse>(
        `${this.paystackBaseUrl}/transaction/verify/${reference}`,
        {
          headers: this.paystackHeaders,
        },
      );

      paystackResponse = response.data;
    } catch (error) {
      this.handlePaystackError(
        error,
        'Payment verification failed',
      );
    }

    if (!paystackResponse.status) {
      throw new BadRequestException(
        'Payment verification failed',
      );
    }

    const paystackData = paystackResponse.data;
    if (paystackData.reference !== reference) {
      throw new BadRequestException('Paystack returned a different payment reference');
    }

    if (paystackData.status === 'success') {
      // Verify that Paystack's amount and currency match our
      // backend's transaction record before creating escrow.
      const expectedAmountInKobo = Math.round(
        Number(transaction.amount) * 100,
      );

      if (
        paystackData.amount !== expectedAmountInKobo ||
        paystackData.currency.toUpperCase() !==
          transaction.currency.toUpperCase()
      ) {
        this.logger.error(
          `Amount mismatch for ${reference}: expected ${expectedAmountInKobo} ${transaction.currency}, got ${paystackData.amount} ${paystackData.currency}`,
        );

        throw new BadRequestException(
          'Payment amount or currency does not match',
        );
      }

      if (transaction.rental_application_id) {
        const application = await this.prisma.rentalApplication.findUnique({
          where: { id: transaction.rental_application_id },
        });
        if (
          !application ||
          application.applicant_id !== transaction.user_id ||
          Math.round(Number(application.listed_price.toString()) * 100) !== expectedAmountInKobo ||
          application.currency.toUpperCase() !== transaction.currency.toUpperCase()
        ) {
          throw new BadRequestException('Payment does not match the agreed rental price');
        }
      }

      // Set when a paid booking could not be confirmed and needs a human to look at it.
      let bookingNeedsReview = false;

      // Atomic database operations.
      try {
        await this.prisma.$transaction(async (tx) => {
        const transactionClaim = await tx.transaction.updateMany({
          where: { reference, status: TransactionStatus.Pending },
          data: {
            status: TransactionStatus.InEscrow,
            metadata: {
              ...this.asRecord(transaction.metadata),
              paystack_reference: reference,
              paystack_transaction_id: paystackData.id ?? null,
              paid_at: paystackData.paid_at,
              channel: paystackData.channel,
              gateway_response: paystackData.gateway_response,
              fees: paystackData.fees,
              customer_email: paystackData.customer.email,
            },
          },
        });
        if (transactionClaim.count !== 1) {
          throw new BadRequestException('This payment has already been processed');
        }

        if (transaction.rental_application_id) {
          if (!transaction.property_id) {
            throw new BadRequestException('Rental payment is missing its property reference');
          }
          // Always lock the property before the application row. Application
          // approval and checkout initialization use this same lock order.
          const propertyClaim = await tx.property.updateMany({
            where: { id: transaction.property_id, status: 'approved', availability_status: 'available' },
            data: { availability_status: 'rented' },
          });
          if (propertyClaim.count !== 1) {
            throw new RentClaimLostError('This property has already been rented by another applicant');
          }
          const applicationUpdate = await tx.rentalApplication.updateMany({
            where: {
              id: transaction.rental_application_id,
              applicant_id: transaction.user_id,
              status: { in: ['approved', 'payment_pending'] },
            },
            data: { status: 'paid', paid_at: paystackData.paid_at ? new Date(paystackData.paid_at) : new Date() },
          });
          if (applicationUpdate.count !== 1) {
            throw new RentClaimLostError('Rental application is no longer payable or has already been paid');
          }
          await tx.rentalApplication.updateMany({
            where: {
              property_id: transaction.property_id,
              id: { not: transaction.rental_application_id },
              status: { in: ['pending', 'approved', 'payment_pending'] },
            },
            data: {
              status: 'rejected',
              reviewed_at: new Date(),
              rejection_reason: 'The property has already been rented by another applicant.',
            },
          });
          await tx.propertyNegotiation.updateMany({
            where: { property_id: transaction.property_id, status: { in: ['open', 'agreed'] } },
            data: { status: 'closed' },
          });
        }

        // A paid booking becomes confirmed in the same database transaction as the escrow.
        if (transaction.booking_id && !(await this.confirmPaidBooking(tx, transaction))) {
          bookingNeedsReview = true;
        }

        // Idempotent escrow creation.
        const existingEscrow = await tx.escrow.findUnique({
          where: {
            transaction_id: transaction.id,
          },
        });

        if (!existingEscrow) {
          await tx.escrow.create({
            data: {
              transaction_id: transaction.id,
              status: 'held',
            },
          });
        }

        // Property purchases remove the listing from availability; rent payments set it to rented above.
        if (transaction.property_id && transaction.type === 'property_purchase') {
          await tx.property.update({
            where: {
              id: transaction.property_id,
            },
            data: {
              availability_status: 'unavailable',
            },
          });
        }
        });
      } catch (error) {
        if (transaction.rental_application_id && error instanceof BadRequestException && !error.message.includes('already been processed')) {
          const lostRace = error instanceof RentClaimLostError;
          await this.flagLateRentPaymentForReconciliation(reference, error.message, { autoRefund: lostRace });
          const flaggedTransaction = await this.prisma.transaction.findUnique({
            where: { reference },
          });
          return {
            message: lostRace
              ? 'Payment received, but another applicant secured the property first. The refund status is shown below.'
              : 'Payment received but could not be applied to the rental application. Our team has been notified.',
            status: TransactionStatus.Disputed,
            reference,
            amount: transaction.amount,
            refund_status: flaggedTransaction?.refund_status ?? null,
          };
        }
        throw error;
      }

      this.logger.log(
        `Payment verified and escrowed: ${reference}`,
      );

      if (bookingNeedsReview) {
        return {
          message:
            'Payment received, but the booking could not be confirmed automatically. Our team is reviewing it and will contact you.',
          status: TransactionStatus.Disputed,
          reference,
          amount: transaction.amount,
        };
      }

      return {
        message: 'Payment verified. Funds held in escrow.',
        status: TransactionStatus.InEscrow,
        reference,
        amount: transaction.amount,
      };
    }

    // A definitive Paystack failure releases the application for another attempt.
    // Pending/ongoing attempts remain locked so a second checkout cannot race them.
    const failedRentalApplicationId = transaction.rental_application_id;
    const normalizedPaystackStatus = String(paystackData.status).toLowerCase();
    if (
      failedRentalApplicationId &&
      ['failed', 'abandoned', 'reversed'].includes(normalizedPaystackStatus)
    ) {
      await this.prisma.$transaction(async (tx) => {
        await tx.transaction.updateMany({
          where: { reference, status: TransactionStatus.Pending },
          data: { status: TransactionStatus.Failed },
        });
        const otherPendingAttempts = await tx.transaction.count({
          where: {
            rental_application_id: failedRentalApplicationId,
            status: TransactionStatus.Pending,
          },
        });
        if (otherPendingAttempts === 0) {
          await tx.rentalApplication.updateMany({
            where: {
              id: failedRentalApplicationId,
              applicant_id: transaction.user_id,
              status: 'payment_pending',
            },
            data: { status: 'approved' },
          });
        }
      });
    }

    return {
      message: 'Payment not completed',
      status: paystackData.status,
      reference,
      amount: transaction.amount,
    };
  }

  /**
   * Confirms the booking that a successful payment was for.
   *
   * Runs INSIDE the payment's database transaction. If the booking can no longer
   * be confirmed (it was cancelled, or someone else confirmed overlapping dates
   * while this checkout was open) the money is already safely in escrow, so we
   * flag the transaction as disputed for staff to refund instead of failing and
   * leaving a paid transaction stuck in "pending".
   */
  private async confirmPaidBooking(
    tx: Prisma.TransactionClient,
    transaction: { id: string; booking_id: string | null; user_id: string; metadata: unknown },
  ): Promise<boolean> {
    const bookingId = transaction.booking_id;
    if (!bookingId) return true;

    const flag = async (reason: string) => {
      await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: TransactionStatus.Disputed,
          disputed_at: new Date(),
          metadata: { ...this.asRecord(transaction.metadata), booking_issue: reason },
        },
      });
      this.logger.warn(`Paid booking ${bookingId} needs review: ${reason}`);
      return false;
    };

    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      select: { id: true, user_id: true, property_id: true, check_in: true, check_out: true, status: true },
    });
    if (!booking || booking.user_id !== transaction.user_id) return flag('Booking not found for this payer');
    if (booking.status !== 'pending') return flag(`Booking was ${booking.status} when payment arrived`);

    const clash = await tx.booking.findFirst({
      where: {
        id: { not: booking.id },
        property_id: booking.property_id,
        status: 'confirmed',
        check_in: { lt: booking.check_out },
        check_out: { gt: booking.check_in },
      },
      select: { id: true },
    });
    if (clash) return flag('Dates were confirmed for another guest first');

    const confirmed = await tx.booking.updateMany({
      where: { id: booking.id, status: 'pending' },
      data: { status: 'confirmed' },
    });
    return confirmed.count === 1 ? true : flag('Booking could not be confirmed');
  }

  // ── PAYSTACK WEBHOOK ────────────────────────────────────────
  async handleWebhook(
    signature: string,
    payload: PaystackWebhookPayload,
  ) {
    // Verify webhook signature.
    const hash = crypto
      .createHmac('sha512', this.paystackSecret)
      .update(JSON.stringify(payload))
      .digest('hex');

    const expectedSignature = Buffer.from(hash, 'hex');
    const receivedSignature = Buffer.from(signature ?? '', 'hex');
    if (
      receivedSignature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(receivedSignature, expectedSignature)
    ) {
      this.logger.warn(
        'Invalid webhook signature received',
      );

      throw new BadRequestException(
        'Invalid webhook signature',
      );
    }

    const { event, data } = payload;

    if (event.startsWith('refund.')) {
      return this.handleRefundWebhook(event, data);
    }

    // Wallet money movements (deposits and withdrawals) are settled by the wallet module.
    if (this.wallet) {
      if (event.startsWith('transfer.')) {
        return this.wallet.handleTransferWebhook(event, data);
      }
      if (
        event === 'charge.success' &&
        typeof data?.reference === 'string' &&
        data.reference.startsWith(WALLET_DEPOSIT_REFERENCE_PREFIX)
      ) {
        return this.wallet.handleChargeWebhook(data);
      }
    }

    // Ignore unsupported events.
    if (event !== 'charge.success') {
      this.logger.log(
        `Webhook event ignored: ${event}`,
      );

      return {
        message: 'Event ignored',
      };
    }

    if (!data?.reference || String(data.status).toLowerCase() !== 'success') {
      throw new BadRequestException('Invalid successful-charge webhook payload');
    }

    const transaction = await this.prisma.transaction.findUnique({
      where: {
        reference: data.reference,
      },
    });

    if (!transaction) {
      this.logger.warn(
        `Webhook received for unknown reference: ${data.reference}`,
      );

      return {
        message: 'Transaction not found',
      };
    }

    if (transaction.status !== TransactionStatus.Pending) {
      this.logger.log(
        `Webhook skipped — transaction ${data.reference} already processed`,
      );

      return {
        message: 'Transaction already processed',
      };
    }

    // Validate the amount and currency before placing funds in escrow.
    const expectedAmountInMinorUnits = Math.round(
      Number(transaction.amount) * 100,
    );

    if (
      data.amount !== expectedAmountInMinorUnits ||
      String(data.currency).toUpperCase() !==
        String(transaction.currency).toUpperCase()
    ) {
      this.logger.error(
        `Webhook amount/currency mismatch for ${data.reference}: expected ${expectedAmountInMinorUnits} ${transaction.currency}, received ${data.amount} ${data.currency}`,
      );

      throw new BadRequestException(
        'Payment amount or currency does not match',
      );
    }

    if (transaction.rental_application_id) {
      const application = await this.prisma.rentalApplication.findUnique({
        where: { id: transaction.rental_application_id },
      });
      if (
        !application ||
        application.applicant_id !== transaction.user_id ||
        Math.round(Number(application.listed_price.toString()) * 100) !== expectedAmountInMinorUnits ||
        application.currency.toUpperCase() !== transaction.currency.toUpperCase()
      ) {
        throw new BadRequestException('Payment does not match the agreed rental price');
      }
    }

    // Set when a paid booking could not be confirmed and needs a human to look at it.
    let bookingNeedsReview = false;

    // Atomic database operations.
    try {
      await this.prisma.$transaction(async (tx) => {
      const transactionClaim = await tx.transaction.updateMany({
        where: { reference: data.reference, status: TransactionStatus.Pending },
        data: {
          status: TransactionStatus.InEscrow,
          metadata: {
            ...this.asRecord(transaction.metadata),
            paystack_reference: data.reference,
            paystack_transaction_id: data.id ?? null,
            paid_at: data.paid_at,
            channel: data.channel,
            gateway_response: data.gateway_response,
            fees: data.fees,
            customer_email: data.customer.email,
          },
        },
      });
      if (transactionClaim.count !== 1) {
        throw new BadRequestException('This payment has already been processed');
      }

      if (transaction.rental_application_id) {
        if (!transaction.property_id) {
          throw new BadRequestException('Rental payment is missing its property reference');
        }
        const propertyClaim = await tx.property.updateMany({
          where: { id: transaction.property_id, status: 'approved', availability_status: 'available' },
          data: { availability_status: 'rented' },
        });
        if (propertyClaim.count !== 1) {
          throw new RentClaimLostError('This property has already been rented by another applicant');
        }
        const applicationUpdate = await tx.rentalApplication.updateMany({
          where: {
            id: transaction.rental_application_id,
            applicant_id: transaction.user_id,
            status: { in: ['approved', 'payment_pending'] },
          },
          data: { status: 'paid', paid_at: data.paid_at ? new Date(data.paid_at) : new Date() },
        });
        if (applicationUpdate.count !== 1) {
          throw new RentClaimLostError('Rental application is no longer payable or has already been paid');
        }
        await tx.rentalApplication.updateMany({
          where: {
            property_id: transaction.property_id,
            id: { not: transaction.rental_application_id },
            status: { in: ['pending', 'approved', 'payment_pending'] },
          },
          data: {
            status: 'rejected',
            reviewed_at: new Date(),
            rejection_reason: 'The property has already been rented by another applicant.',
          },
        });
        await tx.propertyNegotiation.updateMany({
          where: { property_id: transaction.property_id, status: { in: ['open', 'agreed'] } },
          data: { status: 'closed' },
        });
      }

      // A paid booking becomes confirmed in the same database transaction as the escrow.
      if (transaction.booking_id && !(await this.confirmPaidBooking(tx, transaction))) {
        bookingNeedsReview = true;
      }

      // Idempotent escrow creation.
      const existingEscrow = await tx.escrow.findUnique({
        where: {
          transaction_id: transaction.id,
        },
      });

      if (!existingEscrow) {
        await tx.escrow.create({
          data: {
            transaction_id: transaction.id,
            status: 'held',
          },
        });
      }

      // Property purchases remove the listing from availability; rent payments set it to rented above.
      if (transaction.property_id && transaction.type === 'property_purchase') {
        await tx.property.update({
          where: {
            id: transaction.property_id,
          },
          data: {
            availability_status: 'unavailable',
          },
        });
      }
      });
    } catch (error) {
      if (transaction.rental_application_id && error instanceof BadRequestException && !error.message.includes('already been processed')) {
        // Acknowledge with 200: a 4xx makes Paystack retry the same event for days.
        // The conflict is recorded on the transaction and handled by the refund flow.
        const lostRace = error instanceof RentClaimLostError;
        await this.flagLateRentPaymentForReconciliation(data.reference, error.message, { autoRefund: lostRace });
        return {
          message: lostRace
            ? 'Payment received after the property was secured by another applicant; automatic refund requested'
            : 'Payment received but could not be applied to the rental application; flagged for manual review',
        };
      }
      throw error;
    }

    this.logger.log(
      `Webhook processed successfully: ${data.reference}`,
    );

    return {
      message: 'Webhook processed',
    };
  }

  // ── PAYMENT SUMMARY (Admin) ─────────────────────────────────
  async getPaymentSummary() {
    const [
      totalTransactions,
      totalCompleted,
      totalPending,
      totalInEscrow,
      totalDisputed,
      totalFailed,
      totalRefunded,
    ] = await Promise.all([
      this.prisma.transaction.count(),

      this.prisma.transaction.count({
        where: {
          status: TransactionStatus.Completed,
        },
      }),

      this.prisma.transaction.count({
        where: {
          status: TransactionStatus.Pending,
        },
      }),

      this.prisma.transaction.count({
        where: {
          status: TransactionStatus.InEscrow,
        },
      }),

      this.prisma.transaction.count({
        where: {
          status: TransactionStatus.Disputed,
        },
      }),

      this.prisma.transaction.count({
        where: {
          status: TransactionStatus.Failed,
        },
      }),

      this.prisma.transaction.count({
        where: {
          status: TransactionStatus.Refunded,
        },
      }),
    ]);

    return {
      total_transactions: totalTransactions,
      completed: totalCompleted,
      pending: totalPending,
      in_escrow: totalInEscrow,
      disputed: totalDisputed,
      failed: totalFailed,
      refunded: totalRefunded,
    };
  }
}