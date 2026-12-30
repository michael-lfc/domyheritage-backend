import { Prisma } from '@prisma/client';
import { EscrowService } from './escrow.service';

describe('EscrowService - refunding a wallet payment', () => {
  let prisma: any;
  let payout: { refundToBuyer: jest.Mock };
  let wallet: { refundPayment: jest.Mock };
  let tx: any;
  let service: EscrowService;

  const escrow = (metadata: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
    id: 'esc-1', status: 'held', transaction_id: 'txn-1',
    transaction: {
      id: 'txn-1', reference: 'DMH-WAL-1-AAAA', user_id: 'tenant-1', currency: 'NGN',
      amount: { toString: () => '1500000.00' }, property_id: 'prop-1', booking_id: null, metadata, ...extra,
    },
  });

  beforeEach(() => {
    tx = {
      escrow: { update: jest.fn() },
      transaction: { update: jest.fn() },
      property: { update: jest.fn() },
      booking: { updateMany: jest.fn() },
    };
    prisma = {
      escrow: { findUnique: jest.fn(), update: jest.fn() },
      $transaction: jest.fn().mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx)),
    };
    payout = { refundToBuyer: jest.fn().mockResolvedValue({ status: 'pending', amount: 1500000 }) };
    wallet = { refundPayment: jest.fn().mockResolvedValue(new Prisma.Decimal(0)) };
    service = new EscrowService(prisma, payout as any, { get: () => wallet } as any);
  });

  it('returns a wallet payment to the wallet and never calls Paystack', async () => {
    prisma.escrow.findUnique.mockResolvedValue(escrow({ payment_method: 'wallet' }));

    const result = await service.refundEscrow('esc-1', { reason: 'Tenant withdrew' } as any);

    expect(payout.refundToBuyer).not.toHaveBeenCalled();
    expect(wallet.refundPayment).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ userId: 'tenant-1', currency: 'NGN', reference: 'DMH-WAL-1-AAAA' }),
    );
    expect(wallet.refundPayment.mock.calls[0][1].amount.toString()).toBe('1500000');
    expect(tx.escrow.update).toHaveBeenCalledWith({ where: { id: 'esc-1' }, data: { status: 'refunded' } });
    expect(result.refund_status).toBe('wallet_credited');
  });

  it('still refunds card payments through Paystack, without touching the wallet', async () => {
    prisma.escrow.findUnique.mockResolvedValue(escrow({ payment_type: 'rent_payment' }));
    await service.refundEscrow('esc-1', { reason: 'x' } as any);
    expect(payout.refundToBuyer).toHaveBeenCalledWith('DMH-WAL-1-AAAA', 1500000);
    expect(wallet.refundPayment).not.toHaveBeenCalled();
  });

  it('cancels the booking when a paid booking is refunded', async () => {
    prisma.escrow.findUnique.mockResolvedValue(escrow({ payment_method: 'wallet' }, { booking_id: 'booking-1' }));
    await service.refundEscrow('esc-1', { reason: 'x' } as any);
    expect(tx.booking.updateMany).toHaveBeenCalledWith({
      where: { id: 'booking-1', status: { in: ['pending', 'confirmed'] } },
      data: { status: 'cancelled' },
    });
  });
});