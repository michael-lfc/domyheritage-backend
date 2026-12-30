import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { PaymentService } from './payment.service';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';

jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn(), get: jest.fn() } }));

describe('PaymentService - booking payments', () => {
  let service: PaymentService;
  const wallet = { handleTransferWebhook: jest.fn(), handleChargeWebhook: jest.fn() };
  const tx: any = {
    $queryRaw: jest.fn(),
    booking: { findFirst: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn() },
    transaction: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
  };
  const prisma: any = {
    user: { findUnique: jest.fn() },
    booking: { findUnique: jest.fn() },
    property: { findUnique: jest.fn() },
    transaction: { create: jest.fn(), updateMany: jest.fn(), update: jest.fn() },
    $transaction: jest.fn(),
  };
  const config = { get: jest.fn((key: string) => ({
    'paystack.secretKey': 'sk_test_secret', 'paystack.baseUrl': 'https://api.paystack.co',
  } as Record<string, string>)[key]) };
  const booking = {
    id: 'booking-1', user_id: 'guest-1', property_id: 'prop-1', status: 'pending', currency: 'NGN',
    total_amount: { toString: () => '200000.00' }, property: { status: 'approved', is_shortlet: true },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue({ email: 'g@example.com', first_name: 'G', last_name: 'Uest' });
    prisma.booking.findUnique.mockResolvedValue(booking);
    prisma.transaction.create.mockResolvedValue({});
    prisma.transaction.updateMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation(async (cb: (t: any) => unknown) => cb(tx));
    tx.booking.findFirst.mockResolvedValueOnce({ id: 'booking-1', property_id: 'prop-1', check_in: new Date(), check_out: new Date() }).mockResolvedValue(null);
    tx.transaction.findFirst.mockResolvedValue(null);
    tx.transaction.create.mockResolvedValue({});
    (axios.post as jest.Mock).mockResolvedValue({ data: { status: true, data: { authorization_url: 'https://checkout', access_code: 'ac' } } });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: config },
        { provide: WalletService, useValue: wallet },
      ],
    }).compile();
    service = module.get(PaymentService);
  });

  it('charges the stored booking total and ignores any client amount', async () => {
    await service.initializePayment('guest-1', { type: 'booking_payment', booking_id: 'booking-1' } as any);
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/transaction/initialize'),
      expect.objectContaining({ amount: 20000000, currency: 'NGN' }),
      expect.any(Object),
    );
    expect(tx.transaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ booking_id: 'booking-1', property_id: 'prop-1', amount: '200000' }),
    });
  });

  it('rejects a client amount that differs from the booking total', async () => {
    await expect(
      service.initializePayment('guest-1', { type: 'booking_payment', booking_id: 'booking-1', amount: 1000 } as any),
    ).rejects.toThrow('must match the booking total');
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('requires booking_id', async () => {
    await expect(service.initializePayment('guest-1', { type: 'booking_payment', amount: 1000 } as any)).rejects.toThrow(
      'booking_id is required',
    );
  });

  it('does not let a different user pay for the booking', async () => {
    await expect(service.initializePayment('other-user', { type: 'booking_payment', booking_id: 'booking-1' } as any)).rejects.toThrow(
      'not authorized',
    );
  });

  it('only accepts pending bookings', async () => {
    prisma.booking.findUnique.mockResolvedValue({ ...booking, status: 'confirmed' });
    await expect(service.initializePayment('guest-1', { type: 'booking_payment', booking_id: 'booking-1' } as any)).rejects.toThrow(
      'Only pending bookings',
    );
  });

  it('blocks a second payment attempt while one is live (checked under the row lock)', async () => {
    tx.transaction.findFirst.mockResolvedValue({ reference: 'DMH-OLD', status: 'pending' });
    await expect(service.initializePayment('guest-1', { type: 'booking_payment', booking_id: 'booking-1' } as any)).rejects.toThrow(
      'already pending',
    );
    expect(tx.$queryRaw).toHaveBeenCalled(); // FOR UPDATE lock was taken
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('refuses when the dates were confirmed for someone else in the meantime', async () => {
    tx.booking.findFirst.mockReset();
    tx.booking.findFirst
      .mockResolvedValueOnce({ id: 'booking-1', property_id: 'prop-1', check_in: new Date(), check_out: new Date() })
      .mockResolvedValueOnce({ id: 'someone-elses' });
    await expect(service.initializePayment('guest-1', { type: 'booking_payment', booking_id: 'booking-1' } as any)).rejects.toThrow(
      'just been booked',
    );
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('marks our pending transaction failed if Paystack cannot start the checkout', async () => {
    (axios.post as jest.Mock).mockRejectedValue(new Error('network'));
    await expect(
      service.initializePayment('guest-1', { type: 'booking_payment', booking_id: 'booking-1' } as any),
    ).rejects.toBeDefined();
    expect(prisma.transaction.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'failed' } }),
    );
  });

  describe('confirmPaidBooking (runs inside the payment transaction)', () => {
    const paid = { id: 't1', booking_id: 'booking-1', user_id: 'guest-1', metadata: {} };
    const confirm = (t: any) => (service as any).confirmPaidBooking(t, paid) as Promise<boolean>;

    beforeEach(() => {
      tx.booking.findUnique.mockReset();
      tx.booking.findFirst.mockReset();
      tx.booking.updateMany.mockReset();
      tx.transaction.update.mockReset();
      tx.booking.findFirst.mockResolvedValue(null);
    });

    it('confirms a pending booking whose dates are still free', async () => {
      tx.booking.findUnique.mockResolvedValue({ ...booking, check_in: new Date(), check_out: new Date() });
      tx.booking.updateMany.mockResolvedValue({ count: 1 });
      await expect(confirm(tx)).resolves.toBe(true);
      expect(tx.booking.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'confirmed' } }),
      );
    });

    it('flags the payment for review instead of failing when the booking was cancelled meanwhile', async () => {
      tx.booking.findUnique.mockResolvedValue({ ...booking, status: 'cancelled', check_in: new Date(), check_out: new Date() });
      await expect(confirm(tx)).resolves.toBe(false);
      expect(tx.transaction.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'disputed' }) }),
      );
      expect(tx.booking.updateMany).not.toHaveBeenCalled();
    });

    it('flags the payment for review when other dates were confirmed first', async () => {
      tx.booking.findUnique.mockResolvedValue({ ...booking, check_in: new Date(), check_out: new Date() });
      tx.booking.findFirst.mockResolvedValue({ id: 'other' });
      await expect(confirm(tx)).resolves.toBe(false);
      expect(tx.booking.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('webhook routing to the wallet', () => {
    const sign = (payload: unknown) =>
      require('crypto').createHmac('sha512', 'sk_test_secret').update(JSON.stringify(payload)).digest('hex');

    it('sends wallet deposit charges to the wallet module, not the escrow flow', async () => {
      const payload = { event: 'charge.success', data: { reference: 'DMH-WLT-1-AAAA', status: 'success' } };
      wallet.handleChargeWebhook.mockResolvedValue({ message: 'Deposit processed' });
      await expect(service.handleWebhook(sign(payload), payload as any)).resolves.toEqual({ message: 'Deposit processed' });
      expect(wallet.handleChargeWebhook).toHaveBeenCalled();
    });

    it('sends transfer events to the wallet module', async () => {
      const payload = { event: 'transfer.success', data: { reference: 'dmh-wdr-1' } };
      wallet.handleTransferWebhook.mockResolvedValue({ message: 'Withdrawal updated' });
      await service.handleWebhook(sign(payload), payload as any);
      expect(wallet.handleTransferWebhook).toHaveBeenCalledWith('transfer.success', payload.data);
    });

    it('still rejects a bad signature before touching the wallet', async () => {
      const payload = { event: 'transfer.success', data: { reference: 'x' } };
      await expect(service.handleWebhook('bad', payload as any)).rejects.toThrow(BadRequestException);
      expect(wallet.handleTransferWebhook).not.toHaveBeenCalled();
    });
  });
});