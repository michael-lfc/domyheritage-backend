import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BookingService } from './booking.service';

describe('BookingService', () => {
  let prisma: any;
  let service: BookingService;

  const property = {
    id: 'prop-1', user_id: 'host-1', landlord_id: null, is_shortlet: true, status: 'approved',
    availability_status: 'available', shortlet_price_per_night: { toString: () => '50000' },
  };
  const future = (days: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  beforeEach(() => {
    prisma = {
      property: { findUnique: jest.fn().mockResolvedValue(property) },
      booking: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        create: jest.fn().mockImplementation(async ({ data }: any) => ({ id: 'b1', created_at: new Date(), ...data, property: {} })),
        update: jest.fn().mockResolvedValue({}),
      },
      transaction: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    service = new BookingService(prisma);
  });

  describe('createBooking', () => {
    it('prices the stay from the stored nightly rate and tells the client how to pay', async () => {
      const result = await service.createBooking('guest-1', { property_id: 'prop-1', check_in: future(3), check_out: future(6) });
      expect(result.booking.total_amount).toBe(150000);
      expect(result.payment).toMatchObject({ type: 'booking_payment', booking_id: 'b1' });
    });

    it('allows a same-day check-in', async () => {
      await expect(
        service.createBooking('guest-1', { property_id: 'prop-1', check_in: future(0), check_out: future(1) }),
      ).resolves.toBeDefined();
    });

    it('rejects past check-in dates', async () => {
      await expect(
        service.createBooking('guest-1', { property_id: 'prop-1', check_in: future(-2), check_out: future(1) }),
      ).rejects.toThrow('cannot be in the past');
    });

    it('stops hosts from booking their own property', async () => {
      await expect(
        service.createBooking('host-1', { property_id: 'prop-1', check_in: future(3), check_out: future(4) }),
      ).rejects.toThrow('your own property');
    });

    it('uses strict overlap so back-to-back stays are allowed, and ignores stale unpaid holds', async () => {
      await service.createBooking('guest-1', { property_id: 'prop-1', check_in: future(3), check_out: future(6) });
      const where = prisma.booking.findFirst.mock.calls[0][0].where;
      expect(where.check_in).toHaveProperty('lt');
      expect(where.check_out).toHaveProperty('gt');
      expect(where.check_in).not.toHaveProperty('lte');
      expect(where.OR).toEqual([
        { status: 'confirmed' },
        { status: 'pending', created_at: { gt: expect.any(Date) } },
      ]);
    });

    it('rejects dates that clash with an existing booking', async () => {
      prisma.booking.findFirst.mockResolvedValue({ id: 'other' });
      await expect(
        service.createBooking('guest-1', { property_id: 'prop-1', check_in: future(3), check_out: future(6) }),
      ).rejects.toThrow('already booked');
    });
  });

  describe('updateBookingStatus', () => {
    const booking = (status: string) => ({
      id: 'b1', user_id: 'guest-1', status, property: { user_id: 'host-1', landlord_id: null },
    });

    it('lets a guest cancel their own unpaid booking', async () => {
      prisma.booking.findUnique.mockResolvedValue(booking('pending'));
      await expect(service.updateBookingStatus('b1', 'cancelled', 'guest-1', 'user')).resolves.toMatchObject({
        message: 'Booking cancelled successfully',
      });
    });

    it('does NOT let a guest confirm their own booking without paying', async () => {
      prisma.booking.findUnique.mockResolvedValue(booking('pending'));
      await expect(service.updateBookingStatus('b1', 'confirmed', 'guest-1', 'user')).rejects.toThrow(ForbiddenException);
      expect(prisma.booking.update).not.toHaveBeenCalled();
    });

    it('does not let a guest cancel a paid booking directly', async () => {
      prisma.booking.findUnique.mockResolvedValue(booking('confirmed'));
      await expect(service.updateBookingStatus('b1', 'cancelled', 'guest-1', 'user')).rejects.toThrow(ForbiddenException);
    });

    it('lets the host complete a paid stay but not a guest', async () => {
      prisma.booking.findUnique.mockResolvedValue(booking('confirmed'));
      await expect(service.updateBookingStatus('b1', 'completed', 'guest-1', 'user')).rejects.toThrow(ForbiddenException);
      await expect(service.updateBookingStatus('b1', 'completed', 'host-1', 'landlord')).resolves.toBeDefined();
    });

    it('rejects strangers and invalid statuses', async () => {
      prisma.booking.findUnique.mockResolvedValue(booking('pending'));
      await expect(service.updateBookingStatus('b1', 'cancelled', 'stranger', 'user')).rejects.toThrow(ForbiddenException);
      await expect(service.updateBookingStatus('b1', 'banana', 'admin-1', 'admin')).rejects.toThrow(BadRequestException);
    });

    it('rejects impossible transitions', async () => {
      prisma.booking.findUnique.mockResolvedValue(booking('completed'));
      await expect(service.updateBookingStatus('b1', 'cancelled', 'admin-1', 'admin')).rejects.toThrow('cannot be marked');
    });

    it('tells staff a refund is needed when a paid booking is cancelled', async () => {
      prisma.booking.findUnique.mockResolvedValue(booking('confirmed'));
      prisma.transaction.findFirst.mockResolvedValue({ id: 't1' });
      const result: any = await service.updateBookingStatus('b1', 'cancelled', 'host-1', 'landlord');
      expect(result.refund_required).toBe(true);
    });
  });

  describe('getPropertyBookings', () => {
    it('only shows guest contact details to the host or an admin', async () => {
      await expect(service.getPropertyBookings('prop-1', 'stranger', 'user')).rejects.toThrow(ForbiddenException);
      await expect(service.getPropertyBookings('prop-1', 'host-1', 'landlord')).resolves.toEqual([]);
      await expect(service.getPropertyBookings('prop-1', 'admin-1', 'admin')).resolves.toEqual([]);
    });
  });
});