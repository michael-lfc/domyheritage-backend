import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { WalletPaymentService } from './wallet-payment.service';

const D = (n: number | string) => new Prisma.Decimal(n);

describe('WalletPaymentService', () => {
  let prisma: any;
  let tx: any;
  let wallet: { debitForPayment: jest.Mock };
  let service: WalletPaymentService;

  const application = {
    id: 'app-1', applicant_id: 'tenant-1', property_id: 'prop-1', status: 'approved',
    listed_price: { toString: () => '1500000.00' }, currency: 'NGN',
    property: { status: 'approved', availability_status: 'available' },
  };
  const booking = {
    id: 'booking-1', user_id: 'guest-1', property_id: 'prop-1', status: 'pending', currency: 'NGN',
    total_amount: { toString: () => '200000.00' }, property: { status: 'approved', is_shortlet: true },
  };

  beforeEach(() => {
    tx = {
      $queryRaw: jest.fn(),
      property: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      rentalApplication: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      propertyNegotiation: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      transaction: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'txn-1' }),
      },
      escrow: { create: jest.fn().mockResolvedValue({}) },
      booking: {
        findFirst: jest.fn()
          .mockResolvedValueOnce({ id: 'booking-1', property_id: 'prop-1', check_in: new Date(), check_out: new Date() })
          .mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    prisma = {
      rentalApplication: { findUnique: jest.fn().mockResolvedValue(application) },
      booking: { findUnique: jest.fn().mockResolvedValue(booking) },
      transaction: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn().mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx)),
    };
    wallet = { debitForPayment: jest.fn().mockResolvedValue(D(500000)) };
    service = new WalletPaymentService(prisma, wallet as any);
  });

  describe('rent', () => {
    const pay = () => service.pay('tenant-1', { type: 'rent_payment', rental_application_id: 'app-1' });

    it('debits the agreed price, reserves the property and holds the money in escrow', async () => {
      const result = await pay();

      expect(wallet.debitForPayment).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({ userId: 'tenant-1', currency: 'NGN', description: 'Rent payment' }),
      );
      expect(wallet.debitForPayment.mock.calls[0][1].amount.toString()).toBe('1500000');
      expect(tx.property.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { availability_status: 'rented' } }),
      );
      expect(tx.rentalApplication.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'paid' }) }),
      );
      expect(tx.transaction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          status: 'in_escrow', type: 'rent_payment', rental_application_id: 'app-1',
          metadata: expect.objectContaining({ payment_method: 'wallet' }),
        }),
      });
      expect(tx.escrow.create).toHaveBeenCalledWith({ data: { transaction_id: 'txn-1', status: 'held' } });
      expect(result).toMatchObject({ status: 'in_escrow', payment_method: 'wallet', amount: '1500000.00', wallet_balance: '500000.00' });
    });

    it('rejects other applicants, unapproved applications and unavailable properties without charging', async () => {
      await expect(service.pay('someone-else', { type: 'rent_payment', rental_application_id: 'app-1' })).rejects.toThrow('not authorized');

      prisma.rentalApplication.findUnique.mockResolvedValue({ ...application, status: 'pending' });
      await expect(pay()).rejects.toThrow('Landlord approval is required');

      prisma.rentalApplication.findUnique.mockResolvedValue({ ...application, property: { status: 'approved', availability_status: 'rented' } });
      await expect(pay()).rejects.toThrow('no longer available');

      prisma.rentalApplication.findUnique.mockResolvedValue(null);
      await expect(pay()).rejects.toThrow(NotFoundException);
      expect(wallet.debitForPayment).not.toHaveBeenCalled();
    });

    it('does not run when a card payment is already in progress', async () => {
      prisma.rentalApplication.findUnique.mockResolvedValue({ ...application, status: 'payment_pending' });
      await expect(pay()).rejects.toThrow('card payment is already in progress');
      prisma.rentalApplication.findUnique.mockResolvedValue(application);
      prisma.transaction.findFirst.mockResolvedValue({ reference: 'DMH-OLD' });
      await expect(pay()).rejects.toThrow('already pending');
    });

    it('fails (and so rolls back) when someone else rented the property first', async () => {
      tx.property.updateMany.mockResolvedValue({ count: 0 });
      await expect(pay()).rejects.toThrow('already been rented');
      expect(wallet.debitForPayment).not.toHaveBeenCalled();
    });

    it('propagates an insufficient balance error so the whole payment rolls back', async () => {
      wallet.debitForPayment.mockRejectedValue(new BadRequestException('Insufficient wallet balance'));
      await expect(pay()).rejects.toThrow('Insufficient wallet balance');
      expect(tx.escrow.create).not.toHaveBeenCalled();
    });

    it('requires rental_application_id', async () => {
      await expect(service.pay('tenant-1', { type: 'rent_payment' })).rejects.toThrow('rental_application_id is required');
    });
  });

  describe('booking', () => {
    const pay = () => service.pay('guest-1', { type: 'booking_payment', booking_id: 'booking-1' });

    it('debits the stored total, holds it in escrow and confirms the booking', async () => {
      const result = await pay();
      expect(tx.$queryRaw).toHaveBeenCalled(); // row lock
      expect(wallet.debitForPayment.mock.calls[0][1].amount.toString()).toBe('200000');
      expect(tx.transaction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ status: 'in_escrow', type: 'booking_payment', booking_id: 'booking-1' }),
      });
      expect(tx.booking.update).toHaveBeenCalledWith({ where: { id: 'booking-1' }, data: { status: 'confirmed' } });
      expect(result).toMatchObject({ status: 'in_escrow', amount: '200000.00' });
    });

    it('refuses before charging when the dates were taken meanwhile', async () => {
      tx.booking.findFirst.mockReset();
      tx.booking.findFirst
        .mockResolvedValueOnce({ id: 'booking-1', property_id: 'prop-1', check_in: new Date(), check_out: new Date() })
        .mockResolvedValueOnce({ id: 'other' });
      await expect(pay()).rejects.toThrow('just been booked');
      expect(wallet.debitForPayment).not.toHaveBeenCalled();
    });

    it('does not allow paying twice', async () => {
      tx.transaction.findFirst.mockResolvedValue({ reference: 'DMH-X', status: 'in_escrow' });
      await expect(pay()).rejects.toThrow('already been paid for');
      expect(wallet.debitForPayment).not.toHaveBeenCalled();
    });

    it('only the booking owner can pay, and only while pending', async () => {
      await expect(service.pay('other', { type: 'booking_payment', booking_id: 'booking-1' })).rejects.toThrow('not authorized');
      prisma.booking.findUnique.mockResolvedValue({ ...booking, status: 'confirmed' });
      await expect(pay()).rejects.toThrow('Only pending bookings');
    });
  });
});