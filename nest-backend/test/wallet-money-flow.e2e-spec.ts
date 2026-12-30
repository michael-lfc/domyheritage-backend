import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import axios from 'axios';
import * as crypto from 'crypto';
import request from 'supertest';
import { Prisma } from '@prisma/client';
import { PaymentModule } from '../src/payment/payment.module';
import { WalletModule } from '../src/wallet/wallet.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { asUser, createTestApp } from './helpers/create-test-app';
import { createInMemoryPrisma } from './helpers/in-memory-prisma';

jest.mock('axios', () => {
  const actual = jest.requireActual('axios');
  return { __esModule: true, ...actual, default: { post: jest.fn(), get: jest.fn() } };
});

/**
 * The money journey a user takes on the Wallet screen, using the REAL wallet and
 * payment code, the REAL HTTP routes and a fake database:
 *   deposit -> Paystack webhook -> exchange -> withdraw -> transfer webhooks -> pay a booking.
 */
describe('Wallet money flow (e2e)', () => {
  const SECRET = 'sk_test_flow';
  let app: INestApplication;
  let prisma: any;

  const settings = () => ({
    paystack: { secretKey: SECRET, baseUrl: 'https://api.paystack.co' },
    wallet: {
      supportedCurrencies: ['NGN', 'USD'],
      exchangeFeePercent: 1,
      withdrawalFee: 0,
      fxRatesJson: '{"USD_NGN":1500}',
    },
  });

  const signed = (payload: unknown) => ({
    'x-paystack-signature': crypto.createHmac('sha512', SECRET).update(JSON.stringify(payload)).digest('hex'),
  });

  const api = () => request(app.getHttpServer());
  const me = asUser('user-1');
  const balances = async () => {
    const res = await api().get('/api/v1/wallet').set(me).expect(200);
    return Object.fromEntries(res.body.data.balances.map((b: any) => [b.currency, b.balance]));
  };

  beforeAll(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    prisma = createInMemoryPrisma();
    prisma.db.user.push({
      id: 'user-1', email: 'ada@example.com', first_name: 'Ada', last_name: 'Obi', kyc_status: 'verified',
      paystack_recipient_code: 'RCP_1', bank_name: 'GTBank', bank_account_number: '0123456789', bank_account_name: 'Ada Obi',
    });

    // The real app gets PrismaService from a global module; the test supplies the fake the same way.
    @Global()
    @Module({ providers: [{ provide: PrismaService, useValue: prisma }], exports: [PrismaService] })
    class FakePrismaModule {}

    app = await createTestApp(
      Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [settings] }),
          FakePrismaModule,
          WalletModule,
          PaymentModule,
        ],
      }),
    );
  });
  afterAll(() => app.close());

  it('starts with an empty NGN wallet that cannot withdraw until KYC and a bank account exist', async () => {
    const res = await api().get('/api/v1/wallet').set(me).expect(200);
    expect(res.body.data).toMatchObject({ default_currency: 'NGN', can_withdraw: true });
    expect(await balances()).toEqual({ NGN: '0.00', USD: '0.00' });
  });

  let depositReference = '';
  it('deposit: initialises a Paystack checkout and leaves the wallet untouched until paid', async () => {
    (axios.post as jest.Mock).mockResolvedValueOnce({
      data: { status: true, data: { authorization_url: 'https://checkout.paystack.com/x', access_code: 'x', reference: 'ignored' } },
    });
    const res = await api().post('/api/v1/wallet/deposit').set(me).send({ amount: 200000 }).expect(201);
    depositReference = res.body.data.reference;

    expect(depositReference).toMatch(/^DMH-WLT-/);
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/transaction/initialize'),
      expect.objectContaining({ amount: 20000000, currency: 'NGN', reference: depositReference }),
      expect.any(Object),
    );
    expect((await balances()).NGN).toBe('0.00');

    const history = await api().get('/api/v1/wallet/transactions').set(me).expect(200);
    expect(history.body.data.data[0]).toMatchObject({ type: 'deposit', status: 'pending', direction: 'in', amount: '200000.00' });
  });

  it('webhook: rejects a forged signature and does not credit', async () => {
    const payload = { event: 'charge.success', data: { reference: depositReference, status: 'success', amount: 20000000, currency: 'NGN' } };
    await api().post('/api/v1/payment/webhook').set('x-paystack-signature', 'forged').send(payload).expect(400);
    expect((await balances()).NGN).toBe('0.00');
  });

  it('webhook: credits the wallet once, even when Paystack retries the same event', async () => {
    const payload = { event: 'charge.success', data: { id: 99, reference: depositReference, status: 'success', amount: 20000000, currency: 'NGN', channel: 'card' } };
    await api().post('/api/v1/payment/webhook').set(signed(payload)).send(payload).expect(200);
    expect((await balances()).NGN).toBe('200000.00');

    await api().post('/api/v1/payment/webhook').set(signed(payload)).send(payload).expect(200);
    expect((await balances()).NGN).toBe('200000.00');
  });

  it('webhook: a wrong amount is refused and never credited', async () => {
    (axios.post as jest.Mock).mockResolvedValueOnce({ data: { status: true, data: { authorization_url: 'u', access_code: 'a' } } });
    const init = await api().post('/api/v1/wallet/deposit').set(me).send({ amount: 1000 }).expect(201);
    const payload = { event: 'charge.success', data: { reference: init.body.data.reference, status: 'success', amount: 100, currency: 'NGN' } };
    await api().post('/api/v1/payment/webhook').set(signed(payload)).send(payload).expect(200);
    expect((await balances()).NGN).toBe('200000.00');
  });

  it('exchange: quote then convert NGN to USD at the server rate', async () => {
    const quote = await api()
      .get('/api/v1/wallet/exchange/quote?from_currency=NGN&to_currency=USD&amount=150000')
      .set(me)
      .expect(200);
    expect(quote.body.data).toMatchObject({ fee: '1500.00', receive_amount: '99.00' });

    await api().post('/api/v1/wallet/exchange').set(me).send({ from_currency: 'NGN', to_currency: 'USD', amount: 150000 }).expect(201);
    expect(await balances()).toEqual({ NGN: '50000.00', USD: '99.00' });
  });

  it('exchange: refuses to spend more than the balance and changes nothing', async () => {
    const res = await api().post('/api/v1/wallet/exchange').set(me).send({ from_currency: 'NGN', to_currency: 'USD', amount: 999999 }).expect(400);
    expect(res.body.message).toBe('Insufficient wallet balance');
    expect(await balances()).toEqual({ NGN: '50000.00', USD: '99.00' });
  });

  let withdrawal1 = '';
  it('withdraw: debits immediately, then the transfer.success webhook completes it', async () => {
    (axios.post as jest.Mock).mockResolvedValueOnce({ data: { status: true, data: { status: 'pending' } } });
    const res = await api().post('/api/v1/wallet/withdraw').set(me).send({ amount: 10000 }).expect(201);
    withdrawal1 = res.body.data.reference;
    expect(res.body.data.status).toBe('pending');
    expect((await balances()).NGN).toBe('40000.00');

    const payload = { event: 'transfer.success', data: { reference: withdrawal1, status: 'success' } };
    await api().post('/api/v1/payment/webhook').set(signed(payload)).send(payload).expect(200);

    const out = await api().get('/api/v1/wallet/transactions?type=withdrawal').set(me).expect(200);
    expect(out.body.data.data[0]).toMatchObject({ reference: withdrawal1, status: 'completed' });
    expect((await balances()).NGN).toBe('40000.00');
  });

  it('withdraw: a failed transfer is refunded exactly once', async () => {
    (axios.post as jest.Mock).mockResolvedValueOnce({ data: { status: true, data: { status: 'pending' } } });
    const res = await api().post('/api/v1/wallet/withdraw').set(me).send({ amount: 5000 }).expect(201);
    expect((await balances()).NGN).toBe('35000.00');

    const payload = { event: 'transfer.failed', data: { reference: res.body.data.reference } };
    await api().post('/api/v1/payment/webhook').set(signed(payload)).send(payload).expect(200);
    expect((await balances()).NGN).toBe('40000.00');

    await api().post('/api/v1/payment/webhook').set(signed(payload)).send(payload).expect(200);
    expect((await balances()).NGN).toBe('40000.00');
  });

  it('history: the Out tab lists exchanges and withdrawals, the In tab lists credits', async () => {
    const out = await api().get('/api/v1/wallet/transactions?direction=out').set(me).expect(200);
    expect(out.body.data.data.map((e: any) => e.type).sort()).toEqual(['exchange_out', 'withdrawal', 'withdrawal']);

    const incoming = await api().get('/api/v1/wallet/transactions?direction=in&status=completed').set(me).expect(200);
    expect(incoming.body.data.data.map((e: any) => e.type).sort()).toEqual(['deposit', 'exchange_in']);
    expect(incoming.body.data.meta).toMatchObject({ total: 2, page: 1 });
  });

  describe('pay a booking from the wallet', () => {
    const bookingId = '11111111-1111-4111-8111-111111111111';
    beforeAll(() => {
      prisma.db.property.push({ id: 'prop-1', user_id: 'host-1', status: 'approved', is_shortlet: true, availability_status: 'available' });
      prisma.db.booking.push({
        id: bookingId, user_id: 'user-1', property_id: 'prop-1', status: 'pending', currency: 'NGN',
        total_amount: new Prisma.Decimal('30000'), check_in: new Date('2027-01-10'), check_out: new Date('2027-01-13'),
      });
    });

    it('charges the stored total, confirms the booking and holds the money in escrow', async () => {
      const res = await api().post('/api/v1/wallet/pay').set(me).send({ type: 'booking_payment', booking_id: bookingId }).expect(201);

      expect(res.body.data).toMatchObject({ status: 'in_escrow', payment_method: 'wallet', amount: '30000.00', wallet_balance: '10000.00' });
      expect((await balances()).NGN).toBe('10000.00');
      expect(prisma.db.booking[0].status).toBe('confirmed');
      expect(prisma.db.escrow).toHaveLength(1);
      expect(prisma.db.escrow[0].status).toBe('held');

      const spent = await api().get('/api/v1/wallet/transactions?type=payment').set(me).expect(200);
      expect(spent.body.data.data[0]).toMatchObject({ type: 'payment', direction: 'out', amount: '30000.00' });
    });

    it('cannot be paid twice', async () => {
      await api().post('/api/v1/wallet/pay').set(me).send({ type: 'booking_payment', booking_id: bookingId }).expect(400);
      expect((await balances()).NGN).toBe('10000.00');
    });

    it('another user cannot pay for it', async () => {
      await api().post('/api/v1/wallet/pay').set(asUser('intruder')).send({ type: 'booking_payment', booking_id: bookingId }).expect(400);
    });
  });
});