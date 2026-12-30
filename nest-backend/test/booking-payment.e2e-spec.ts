import { BadRequestException, ForbiddenException, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BookingModule } from '../src/booking/booking.module';
import { BookingService } from '../src/booking/booking.service';
import { RentalApplicationService } from '../src/booking/rental-application.service';
import { NegotiationService } from '../src/booking/negotiation.service';
import { PaymentModule } from '../src/payment/payment.module';
import { PaymentService } from '../src/payment/payment.service';
import { RentReconciliationService } from '../src/payment/rent-reconciliation.service';
import { WalletService } from '../src/wallet/wallet.service';
import { WalletPaymentService } from '../src/wallet/wallet-payment.service';
import { FxRateService } from '../src/wallet/fx-rate.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { asUser, createTestApp } from './helpers/create-test-app';

/**
 * The booking journey on the web: /properties -> /property-details -> book -> pay.
 */
describe('Booking and booking payment routes (e2e)', () => {
  let app: INestApplication;
  const propertyId = '2d0b6f58-0c0e-4a56-9d0e-6a6f2a2b3c01';
  const bookingId = '5e7b2c1a-8f3d-4b6e-9a10-1c2d3e4f5a6b';

  const booking = { createBooking: jest.fn(), getMyBookings: jest.fn(), getPropertyBookings: jest.fn(), updateBookingStatus: jest.fn(), getAvailableDates: jest.fn(), getAllBookings: jest.fn() };
  const payment = { initializePayment: jest.fn(), verifyPayment: jest.fn(), handleWebhook: jest.fn() };

  beforeAll(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    app = await createTestApp(
      Test.createTestingModule({
        imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), BookingModule, PaymentModule],
      })
        .overrideProvider(BookingService).useValue(booking)
        .overrideProvider(RentalApplicationService).useValue({})
        .overrideProvider(NegotiationService).useValue({})
        .overrideProvider(PaymentService).useValue(payment)
        .overrideProvider(RentReconciliationService).useValue({})
        .overrideProvider(WalletService).useValue({})
        .overrideProvider(WalletPaymentService).useValue({})
        .overrideProvider(FxRateService).useValue({})
        .overrideProvider(PrismaService).useValue({}),
    );
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());
  const api = () => request(app.getHttpServer());

  describe('POST /booking/create', () => {
    const body = { property_id: propertyId, check_in: '2027-01-10', check_out: '2027-01-13' };

    it('returns the booking plus the exact values the frontend needs to start payment', async () => {
      const created = {
        message: 'Booking created successfully. Proceed to payment.',
        payment: { type: 'booking_payment', booking_id: bookingId, hold_expires_at: '2027-01-01T10:30:00.000Z' },
        booking: { id: bookingId, status: 'pending', total_amount: 150000, currency: 'NGN' },
      };
      booking.createBooking.mockResolvedValue(created);

      const res = await api().post('/api/v1/booking/create').set(asUser('guest-1')).send(body).expect(201);

      expect(res.body).toEqual({ success: true, data: created });
      expect(booking.createBooking).toHaveBeenCalledWith('guest-1', body);
    });

    it('needs a login', async () => {
      await api().post('/api/v1/booking/create').send(body).expect(401);
    });

    it.each([
      [{ check_in: '2027-01-10', check_out: '2027-01-13' }, 'missing property'],
      [{ ...body, property_id: 'nope' }, 'invalid property id'],
      [{ ...body, check_in: 'tomorrow' }, 'invalid date'],
      [{ ...body, total_amount: 1 }, 'client-supplied total is not accepted'],
    ])('rejects %j (%s)', async (payload) => {
      await api().post('/api/v1/booking/create').set(asUser()).send(payload).expect(400);
      expect(booking.createBooking).not.toHaveBeenCalled();
    });

    it('shows a date clash as a 400 with the service message', async () => {
      booking.createBooking.mockRejectedValue(new BadRequestException('Property is already booked for the selected dates'));
      const res = await api().post('/api/v1/booking/create').set(asUser()).send(body).expect(400);
      expect(res.body).toMatchObject({ success: false, message: 'Property is already booked for the selected dates' });
    });
  });

  describe('PATCH /booking/:id/status', () => {
    it('forwards the caller identity so the service can enforce who may do what', async () => {
      booking.updateBookingStatus.mockResolvedValue({ message: 'Booking cancelled successfully' });
      await api().patch(`/api/v1/booking/${bookingId}/status?status=cancelled`).set(asUser('guest-1', 'user')).expect(200);
      expect(booking.updateBookingStatus).toHaveBeenCalledWith(bookingId, 'cancelled', 'guest-1', 'user');
    });

    it('returns 403 when the service refuses (a guest confirming their own booking)', async () => {
      booking.updateBookingStatus.mockRejectedValue(new ForbiddenException('A booking is confirmed automatically once it has been paid for'));
      const res = await api().patch(`/api/v1/booking/${bookingId}/status?status=confirmed`).set(asUser()).expect(403);
      expect(res.body.statusCode).toBe(403);
    });
  });

  it('GET /booking/property/:id passes the caller so only the host or an admin can read guest details', async () => {
    booking.getPropertyBookings.mockResolvedValue([]);
    await api().get(`/api/v1/booking/property/${propertyId}`).set(asUser('host-1', 'landlord')).expect(200);
    expect(booking.getPropertyBookings).toHaveBeenCalledWith(propertyId, 'host-1', 'landlord');

    booking.getPropertyBookings.mockRejectedValue(new ForbiddenException('You are not authorized to view bookings for this property'));
    await api().get(`/api/v1/booking/property/${propertyId}`).set(asUser('stranger')).expect(403);
  });

  describe('POST /payment/initialize-payment for a booking', () => {
    it('accepts booking_id and needs no amount', async () => {
      payment.initializePayment.mockResolvedValue({
        message: 'Payment initialized', authorization_url: 'https://checkout.paystack.com/x', access_code: 'x', reference: 'DMH-1-A',
      });
      const res = await api()
        .post('/api/v1/payment/initialize-payment')
        .set(asUser('guest-1'))
        .send({ type: 'booking_payment', booking_id: bookingId })
        .expect(201);
      expect(res.body.data.authorization_url).toContain('paystack');
      expect(payment.initializePayment).toHaveBeenCalledWith('guest-1', expect.objectContaining({ type: 'booking_payment', booking_id: bookingId }));
    });

    it('rejects a malformed booking id', async () => {
      await api().post('/api/v1/payment/initialize-payment').set(asUser()).send({ type: 'booking_payment', booking_id: 'abc' }).expect(400);
      expect(payment.initializePayment).not.toHaveBeenCalled();
    });

    it('turns a service-level amount mismatch into a 400', async () => {
      payment.initializePayment.mockRejectedValue(new BadRequestException('Payment amount must match the booking total'));
      const res = await api()
        .post('/api/v1/payment/initialize-payment')
        .set(asUser())
        .send({ type: 'booking_payment', booking_id: bookingId, amount: 1 })
        .expect(400);
      expect(res.body.message).toBe('Payment amount must match the booking total');
    });
  });
});