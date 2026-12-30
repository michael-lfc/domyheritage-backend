import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';

/**
 * How long an unpaid ("pending") booking keeps its dates reserved.
 * After this the dates open up again, so one abandoned checkout cannot
 * block a property forever. A payment that arrives late is still honoured
 * if the dates are free (see PaymentService.confirmPaidBooking).
 */
export const PENDING_BOOKING_HOLD_MINUTES = 30;

/** Bookings that currently block their dates: paid ones, plus unpaid ones still inside the hold window. */
function blockingBookingFilter(now = new Date()) {
  const holdCutoff = new Date(now.getTime() - PENDING_BOOKING_HOLD_MINUTES * 60 * 1000);
  return {
    OR: [
      { status: 'confirmed' as const },
      { status: 'pending' as const, created_at: { gt: holdCutoff } },
    ],
  };
}

@Injectable()
export class BookingService {
  constructor(private prisma: PrismaService) {}

  // ── CREATE BOOKING ──────────────────────────────────────────
  async createBooking(userId: string, dto: CreateBookingDto) {
    // Validate property exists and is shortlet
    const property = await this.prisma.property.findUnique({
      where: { id: dto.property_id },
    });

    if (!property) throw new NotFoundException('Property not found');

    if (property.user_id === userId || property.landlord_id === userId) {
      throw new BadRequestException('You cannot book your own property');
    }

    if (!property.is_shortlet) {
      throw new BadRequestException('This property is not available for shortlet booking');
    }

    if (property.status !== 'approved') {
      throw new BadRequestException('Property is not available for booking');
    }

    if (property.availability_status !== 'available') {
      throw new BadRequestException('Property is currently unavailable');
    }

    // Validate dates
    const checkIn = new Date(dto.check_in);
    const checkOut = new Date(dto.check_out);
    // Compare whole days: a guest may check in today.
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    if (checkIn < startOfToday) {
      throw new BadRequestException('Check-in date cannot be in the past');
    }

    if (checkOut <= checkIn) {
      throw new BadRequestException('Check-out date must be after check-in date');
    }

    // Check for conflicting bookings
    // Strict comparisons: one guest checking out on the day another checks in is fine.
    const conflictingBooking = await this.prisma.booking.findFirst({
      where: {
        property_id: dto.property_id,
        ...blockingBookingFilter(),
        check_in: { lt: checkOut },
        check_out: { gt: checkIn },
      },
    });

    if (conflictingBooking) {
      throw new BadRequestException(
        'Property is already booked for the selected dates',
      );
    }

    // Calculate total amount
    const nights = Math.ceil(
      (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (!property.shortlet_price_per_night) {
      throw new BadRequestException('Property shortlet price not set');
    }

    const totalAmount = Number(property.shortlet_price_per_night) * nights;

    // Create booking
    const booking = await this.prisma.booking.create({
      data: {
        user_id: userId,
        property_id: dto.property_id,
        check_in: checkIn,
        check_out: checkOut,
        guests: dto.guests ?? 1,
        total_amount: totalAmount.toString(),
        notes: dto.notes ?? null,
        status: 'pending',
      },
      include: {
        property: {
          select: {
            id: true,
            property_title: true,
            address: true,
            city: true,
            state: true,
            shortlet_price_per_night: true,
            images: {
              where: { is_primary: true },
              take: 1,
            },
          },
        },
      },
    });

    return {
      message: 'Booking created successfully. Proceed to payment.',
      payment: {
        type: 'booking_payment',
        booking_id: booking.id,
        hold_expires_at: new Date(booking.created_at.getTime() + PENDING_BOOKING_HOLD_MINUTES * 60 * 1000),
      },
      booking: {
        ...booking,
        nights,
        total_amount: totalAmount,
        price_per_night: property.shortlet_price_per_night,
      },
    };
  }

  // ── GET MY BOOKINGS ─────────────────────────────────────────
  async getMyBookings(userId: string) {
    const bookings = await this.prisma.booking.findMany({
      where: { user_id: userId },
      include: {
        property: {
          select: {
            id: true,
            property_title: true,
            address: true,
            city: true,
            state: true,
            shortlet_price_per_night: true,
            images: {
              where: { is_primary: true },
              take: 1,
            },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return bookings;
  }

  // ── GET PROPERTY BOOKINGS ───────────────────────────────────
  async getPropertyBookings(propertyId: string, userId: string, userRole: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
    });
    if (!property) throw new NotFoundException('Property not found');

    // These rows contain guests' emails and phone numbers, so only the host or an admin may see them.
    if (userRole !== 'admin' && property.user_id !== userId && property.landlord_id !== userId) {
      throw new ForbiddenException('You are not authorized to view bookings for this property');
    }

    const bookings = await this.prisma.booking.findMany({
      where: { property_id: propertyId },
      include: {
        user: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
            phone: true,
          },
        },
      },
      orderBy: { check_in: 'asc' },
    });

    return bookings;
  }

  // ── UPDATE BOOKING STATUS ───────────────────────────────────
  // Who may do what:
  //   guest  -> cancel their own booking while it is still unpaid (pending)
  //   host   -> cancel, or mark a paid stay as completed
  //   admin  -> anything valid (including manual confirmation)
  // A booking becomes "confirmed" by PAYING for it, never by the guest asking for it.
  async updateBookingStatus(
    bookingId: string,
    status: string,
    userId: string,
    userRole: string,
  ) {
    if (!['confirmed', 'cancelled', 'completed'].includes(status)) {
      throw new BadRequestException('status must be one of: confirmed, cancelled, completed');
    }

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { property: { select: { user_id: true, landlord_id: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found');

    const isAdmin = userRole === 'admin';
    const isGuest = booking.user_id === userId;
    const isHost = booking.property.user_id === userId || booking.property.landlord_id === userId;
    if (!isAdmin && !isGuest && !isHost) {
      throw new ForbiddenException('You are not authorized to update this booking');
    }

    const allowedFrom: Record<string, string[]> = {
      confirmed: ['pending'],
      cancelled: ['pending', 'confirmed'],
      completed: ['confirmed'],
    };
    if (!allowedFrom[status].includes(booking.status)) {
      throw new BadRequestException(`A ${booking.status} booking cannot be marked ${status}`);
    }

    if (status === 'confirmed' && !isAdmin) {
      throw new ForbiddenException('A booking is confirmed automatically once it has been paid for');
    }
    if (status === 'completed' && !isAdmin && !isHost) {
      throw new ForbiddenException('Only the host can mark a stay as completed');
    }
    if (status === 'cancelled' && !isAdmin && !isHost && booking.status !== 'pending') {
      throw new ForbiddenException('A paid booking can only be cancelled by the host or support');
    }

    await this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: status as 'confirmed' | 'cancelled' | 'completed' },
    });

    // A cancelled booking that was already paid still has money in escrow; flag it so it is refunded.
    let refundRequired = false;
    if (status === 'cancelled') {
      const paid = await this.prisma.transaction.findFirst({
        where: { booking_id: bookingId, status: { in: ['in_escrow', 'completed'] } },
        select: { id: true },
      });
      refundRequired = !!paid;
    }

    return {
      message: `Booking ${status} successfully`,
      ...(refundRequired
        ? { refund_required: true, note: 'This booking was paid for. Support must refund it from escrow.' }
        : {}),
    };
  }

  // ── GET AVAILABLE DATES ─────────────────────────────────────
  async getAvailableDates(propertyId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
    });
    if (!property) throw new NotFoundException('Property not found');

    // Every booking that currently blocks dates in the next 90 days (including ones already under way)
    const today = new Date();
    const ninetyDaysLater = new Date();
    ninetyDaysLater.setDate(today.getDate() + 90);

    const bookings = await this.prisma.booking.findMany({
      where: {
        property_id: propertyId,
        ...blockingBookingFilter(today),
        check_out: { gt: today },
        check_in: { lt: ninetyDaysLater },
      },
      select: {
        check_in: true,
        check_out: true,
      },
    });

    return {
      property_id: propertyId,
      price_per_night: property.shortlet_price_per_night,
      booked_dates: bookings.map((b) => ({
        check_in: b.check_in,
        check_out: b.check_out,
      })),
    };
  }

  // ── ADMIN: GET ALL BOOKINGS ─────────────────────────────────
  async getAllBookings() {
    return this.prisma.booking.findMany({
      include: {
        user: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
          },
        },
        property: {
          select: {
            id: true,
            property_title: true,
            city: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }
}