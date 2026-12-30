import { BadRequestException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import axios, { AxiosError } from 'axios';
import { FxRateService } from './fx-rate.service';
import { WalletService } from './wallet.service';

jest.mock('axios', () => {
  const actual = jest.requireActual('axios');
  return { __esModule: true, ...actual, default: { post: jest.fn(), get: jest.fn() }, AxiosError: actual.AxiosError };
});

const D = (n: number | string) => new Prisma.Decimal(n);

describe('WalletService', () => {
  const settings: Record<string, unknown> = {
    'paystack.secretKey': 'sk_test',
    'paystack.baseUrl': 'https://api.paystack.co',
    'wallet.supportedCurrencies': ['NGN', 'USD'],
    'wallet.exchangeFeePercent': 1,
    'wallet.withdrawalFee': 0,
    'wallet.fxRatesJson': '{"USD_NGN":1500}',
  };
  const config = { get: jest.fn((key: string) => settings[key]) } as unknown as ConfigService;

  let prisma: any;
  let service: WalletService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      user: { findUnique: jest.fn() },
      digitalWallet: {
        upsert: jest.fn().mockResolvedValue({ id: 'wallet-ngn', is_active: true }),
        update: jest.fn().mockResolvedValue({ balance: D(1000) }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ balance: D(500) }),
      },
      walletTransaction: {
        create: jest.fn().mockImplementation(async ({ data }: any) => ({ id: 'entry-1', ...data })),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb(prisma));
    service = new WalletService(prisma, config, new FxRateService(config));
  });

  // ── exchange ────────────────────────────────────────────────
  describe('exchange quote', () => {
    it('converts NGN to USD using the inverse of the configured rate, after the 1% fee', async () => {
      const quote = await service.getExchangeQuote({ from_currency: 'ngn', to_currency: 'usd', amount: 150000 });
      expect(quote.fee).toBe('1500.00');
      expect(quote.receive_amount).toBe('99.00'); // (150000 - 1500) / 1500
    });

    it('converts USD to NGN with the direct rate', async () => {
      const quote = await service.getExchangeQuote({ from_currency: 'USD', to_currency: 'NGN', amount: 100 });
      expect(quote.fee).toBe('1.00');
      expect(quote.receive_amount).toBe('148500.00');
    });

    it('rejects the same currency on both sides', async () => {
      await expect(service.getExchangeQuote({ from_currency: 'NGN', to_currency: 'NGN', amount: 10 })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects an unsupported currency', async () => {
      await expect(service.getExchangeQuote({ from_currency: 'NGN', to_currency: 'EUR', amount: 10 })).rejects.toThrow(
        'not supported',
      );
    });

    it('is unavailable when no rate is configured for the pair', async () => {
      settings['wallet.supportedCurrencies'] = ['NGN', 'USD', 'GBP'];
      const fresh = new WalletService(prisma, config, new FxRateService(config));
      await expect(fresh.getExchangeQuote({ from_currency: 'NGN', to_currency: 'GBP', amount: 1000 })).rejects.toThrow(
        ServiceUnavailableException,
      );
      settings['wallet.supportedCurrencies'] = ['NGN', 'USD'];
    });
  });

  describe('exchange', () => {
    it('debits the source, credits the target and writes both ledger lines', async () => {
      prisma.digitalWallet.upsert
        .mockResolvedValueOnce({ id: 'wallet-ngn', is_active: true })
        .mockResolvedValueOnce({ id: 'wallet-usd', is_active: true });
      prisma.digitalWallet.findUniqueOrThrow.mockResolvedValue({ balance: D(850000) });
      prisma.digitalWallet.update.mockResolvedValue({ balance: D(99) });

      const result = await service.exchange('user-1', { from_currency: 'NGN', to_currency: 'USD', amount: 150000 });

      expect(prisma.digitalWallet.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ id: 'wallet-ngn' }) }),
      );
      expect(prisma.digitalWallet.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'wallet-usd' } }),
      );
      expect(prisma.walletTransaction.create).toHaveBeenCalledTimes(2);
      const types = prisma.walletTransaction.create.mock.calls.map((c: any) => c[0].data.type);
      expect(types).toEqual(['exchange_out', 'exchange_in']);
      expect(result.quote.receive_amount).toBe('99.00');
    });

    it('fails with insufficient balance and writes nothing', async () => {
      prisma.digitalWallet.updateMany.mockResolvedValue({ count: 0 });
      prisma.digitalWallet.findUnique.mockResolvedValue({ is_active: true });
      await expect(
        service.exchange('user-1', { from_currency: 'NGN', to_currency: 'USD', amount: 150000 }),
      ).rejects.toThrow('Insufficient wallet balance');
      expect(prisma.walletTransaction.create).not.toHaveBeenCalled();
    });
  });

  // ── deposit ─────────────────────────────────────────────────
  describe('deposit settlement', () => {
    const entry = {
      id: 'entry-1', wallet_id: 'wallet-ngn', user_id: 'user-1', type: 'deposit', status: 'pending',
      amount: D(5000), currency: 'NGN', reference: 'DMH-WLT-1-AAAA', metadata: {},
    };

    it('credits the wallet once when the webhook arrives', async () => {
      prisma.walletTransaction.findUnique.mockResolvedValue(entry);
      const result = await service.handleChargeWebhook({
        reference: entry.reference, status: 'success', amount: 500000, currency: 'NGN',
      });
      expect(result.message).toBe('Deposit processed');
      expect(prisma.digitalWallet.update).toHaveBeenCalledTimes(1);
    });

    it('does not credit again if another request already settled it (lost the claim)', async () => {
      prisma.walletTransaction.findUnique.mockResolvedValue(entry);
      prisma.walletTransaction.updateMany.mockResolvedValue({ count: 0 });
      await service.handleChargeWebhook({ reference: entry.reference, status: 'success', amount: 500000, currency: 'NGN' });
      expect(prisma.digitalWallet.update).not.toHaveBeenCalled();
    });

    it('ignores deposits that are already completed', async () => {
      prisma.walletTransaction.findUnique.mockResolvedValue({ ...entry, status: 'completed' });
      const result = await service.handleChargeWebhook({ reference: entry.reference, status: 'success', amount: 500000, currency: 'NGN' });
      expect(result.message).toBe('Deposit already processed');
      expect(prisma.digitalWallet.update).not.toHaveBeenCalled();
    });

    it('never credits when Paystack reports a different amount', async () => {
      prisma.walletTransaction.findUnique.mockResolvedValue(entry);
      await service.handleChargeWebhook({ reference: entry.reference, status: 'success', amount: 100, currency: 'NGN' });
      expect(prisma.digitalWallet.update).not.toHaveBeenCalled();
      expect(prisma.walletTransaction.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'failed' }) }),
      );
    });

    it('does not let one user verify another user\'s deposit', async () => {
      prisma.walletTransaction.findUnique.mockResolvedValue(entry);
      await expect(service.verifyDeposit('someone-else', 'user', entry.reference)).rejects.toThrow(ForbiddenException);
      expect(axios.get).not.toHaveBeenCalled();
    });
  });

  // ── withdrawal ──────────────────────────────────────────────
  describe('withdraw', () => {
    const verifiedUser = {
      kyc_status: 'verified', paystack_recipient_code: 'RCP_1', bank_name: 'GTBank',
      bank_account_number: '0123456789', bank_account_name: 'Ada Obi',
    };

    it('requires verified KYC', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...verifiedUser, kyc_status: 'pending' });
      await expect(service.withdraw('user-1', { amount: 1000 })).rejects.toThrow('KYC');
      expect(prisma.digitalWallet.updateMany).not.toHaveBeenCalled();
    });

    it('requires a saved bank account', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...verifiedUser, paystack_recipient_code: null });
      await expect(service.withdraw('user-1', { amount: 1000 })).rejects.toThrow('bank account');
    });

    it('only supports NGN', async () => {
      await expect(service.withdraw('user-1', { amount: 1000, currency: 'USD' })).rejects.toThrow('NGN');
    });

    it('enforces the minimum amount', async () => {
      await expect(service.withdraw('user-1', { amount: 100 })).rejects.toThrow('Minimum withdrawal');
    });

    it('does not call Paystack when the balance is too low', async () => {
      prisma.user.findUnique.mockResolvedValue(verifiedUser);
      prisma.digitalWallet.updateMany.mockResolvedValue({ count: 0 });
      prisma.digitalWallet.findUnique.mockResolvedValue({ is_active: true });
      await expect(service.withdraw('user-1', { amount: 5000 })).rejects.toThrow('Insufficient wallet balance');
      expect(axios.post).not.toHaveBeenCalled();
    });

    it('debits first, sends the transfer, and stays pending until Paystack confirms', async () => {
      prisma.user.findUnique.mockResolvedValue(verifiedUser);
      (axios.post as jest.Mock).mockResolvedValue({ data: { status: true, data: { status: 'pending', reference: 'x' } } });
      prisma.walletTransaction.findUniqueOrThrow.mockResolvedValue({
        id: 'entry-1', wallet_id: 'wallet-ngn', status: 'pending', reference: 'dmh-wdr-1',
      });
      prisma.digitalWallet.findUnique.mockResolvedValue({ balance: D(500) });

      const result = await service.withdraw('user-1', { amount: 5000 });

      expect(prisma.digitalWallet.updateMany).toHaveBeenCalled(); // debit happened
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/transfer'),
        expect.objectContaining({ amount: 500000, currency: 'NGN', recipient: 'RCP_1' }),
        expect.any(Object),
      );
      expect(result.status).toBe('pending');
    });

    it('refunds the wallet when Paystack rejects the transfer outright', async () => {
      prisma.user.findUnique.mockResolvedValue(verifiedUser);
      const rejection = new AxiosError('bad', '400', undefined, undefined, {
        status: 400, data: { message: 'Insufficient balance' }, statusText: 'Bad', headers: {}, config: {} as any,
      } as any);
      (axios.post as jest.Mock).mockRejectedValue(rejection);

      await expect(service.withdraw('user-1', { amount: 5000 })).rejects.toThrow(BadRequestException);

      // one credit = the automatic refund of amount + fee
      expect(prisma.digitalWallet.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { balance: { increment: expect.anything() } } }),
      );
    });

    it('keeps the withdrawal pending (no refund) when the outcome is unknown', async () => {
      prisma.user.findUnique.mockResolvedValue(verifiedUser);
      (axios.post as jest.Mock).mockRejectedValue(new Error('socket hang up'));
      prisma.walletTransaction.findUniqueOrThrow.mockResolvedValue({
        id: 'entry-1', wallet_id: 'wallet-ngn', status: 'pending', reference: 'dmh-wdr-1',
      });
      prisma.digitalWallet.findUnique.mockResolvedValue({ balance: D(500) });

      const result = await service.withdraw('user-1', { amount: 5000 });

      expect(result.status).toBe('pending');
      expect(prisma.digitalWallet.update).not.toHaveBeenCalled(); // no refund
    });
  });

  describe('transfer webhook', () => {
    const entry = { id: 'entry-1', wallet_id: 'wallet-ngn', type: 'withdrawal', status: 'pending', amount: D(5000), fee: D(0) };

    it('marks the withdrawal completed on transfer.success', async () => {
      prisma.walletTransaction.findUnique.mockResolvedValue(entry);
      await service.handleTransferWebhook('transfer.success', { reference: 'dmh-wdr-1' });
      expect(prisma.walletTransaction.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'completed' }) }),
      );
      expect(prisma.digitalWallet.update).not.toHaveBeenCalled();
    });

    it('refunds the full amount plus fee on transfer.failed, once', async () => {
      prisma.walletTransaction.findUnique.mockResolvedValue({ ...entry, fee: D(50) });
      await service.handleTransferWebhook('transfer.failed', { reference: 'dmh-wdr-1' });
      const call = prisma.digitalWallet.update.mock.calls[0][0];
      expect(call.data.balance.increment.toString()).toBe('5050');
    });

    it('does not refund twice when the claim was already taken', async () => {
      prisma.walletTransaction.findUnique.mockResolvedValue(entry);
      prisma.walletTransaction.updateMany.mockResolvedValue({ count: 0 });
      await service.handleTransferWebhook('transfer.failed', { reference: 'dmh-wdr-1' });
      expect(prisma.digitalWallet.update).not.toHaveBeenCalled();
    });

    it('ignores transfers that are not wallet withdrawals (e.g. escrow payouts)', async () => {
      prisma.walletTransaction.findUnique.mockResolvedValue(null);
      const result = await service.handleTransferWebhook('transfer.success', { reference: 'some-escrow-payout' });
      expect(result.message).toBe('Event ignored');
    });
  });
});