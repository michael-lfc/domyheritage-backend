import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from './wallet.service';
import { PayWithWalletDto } from './dto/pay-with-wallet.dto';

/**
 * Pays rent or a booking straight from the user's wallet (the "Digital Wallet"
 * option on the Stitch rent-payment screen).
 *
 * Think of it as paying with a prepaid card instead of the card checkout page:
 * everything that normally happens AFTER Paystack confirms a payment (the
 * property is reserved, the application is marked paid, the money is held in
 * escrow) happens here in one all-or-nothing database transaction together with
 * the wallet debit. If any step fails, nothing is charged.
 *
 * The validation rules mirror PaymentService.initializePayment on purpose.
 */
@Injectable()
export class WalletPaymentService {
  private readonly logger = new Logger(WalletPaymentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
  ) {}

  async pay(userId: string, dto: PayWithWalletDto) {
    return dto.type === 'rent_payment' ? this.payRent(userId, dto) : this.payBooking(userId, dto);
  }

  private newReference(): string {
    return `DMH-WAL-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  }

  // ── RENT ────────────────────────────────────────────────────

  private async payRent(userId: string, dto: PayWithWalletDto) {
    if (!dto.rental_application_id) {
      throw new BadRequestException('rental_application_id is required for a rent payment');
    }

    const application = await this.prisma.rentalApplication.findUnique({
      where: { id: dto.rental_application_id },
      include: { property: { select: { status: true, availability_status: true } } },
    });
    if (!application) throw new NotFoundException('Rental application not found');
    if (application.applicant_id !== userId) {
      throw new BadRequestException('You are not authorized to pay for this rental application');
    }
    if (application.status !== 'approved') {
      throw new BadRequestException(
        application.status === 'payment_pending'
          ? 'A card payment is already in progress for this application'
          : 'Landlord approval is required before rent payment',
      );
    }
    if (application.property.status !== 'approved' || application.property.availability_status !== 'available') {
      throw new BadRequestException('The property is no longer available for rent');
    }

    // The price agreed on the application is the only price that counts.
    const amount = new Prisma.Decimal(application.listed_price.toString()).toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);
    const currency = String(application.currency ?? 'NGN').toUpperCase();
    if (amount.lte(0)) throw new InternalServerErrorException('Rental application has an invalid approved price');

    const pending = await this.prisma.transaction.findFirst({
      where: { rental_application_id: application.id, status: 'pending' },
      select: { reference: true },
    });
    if (pending) {
      throw new BadRequestException(
        `A payment attempt is already pending. Verify reference ${pending.reference} before paying again.`,
      );
    }

    const reference = this.newReference();
    const paidAt = new Date();

    const balance = await this.prisma.$transaction(async (tx) => {
      const propertyClaim = await tx.property.updateMany({
        where: { id: application.property_id, status: 'approved', availability_status: 'available' },
        data: { availability_status: 'rented' },
      });
      if (propertyClaim.count !== 1) {
        throw new BadRequestException('This property has already been rented by another applicant');
      }

      const applicationClaim = await tx.rentalApplication.updateMany({
        where: { id: application.id, applicant_id: userId, status: 'approved' },
        data: { status: 'paid', paid_at: paidAt },
      });
      if (applicationClaim.count !== 1) {
        throw new BadRequestException('Rental application is no longer payable or has already been paid');
      }

      await tx.rentalApplication.updateMany({
        where: {
          property_id: application.property_id,
          id: { not: application.id },
          status: { in: ['pending', 'approved', 'payment_pending'] },
        },
        data: {
          status: 'rejected',
          reviewed_at: paidAt,
          rejection_reason: 'The property has already been rented by another applicant.',
        },
      });
      await tx.propertyNegotiation.updateMany({
        where: { property_id: application.property_id, status: { in: ['open', 'agreed'] } },
        data: { status: 'closed' },
      });

      const newBalance = await this.wallet.debitForPayment(tx, {
        userId,
        currency,
        amount,
        reference,
        description: 'Rent payment',
        metadata: { rental_application_id: application.id },
      });

      const transaction = await tx.transaction.create({
        data: {
          reference,
          amount: amount.toString(),
          currency,
          status: 'in_escrow',
          type: 'rent_payment',
          user_id: userId,
          property_id: application.property_id,
          rental_application_id: application.id,
          metadata: { payment_type: 'rent_payment', payment_method: 'wallet', rental_application_id: application.id },
        },
      });
      await tx.escrow.create({ data: { transaction_id: transaction.id, status: 'held' } });
      return newBalance;
    });

    this.logger.log(`Rent paid from wallet: ${reference}`);
    return this.result(reference, amount, currency, balance, 'Rent paid from your wallet. Funds are held in escrow.');
  }

  // ── BOOKING ─────────────────────────────────────────────────

  private async payBooking(userId: string, dto: PayWithWalletDto) {
    if (!dto.booking_id) throw new BadRequestException('booking_id is required for a booking payment');

    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.booking_id },
      include: { property: { select: { status: true, is_shortlet: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.user_id !== userId) throw new BadRequestException('You are not authorized to pay for this booking');
    if (booking.status !== 'pending') throw new BadRequestException('Only pending bookings can be paid for');
    if (booking.property.status !== 'approved' || !booking.property.is_shortlet) {
      throw new BadRequestException('This property is no longer available for booking');
    }

    const amount = new Prisma.Decimal(booking.total_amount.toString()).toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);
    const currency = String(booking.currency ?? 'NGN').toUpperCase();
    if (amount.lte(0)) throw new InternalServerErrorException('Booking has an invalid total');

    const reference = this.newReference();

    const balance = await this.prisma.$transaction(async (tx) => {
      // Lock the booking row so two simultaneous payments for it queue up instead of both succeeding.
      await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${booking.id}::uuid FOR UPDATE`;

      const current = await tx.booking.findFirst({
        where: { id: booking.id, user_id: userId, status: 'pending' },
        select: { id: true, property_id: true, check_in: true, check_out: true },
      });
      if (!current) throw new BadRequestException('Only pending bookings can be paid for');

      const existing = await tx.transaction.findFirst({
        where: { booking_id: booking.id, status: { in: ['pending', 'in_escrow', 'completed'] } },
        select: { reference: true, status: true },
      });
      if (existing) {
        throw new BadRequestException(
          existing.status === 'pending'
            ? `A payment attempt is already pending. Verify reference ${existing.reference} before paying again.`
            : 'This booking has already been paid for',
        );
      }

      const clash = await tx.booking.findFirst({
        where: {
          id: { not: booking.id },
          property_id: current.property_id,
          status: 'confirmed',
          check_in: { lt: current.check_out },
          check_out: { gt: current.check_in },
        },
        select: { id: true },
      });
      if (clash) throw new BadRequestException('These dates have just been booked by someone else');

      // Wallet payments are settled on the spot, so unlike a card checkout we can
      // refuse BEFORE charging instead of having to flag a paid booking for review.
      const newBalance = await this.wallet.debitForPayment(tx, {
        userId,
        currency,
        amount,
        reference,
        description: 'Booking payment',
        metadata: { booking_id: booking.id },
      });

      const transaction = await tx.transaction.create({
        data: {
          reference,
          amount: amount.toString(),
          currency,
          status: 'in_escrow',
          type: 'booking_payment',
          user_id: userId,
          property_id: booking.property_id,
          booking_id: booking.id,
          metadata: { payment_type: 'booking_payment', payment_method: 'wallet', booking_id: booking.id },
        },
      });
      await tx.escrow.create({ data: { transaction_id: transaction.id, status: 'held' } });
      await tx.booking.update({ where: { id: booking.id }, data: { status: 'confirmed' } });
      return newBalance;
    });

    this.logger.log(`Booking paid from wallet: ${reference}`);
    return this.result(reference, amount, currency, balance, 'Booking paid from your wallet and confirmed.');
  }

  private result(reference: string, amount: Prisma.Decimal, currency: string, balance: Prisma.Decimal, message: string) {
    return {
      message,
      status: 'in_escrow',
      reference,
      amount: amount.toFixed(2),
      currency,
      payment_method: 'wallet',
      wallet_balance: balance.toFixed(2),
    };
  }
}