import { BadRequestException, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { WalletModule } from '../src/wallet/wallet.module';
import { WalletService } from '../src/wallet/wallet.service';
import { WalletPaymentService } from '../src/wallet/wallet-payment.service';
import { FxRateService } from '../src/wallet/fx-rate.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { asUser, createTestApp } from './helpers/create-test-app';

describe('Wallet routes (e2e)', () => {
  let app: INestApplication;
  const wallet = {
    getSummary: jest.fn(),
    listTransactions: jest.fn(),
    initializeDeposit: jest.fn(),
    verifyDeposit: jest.fn(),
    withdraw: jest.fn(),
    verifyWithdrawal: jest.fn(),
    getExchangeQuote: jest.fn(),
    exchange: jest.fn(),
  };
  const walletPayments = { pay: jest.fn() };

  beforeAll(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    app = await createTestApp(
      Test.createTestingModule({ imports: [WalletModule] })
        .overrideProvider(WalletService).useValue(wallet)
        .overrideProvider(WalletPaymentService).useValue(walletPayments)
        .overrideProvider(FxRateService).useValue({})
        .overrideProvider(PrismaService).useValue({}),
    );
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const api = () => request(app.getHttpServer());

  it('rejects requests without a token with the standard error envelope', async () => {
    const res = await api().get('/api/v1/wallet').expect(401);
    expect(res.body).toMatchObject({ success: false, statusCode: 401, path: '/api/v1/wallet' });
  });

  it('GET /wallet wraps the summary in { success, data }', async () => {
    const summary = {
      default_currency: 'NGN',
      balances: [{ currency: 'NGN', balance: '600890.00', escrow_held: '1850000.00' }],
      supported_currencies: ['NGN', 'USD'],
      can_withdraw: true,
    };
    wallet.getSummary.mockResolvedValue(summary);

    const res = await api().get('/api/v1/wallet').set(asUser('u-7')).expect(200);

    expect(res.body).toEqual({ success: true, data: summary });
    expect(wallet.getSummary).toHaveBeenCalledWith('u-7');
  });

  describe('GET /wallet/transactions', () => {
    it('passes parsed filters through', async () => {
      wallet.listTransactions.mockResolvedValue({ data: [], meta: { total: 0, page: 2, limit: 5, total_pages: 0 } });
      await api()
        .get('/api/v1/wallet/transactions?direction=out&status=completed&currency=NGN&page=2&limit=5')
        .set(asUser('u-1'))
        .expect(200);
      expect(wallet.listTransactions).toHaveBeenCalledWith(
        'u-1',
        expect.objectContaining({ direction: 'out', status: 'completed', currency: 'NGN', page: 2, limit: 5 }),
      );
    });

    it('rejects an invalid direction', async () => {
      await api().get('/api/v1/wallet/transactions?direction=sideways').set(asUser()).expect(400);
    });
  });

  describe('POST /wallet/deposit', () => {
    it('returns the Paystack checkout details with 201', async () => {
      wallet.initializeDeposit.mockResolvedValue({
        message: 'Deposit initialized. Complete the payment to fund your wallet.',
        authorization_url: 'https://checkout.paystack.com/abc',
        access_code: 'abc',
        reference: 'DMH-WLT-1-AAAA',
      });
      const res = await api().post('/api/v1/wallet/deposit').set(asUser()).send({ amount: 50000 }).expect(201);
      expect(res.body.data.authorization_url).toBe('https://checkout.paystack.com/abc');
      expect(wallet.initializeDeposit).toHaveBeenCalledWith('user-1', expect.objectContaining({ amount: 50000 }));
    });

    it.each([
      [{}, 'missing amount'],
      [{ amount: 0 }, 'zero amount'],
      [{ amount: -5 }, 'negative amount'],
      [{ amount: 1000, currency: 'NAIRA' }, 'bad currency code'],
      [{ amount: 1000, unknown: true }, 'unknown field'],
    ])('rejects %j (%s)', async (body) => {
      await api().post('/api/v1/wallet/deposit').set(asUser()).send(body).expect(400);
      expect(wallet.initializeDeposit).not.toHaveBeenCalled();
    });
  });

  it('GET /wallet/deposit/verify/:reference forwards the caller role', async () => {
    wallet.verifyDeposit.mockResolvedValue({ message: 'Transaction completed', status: 'completed', reference: 'R1', balance: '60000.00' });
    await api().get('/api/v1/wallet/deposit/verify/R1').set(asUser('u-1', 'admin')).expect(200);
    expect(wallet.verifyDeposit).toHaveBeenCalledWith('u-1', 'admin', 'R1');
  });

  describe('POST /wallet/withdraw', () => {
    it('creates a withdrawal', async () => {
      wallet.withdraw.mockResolvedValue({ message: 'Withdrawal is being processed.', status: 'pending', reference: 'dmh-wdr-1' });
      const res = await api().post('/api/v1/wallet/withdraw').set(asUser()).send({ amount: 25000 }).expect(201);
      expect(res.body.data).toMatchObject({ status: 'pending', reference: 'dmh-wdr-1' });
    });

    it('surfaces service errors in the standard error envelope', async () => {
      wallet.withdraw.mockRejectedValue(new BadRequestException('Insufficient wallet balance'));
      const res = await api().post('/api/v1/wallet/withdraw').set(asUser()).send({ amount: 25000 }).expect(400);
      expect(res.body).toMatchObject({ success: false, statusCode: 400, message: 'Insufficient wallet balance' });
    });

    it('rejects a non-numeric amount', async () => {
      await api().post('/api/v1/wallet/withdraw').set(asUser()).send({ amount: 'lots' }).expect(400);
    });
  });

  describe('exchange', () => {
    it('GET /wallet/exchange/quote returns the quote', async () => {
      wallet.getExchangeQuote.mockResolvedValue({
        from_currency: 'NGN', to_currency: 'USD', amount: '150000.00', fee: '1500.00',
        rate: '0.00066667', receive_amount: '99.00', fee_percent: 1,
      });
      const res = await api()
        .get('/api/v1/wallet/exchange/quote?from_currency=NGN&to_currency=USD&amount=150000')
        .set(asUser())
        .expect(200);
      expect(res.body.data.receive_amount).toBe('99.00');
      expect(wallet.getExchangeQuote).toHaveBeenCalledWith(expect.objectContaining({ amount: 150000 }));
    });

    it('requires all quote fields', async () => {
      await api().get('/api/v1/wallet/exchange/quote?from_currency=NGN').set(asUser()).expect(400);
    });

    it('POST /wallet/exchange converts for the caller', async () => {
      wallet.exchange.mockResolvedValue({ message: 'Exchange completed', group_reference: 'DMH-FX-1', quote: {} });
      await api()
        .post('/api/v1/wallet/exchange')
        .set(asUser('u-3'))
        .send({ from_currency: 'NGN', to_currency: 'USD', amount: 150000 })
        .expect(201);
      expect(wallet.exchange).toHaveBeenCalledWith('u-3', expect.objectContaining({ from_currency: 'NGN', to_currency: 'USD' }));
    });
  });

  describe('POST /wallet/pay (Digital Wallet at checkout)', () => {
    const uuid = '6f1c5e1a-4a52-4a54-9a1f-2c0f4c1d9b11';

    it('pays rent from the wallet', async () => {
      walletPayments.pay.mockResolvedValue({ message: 'Rent paid', status: 'in_escrow', reference: 'DMH-WAL-1', payment_method: 'wallet' });
      const res = await api()
        .post('/api/v1/wallet/pay')
        .set(asUser('tenant-1'))
        .send({ type: 'rent_payment', rental_application_id: uuid })
        .expect(201);
      expect(res.body.data.status).toBe('in_escrow');
      expect(walletPayments.pay).toHaveBeenCalledWith('tenant-1', { type: 'rent_payment', rental_application_id: uuid });
    });

    it('pays a booking from the wallet', async () => {
      walletPayments.pay.mockResolvedValue({ status: 'in_escrow' });
      await api().post('/api/v1/wallet/pay').set(asUser()).send({ type: 'booking_payment', booking_id: uuid }).expect(201);
    });

    it.each([
      [{ type: 'rent_payment' }, 'rent without application id'],
      [{ type: 'booking_payment', booking_id: 'not-a-uuid' }, 'invalid booking id'],
      [{ type: 'property_purchase' }, 'unsupported payment type'],
      [{ type: 'booking_payment', booking_id: uuid, amount: 1 }, 'client supplied amount is not accepted'],
    ])('rejects %j (%s)', async (body) => {
      await api().post('/api/v1/wallet/pay').set(asUser()).send(body).expect(400);
      expect(walletPayments.pay).not.toHaveBeenCalled();
    });
  });
});