import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, WalletTransaction, WalletTransactionStatus, WalletTransactionType } from '@prisma/client';
import axios, { AxiosError } from 'axios';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { FxRateService } from './fx-rate.service';
import {
  DEFAULT_WALLET_CURRENCY,
  MIN_DEPOSIT,
  MIN_WITHDRAWAL,
  WALLET_DEPOSIT_REFERENCE_PREFIX,
  WITHDRAWAL_CURRENCY,
} from './wallet.constants';
import { InitializeDepositDto } from './dto/deposit.dto';
import { WithdrawDto } from './dto/withdraw.dto';
import { ExchangeDto, ExchangeQuoteQueryDto } from './dto/exchange.dto';
import { ListWalletTransactionsDto } from './dto/list-wallet-transactions.dto';

type Db = Prisma.TransactionClient;
type Money = Prisma.Decimal;

const CREDIT_TYPES: WalletTransactionType[] = ['deposit', 'exchange_in', 'payment_refund'];
const DEBIT_TYPES: WalletTransactionType[] = ['withdrawal', 'exchange_out', 'payment'];

/** The slice of a Paystack webhook `data` object the wallet cares about. */
export interface PaystackWalletEventData {
  id?: number;
  reference?: string;
  status?: string;
  amount?: number;
  currency?: string;
  paid_at?: string;
  channel?: string;
  [key: string]: unknown;
}

interface PaystackEnvelope<T> {
  status: boolean;
  message?: string;
  data: T;
}

/**
 * Wallet = a bank-style account kept in our own database.
 *
 * Mental model: each user has one "pocket" per currency (a DigitalWallet row)
 * plus a notebook (WalletTransaction rows) that records every coin that moved
 * in or out. The golden rule is that a pocket's balance only changes in the
 * SAME database transaction that writes the matching notebook line, so the
 * two can never disagree.
 */
@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly fx: FxRateService,
  ) {}

  // ── Config / Paystack plumbing ──────────────────────────────

  private get paystackBaseUrl(): string {
    return this.config.get<string>('paystack.baseUrl') ?? 'https://api.paystack.co';
  }

  private get paystackHeaders() {
    const secret = this.config.get<string>('paystack.secretKey');
    if (!secret) throw new InternalServerErrorException('Payment provider is not configured');
    return { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' };
  }

  private get supportedCurrencies(): string[] {
    return this.config.get<string[]>('wallet.supportedCurrencies') ?? [DEFAULT_WALLET_CURRENCY];
  }

  private get exchangeFeePercent(): number {
    const value = Number(this.config.get<number>('wallet.exchangeFeePercent') ?? 1);
    return Number.isFinite(value) && value >= 0 ? value : 1;
  }

  private get withdrawalFee(): Money {
    const value = Number(this.config.get<number>('wallet.withdrawalFee') ?? 0);
    return new Prisma.Decimal(Number.isFinite(value) && value > 0 ? value : 0);
  }

  private paystackFailure(error: unknown, fallback: string): never {
    this.logger.error(`Paystack wallet error: ${fallback}`, error);
    if (error instanceof AxiosError) {
      const message = error.response?.data?.message ?? fallback;
      throw new BadRequestException(`Paystack error: ${message}`);
    }
    throw new InternalServerErrorException(fallback);
  }

  // ── Small helpers ───────────────────────────────────────────

  private normalizeCurrency(input: string | undefined, fallback = DEFAULT_WALLET_CURRENCY): string {
    const currency = (input ?? fallback).trim().toUpperCase();
    if (!this.supportedCurrencies.includes(currency)) {
      throw new BadRequestException(
        `Currency ${currency} is not supported. Supported: ${this.supportedCurrencies.join(', ')}`,
      );
    }
    return currency;
  }

  /** Money is always handled as an exact decimal, rounded DOWN to 2 places (never creates fractions of a kobo). */
  private money(value: number | string | Money): Money {
    return new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);
  }

  private minorUnits(value: Money): number {
    return value.mul(100).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toNumber();
  }

  private newReference(prefix: string, lowercase = false): string {
    const reference = `${prefix}${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    return lowercase ? reference.toLowerCase() : reference;
  }

  private asRecord(value: unknown): Prisma.InputJsonObject {
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Prisma.InputJsonObject)
      : {};
  }

  /** upsert (not find-then-create) so two simultaneous requests cannot both try to create the same wallet. */
  private getOrCreateWallet(db: Db, userId: string, currency: string) {
    return db.digitalWallet.upsert({
      where: { user_id_currency: { user_id: userId, currency } },
      create: { user_id: userId, currency },
      update: {},
    });
  }

  private async creditWallet(db: Db, walletId: string, amount: Money): Promise<Money> {
    const wallet = await db.digitalWallet.update({
      where: { id: walletId },
      data: { balance: { increment: amount } },
      select: { balance: true },
    });
    return wallet.balance;
  }

  /**
   * Takes money out ONLY if the balance covers it. The check and the
   * subtraction happen in one SQL statement, so two parallel withdrawals
   * can never both spend the same money.
   */
  private async debitWallet(db: Db, walletId: string, amount: Money): Promise<Money> {
    const result = await db.digitalWallet.updateMany({
      where: { id: walletId, is_active: true, balance: { gte: amount } },
      data: { balance: { decrement: amount } },
    });
    if (result.count !== 1) {
      const wallet = await db.digitalWallet.findUnique({ where: { id: walletId }, select: { is_active: true } });
      if (wallet && !wallet.is_active) throw new ForbiddenException('This wallet is frozen. Contact support.');
      throw new BadRequestException('Insufficient wallet balance');
    }
    const fresh = await db.digitalWallet.findUniqueOrThrow({ where: { id: walletId }, select: { balance: true } });
    return fresh.balance;
  }

  private toEntryDto(entry: WalletTransaction) {
    return {
      id: entry.id,
      type: entry.type,
      direction: CREDIT_TYPES.includes(entry.type) ? 'in' : 'out',
      status: entry.status,
      amount: entry.amount.toFixed(2),
      fee: entry.fee.toFixed(2),
      currency: entry.currency,
      balance_after: entry.balance_after ? entry.balance_after.toFixed(2) : null,
      reference: entry.reference,
      description: entry.description,
      failure_reason: entry.failure_reason,
      created_at: entry.created_at.toISOString(),
      completed_at: entry.completed_at ? entry.completed_at.toISOString() : null,
    };
  }

  // ── SUMMARY ─────────────────────────────────────────────────

  async getSummary(userId: string) {
    const [user] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { paystack_recipient_code: true, kyc_status: true },
      }),
      this.getOrCreateWallet(this.prisma, userId, DEFAULT_WALLET_CURRENCY),
    ]);
    if (!user) throw new NotFoundException('User not found');

    const [wallets, escrow] = await Promise.all([
      this.prisma.digitalWallet.findMany({ where: { user_id: userId } }),
      this.prisma.transaction.groupBy({
        by: ['currency'],
        where: { user_id: userId, status: 'in_escrow' },
        _sum: { amount: true },
      }),
    ]);

    const currencies = Array.from(new Set([...this.supportedCurrencies, ...wallets.map((w) => w.currency)]));
    const balances = currencies.map((currency) => {
      const wallet = wallets.find((w) => w.currency === currency);
      const held = escrow.find((e) => e.currency === currency)?._sum.amount;
      return {
        currency,
        balance: (wallet?.balance ?? new Prisma.Decimal(0)).toFixed(2),
        escrow_held: (held ?? new Prisma.Decimal(0)).toFixed(2),
      };
    });

    return {
      default_currency: DEFAULT_WALLET_CURRENCY,
      balances,
      supported_currencies: this.supportedCurrencies,
      can_withdraw: !!user.paystack_recipient_code && user.kyc_status === 'verified',
    };
  }

  // ── TRANSACTION HISTORY ─────────────────────────────────────

  async listTransactions(userId: string, dto: ListWalletTransactionsDto) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;

    const where: Prisma.WalletTransactionWhereInput = { user_id: userId };
    if (dto.status) where.status = dto.status;
    if (dto.currency) where.currency = dto.currency.toUpperCase();

    const directionTypes = dto.direction === 'in' ? CREDIT_TYPES : dto.direction === 'out' ? DEBIT_TYPES : null;
    if (dto.type) {
      if (directionTypes && !directionTypes.includes(dto.type)) {
        return { data: [], meta: { total: 0, page, limit, total_pages: 0 } };
      }
      where.type = dto.type;
    } else if (directionTypes) {
      where.type = { in: directionTypes };
    }

    const [entries, total] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.walletTransaction.count({ where }),
    ]);

    return {
      data: entries.map((e) => this.toEntryDto(e)),
      meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
    };
  }

  // ── DEPOSIT ─────────────────────────────────────────────────

  async initializeDeposit(userId: string, dto: InitializeDepositDto) {
    const currency = this.normalizeCurrency(dto.currency);
    const amount = this.money(dto.amount);
    const minimum = MIN_DEPOSIT[currency] ?? 1;
    if (amount.lt(minimum)) {
      throw new BadRequestException(`Minimum deposit is ${minimum} ${currency}`);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, first_name: true, last_name: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const wallet = await this.getOrCreateWallet(this.prisma, userId, currency);
    if (!wallet.is_active) throw new ForbiddenException('This wallet is frozen. Contact support.');

    const reference = this.newReference(WALLET_DEPOSIT_REFERENCE_PREFIX);
    await this.prisma.walletTransaction.create({
      data: {
        wallet_id: wallet.id,
        user_id: userId,
        type: 'deposit',
        status: 'pending',
        amount,
        currency,
        reference,
        description: 'Wallet top-up',
        metadata: { provider: 'paystack' },
      },
    });

    try {
      const response = await axios.post<PaystackEnvelope<{ authorization_url: string; access_code: string; reference: string }>>(
        `${this.paystackBaseUrl}/transaction/initialize`,
        {
          email: user.email,
          amount: this.minorUnits(amount),
          currency,
          reference,
          callback_url: dto.callback_url,
          metadata: { user_id: userId, payment_type: 'wallet_deposit' },
        },
        { headers: this.paystackHeaders },
      );
      if (!response.data.status) throw new BadRequestException('Deposit initialization failed');

      return {
        message: 'Deposit initialized. Complete the payment to fund your wallet.',
        authorization_url: response.data.data.authorization_url,
        access_code: response.data.data.access_code,
        reference,
      };
    } catch (error) {
      await this.prisma.walletTransaction.updateMany({
        where: { reference, status: 'pending' },
        data: { status: 'failed', failure_reason: 'Could not start the payment' },
      });
      if (error instanceof BadRequestException) throw error;
      this.paystackFailure(error, 'Deposit initialization failed');
    }
  }

  async verifyDeposit(userId: string, role: string | undefined, reference: string) {
    const entry = await this.prisma.walletTransaction.findUnique({ where: { reference } });
    if (!entry || entry.type !== 'deposit') throw new NotFoundException('Deposit not found');
    if (entry.user_id !== userId && role !== 'admin') {
      throw new ForbiddenException('You are not authorized to verify this deposit');
    }
    if (entry.status !== 'pending') return this.actionResult(entry, 'Deposit already processed');

    let paystack: PaystackEnvelope<PaystackWalletEventData>;
    try {
      const response = await axios.get<PaystackEnvelope<PaystackWalletEventData>>(
        `${this.paystackBaseUrl}/transaction/verify/${encodeURIComponent(reference)}`,
        { headers: this.paystackHeaders },
      );
      paystack = response.data;
    } catch (error) {
      this.paystackFailure(error, 'Deposit verification failed');
    }
    if (!paystack.status || paystack.data.reference !== reference) {
      throw new BadRequestException('Deposit verification failed');
    }

    const outcome = String(paystack.data.status).toLowerCase();
    if (outcome === 'success') {
      await this.settleDeposit(entry, paystack.data);
    } else if (outcome === 'failed' || outcome === 'abandoned') {
      await this.prisma.walletTransaction.updateMany({
        where: { id: entry.id, status: 'pending' },
        data: { status: 'failed', failure_reason: `Payment ${outcome}` },
      });
    }

    const fresh = await this.prisma.walletTransaction.findUniqueOrThrow({ where: { id: entry.id } });
    return this.actionResult(fresh, fresh.status === 'pending' ? 'Payment is still pending' : undefined);
  }

  /** Called by the Paystack webhook for `charge.success` events whose reference starts with DMH-WLT-. */
  async handleChargeWebhook(data: PaystackWalletEventData) {
    const reference = String(data.reference ?? '');
    const entry = await this.prisma.walletTransaction.findUnique({ where: { reference } });
    if (!entry || entry.type !== 'deposit') {
      this.logger.warn(`Wallet webhook for unknown deposit reference: ${reference}`);
      return { message: 'Deposit not found' };
    }
    if (entry.status !== 'pending') return { message: 'Deposit already processed' };
    if (String(data.status).toLowerCase() !== 'success') return { message: 'Event ignored' };

    await this.settleDeposit(entry, data);
    return { message: 'Deposit processed' };
  }

  /**
   * Credits the wallet exactly once. The "claim" below flips pending -> completed;
   * only the caller that wins the flip adds the money, so a webhook and a
   * manual verify arriving together can never double-credit.
   */
  private async settleDeposit(entry: WalletTransaction, paystack: PaystackWalletEventData) {
    const expectedMinor = this.minorUnits(entry.amount);
    if (paystack.amount !== expectedMinor || String(paystack.currency).toUpperCase() !== entry.currency) {
      this.logger.error(
        `Wallet deposit mismatch for ${entry.reference}: expected ${expectedMinor} ${entry.currency}, got ${paystack.amount} ${paystack.currency}`,
      );
      await this.prisma.walletTransaction.updateMany({
        where: { id: entry.id, status: 'pending' },
        data: { status: 'failed', failure_reason: 'Amount or currency mismatch - manual review required' },
      });
      return false;
    }

    return this.prisma.$transaction(async (tx) => {
      const claim = await tx.walletTransaction.updateMany({
        where: { id: entry.id, status: 'pending', type: 'deposit' },
        data: {
          status: 'completed',
          completed_at: new Date(),
          metadata: {
            ...this.asRecord(entry.metadata),
            paystack_transaction_id: paystack.id ?? null,
            paid_at: paystack.paid_at ?? null,
            channel: paystack.channel ?? null,
          },
        },
      });
      if (claim.count !== 1) return false;

      const balance = await this.creditWallet(tx, entry.wallet_id, entry.amount);
      await tx.walletTransaction.update({ where: { id: entry.id }, data: { balance_after: balance } });
      return true;
    });
  }

  // ── WITHDRAW ────────────────────────────────────────────────

  async withdraw(userId: string, dto: WithdrawDto) {
    const currency = this.normalizeCurrency(dto.currency, WITHDRAWAL_CURRENCY);
    if (currency !== WITHDRAWAL_CURRENCY) {
      throw new BadRequestException(`Withdrawals are currently supported for ${WITHDRAWAL_CURRENCY} wallets only`);
    }

    const amount = this.money(dto.amount);
    const minimum = MIN_WITHDRAWAL[currency] ?? 1;
    if (amount.lt(minimum)) throw new BadRequestException(`Minimum withdrawal is ${minimum} ${currency}`);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        kyc_status: true,
        paystack_recipient_code: true,
        bank_name: true,
        bank_account_number: true,
        bank_account_name: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.kyc_status !== 'verified') {
      throw new ForbiddenException('Complete identity (KYC) verification before withdrawing');
    }
    if (!user.paystack_recipient_code) {
      throw new BadRequestException('Add a bank account before withdrawing');
    }

    const fee = this.money(this.withdrawalFee);
    const totalDebit = amount.plus(fee);
    const reference = this.newReference('dmh-wdr-', true);

    // Step 1: take the money out of the wallet FIRST and record it as pending.
    // Like putting cash in an envelope before posting it: if the post fails we can put it back.
    const entry = await this.prisma.$transaction(async (tx) => {
      const wallet = await this.getOrCreateWallet(tx, userId, currency);
      const balance = await this.debitWallet(tx, wallet.id, totalDebit);
      return tx.walletTransaction.create({
        data: {
          wallet_id: wallet.id,
          user_id: userId,
          type: 'withdrawal',
          status: 'pending',
          amount,
          fee,
          currency,
          balance_after: balance,
          reference,
          description: `Withdrawal to ${user.bank_name ?? 'bank account'}`,
          metadata: {
            bank_name: user.bank_name,
            account_name: user.bank_account_name,
            account_last4: user.bank_account_number?.slice(-4) ?? null,
          },
        },
      });
    });

    // Step 2: ask Paystack to send the money.
    try {
      const response = await axios.post<PaystackEnvelope<{ status: string; reference: string }>>(
        `${this.paystackBaseUrl}/transfer`,
        {
          source: 'balance',
          amount: this.minorUnits(amount),
          recipient: user.paystack_recipient_code,
          reason: 'DomyHeritage wallet withdrawal',
          currency,
          reference,
        },
        { headers: this.paystackHeaders },
      );

      const transferStatus = String(response.data.data?.status ?? '').toLowerCase();
      if (!response.data.status || transferStatus === 'failed') {
        await this.reverseWithdrawal(entry, 'failed', 'Transfer was rejected', ['pending']);
        throw new BadRequestException('Withdrawal could not be processed. Your wallet has not been charged.');
      }
      if (transferStatus === 'success') await this.completeWithdrawal(entry.id);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;

      if (error instanceof AxiosError && error.response && error.response.status < 500) {
        // Paystack clearly said "no" - safe to give the money back.
        await this.reverseWithdrawal(entry, 'failed', 'Transfer was rejected', ['pending']);
        this.paystackFailure(error, 'Withdrawal could not be processed');
      }

      // Timeout / 5xx: we cannot tell whether Paystack received it. Keep it pending;
      // the transfer webhook or GET /wallet/withdraw/verify/:reference settles it.
      this.logger.error(`Withdrawal ${reference} outcome unknown; left pending for reconciliation`, error);
    }

    const fresh = await this.prisma.walletTransaction.findUniqueOrThrow({ where: { id: entry.id } });
    return this.actionResult(
      fresh,
      fresh.status === 'completed'
        ? 'Withdrawal sent to your bank account'
        : 'Withdrawal is being processed. You will see it update shortly.',
    );
  }

  async verifyWithdrawal(userId: string, role: string | undefined, reference: string) {
    const entry = await this.prisma.walletTransaction.findUnique({ where: { reference } });
    if (!entry || entry.type !== 'withdrawal') throw new NotFoundException('Withdrawal not found');
    if (entry.user_id !== userId && role !== 'admin') {
      throw new ForbiddenException('You are not authorized to verify this withdrawal');
    }
    if (entry.status !== 'pending') return this.actionResult(entry, 'Withdrawal already processed');

    try {
      const response = await axios.get<PaystackEnvelope<{ status: string }>>(
        `${this.paystackBaseUrl}/transfer/verify/${encodeURIComponent(reference)}`,
        { headers: this.paystackHeaders },
      );
      const transferStatus = String(response.data.data?.status ?? '').toLowerCase();
      if (transferStatus === 'success') await this.completeWithdrawal(entry.id);
      else if (transferStatus === 'failed') await this.reverseWithdrawal(entry, 'failed', 'Transfer failed', ['pending']);
      else if (transferStatus === 'reversed') await this.reverseWithdrawal(entry, 'reversed', 'Transfer was reversed', ['pending', 'completed']);
    } catch (error) {
      if (error instanceof AxiosError && error.response?.status === 404) {
        // Paystack never heard of this transfer, so it is safe to refund.
        await this.reverseWithdrawal(entry, 'failed', 'Transfer was never created', ['pending']);
      } else {
        this.paystackFailure(error, 'Withdrawal verification failed');
      }
    }

    const fresh = await this.prisma.walletTransaction.findUniqueOrThrow({ where: { id: entry.id } });
    return this.actionResult(fresh, fresh.status === 'pending' ? 'Withdrawal is still processing' : undefined);
  }

  /** Called by the Paystack webhook for `transfer.success|failed|reversed`. */
  async handleTransferWebhook(event: string, data: PaystackWalletEventData) {
    const reference = String(data.reference ?? '');
    const entry = reference
      ? await this.prisma.walletTransaction.findUnique({ where: { reference } })
      : null;
    // Transfers we did not create here (e.g. escrow seller payouts) are not our business.
    if (!entry || entry.type !== 'withdrawal') return { message: 'Event ignored' };

    if (event === 'transfer.success') await this.completeWithdrawal(entry.id);
    else if (event === 'transfer.failed') await this.reverseWithdrawal(entry, 'failed', 'Transfer failed', ['pending']);
    else if (event === 'transfer.reversed') await this.reverseWithdrawal(entry, 'reversed', 'Transfer was reversed', ['pending', 'completed']);
    else return { message: 'Event ignored' };

    return { message: 'Withdrawal updated' };
  }

  private async completeWithdrawal(entryId: string) {
    const result = await this.prisma.walletTransaction.updateMany({
      where: { id: entryId, status: 'pending' },
      data: { status: 'completed', completed_at: new Date() },
    });
    return result.count === 1;
  }

  /** Marks a withdrawal failed/reversed and gives the money back, exactly once. */
  private async reverseWithdrawal(
    entry: Pick<WalletTransaction, 'id' | 'wallet_id' | 'amount' | 'fee'>,
    status: Extract<WalletTransactionStatus, 'failed' | 'reversed'>,
    reason: string,
    allowedFrom: WalletTransactionStatus[],
  ) {
    return this.prisma.$transaction(async (tx) => {
      const claim = await tx.walletTransaction.updateMany({
        where: { id: entry.id, type: 'withdrawal', status: { in: allowedFrom } },
        data: { status, failure_reason: reason },
      });
      if (claim.count !== 1) return false;
      await this.creditWallet(tx, entry.wallet_id, entry.amount.plus(entry.fee));
      return true;
    });
  }

  // ── EXCHANGE ────────────────────────────────────────────────

  async getExchangeQuote(dto: ExchangeQuoteQueryDto) {
    const from = this.normalizeCurrency(dto.from_currency);
    const to = this.normalizeCurrency(dto.to_currency);
    if (from === to) throw new BadRequestException('Choose two different currencies');

    const amount = this.money(dto.amount);
    if (amount.lte(0)) throw new BadRequestException('Amount must be greater than zero');

    const rate = await this.fx.getRate(from, to);
    const feePercent = this.exchangeFeePercent;
    const fee = this.money(amount.mul(feePercent).div(100));
    const receive = this.money(amount.minus(fee).mul(rate));
    if (receive.lte(0)) throw new BadRequestException('Amount is too small to exchange');

    return {
      from_currency: from,
      to_currency: to,
      amount: amount.toFixed(2),
      fee: fee.toFixed(2),
      rate: rate.toSignificantDigits(8).toString(),
      receive_amount: receive.toFixed(2),
      fee_percent: feePercent,
    };
  }

  async exchange(userId: string, dto: ExchangeDto) {
    // The server recomputes the rate; the client never supplies one.
    const quote = await this.getExchangeQuote(dto);
    const amount = new Prisma.Decimal(quote.amount);
    const fee = new Prisma.Decimal(quote.fee);
    const receive = new Prisma.Decimal(quote.receive_amount);
    const groupReference = this.newReference('DMH-FX-');

    await this.prisma.$transaction(async (tx) => {
      const source = await this.getOrCreateWallet(tx, userId, quote.from_currency);
      const target = await this.getOrCreateWallet(tx, userId, quote.to_currency);
      if (!target.is_active) throw new ForbiddenException('The destination wallet is frozen. Contact support.');

      const sourceBalance = await this.debitWallet(tx, source.id, amount);
      const targetBalance = await this.creditWallet(tx, target.id, receive);
      const now = new Date();
      const common = { user_id: userId, status: 'completed' as const, group_reference: groupReference, completed_at: now };

      await tx.walletTransaction.create({
        data: {
          ...common,
          wallet_id: source.id,
          type: 'exchange_out',
          amount,
          fee,
          currency: quote.from_currency,
          balance_after: sourceBalance,
          reference: `${groupReference}-OUT`,
          description: `Exchanged to ${quote.to_currency}`,
          metadata: { rate: quote.rate, to_currency: quote.to_currency, receive_amount: quote.receive_amount },
        },
      });
      await tx.walletTransaction.create({
        data: {
          ...common,
          wallet_id: target.id,
          type: 'exchange_in',
          amount: receive,
          currency: quote.to_currency,
          balance_after: targetBalance,
          reference: `${groupReference}-IN`,
          description: `Exchanged from ${quote.from_currency}`,
          metadata: { rate: quote.rate, from_currency: quote.from_currency, source_amount: quote.amount },
        },
      });
    });

    return { message: 'Exchange completed', group_reference: groupReference, quote };
  }

  // ── PAYMENTS FROM THE WALLET (used inside other modules' transactions) ──

  /**
   * Pays for something (rent, a booking) out of the wallet.
   *
   * Must be called INSIDE the caller's database transaction, so the money
   * leaves the wallet in the same all-or-nothing step that records the
   * purchase. Throws "Insufficient wallet balance" (and the whole purchase
   * rolls back) if the wallet cannot cover it.
   */
  async debitForPayment(
    db: Db,
    input: { userId: string; currency: string; amount: Money; reference: string; description: string; metadata?: Prisma.InputJsonObject },
  ): Promise<Money> {
    const wallet = await this.getOrCreateWallet(db, input.userId, input.currency);
    const balance = await this.debitWallet(db, wallet.id, input.amount);
    await db.walletTransaction.create({
      data: {
        wallet_id: wallet.id,
        user_id: input.userId,
        type: 'payment',
        status: 'completed',
        amount: input.amount,
        currency: input.currency,
        balance_after: balance,
        reference: `${input.reference}-WLT`,
        description: input.description,
        metadata: input.metadata,
        completed_at: new Date(),
      },
    });
    return balance;
  }

  /**
   * Returns money to the wallet when an escrow that was paid FROM the wallet is
   * refunded. Also meant to run inside the caller's database transaction.
   * The ledger reference is unique, so refunding the same payment twice fails loudly.
   */
  async refundPayment(
    db: Db,
    input: { userId: string; currency: string; amount: Money; reference: string; description: string },
  ): Promise<Money> {
    const wallet = await this.getOrCreateWallet(db, input.userId, input.currency);
    const balance = await this.creditWallet(db, wallet.id, input.amount);
    await db.walletTransaction.create({
      data: {
        wallet_id: wallet.id,
        user_id: input.userId,
        type: 'payment_refund',
        status: 'completed',
        amount: input.amount,
        currency: input.currency,
        balance_after: balance,
        reference: `${input.reference}-REFUND`,
        description: input.description,
        completed_at: new Date(),
      },
    });
    return balance;
  }

  // ── Shared response shape ───────────────────────────────────

  private async actionResult(entry: WalletTransaction, message?: string) {
    const wallet = await this.prisma.digitalWallet.findUnique({
      where: { id: entry.wallet_id },
      select: { balance: true },
    });
    return {
      message: message ?? `Transaction ${entry.status}`,
      status: entry.status,
      reference: entry.reference,
      balance: wallet ? wallet.balance.toFixed(2) : undefined,
    };
  }

  /** Exposed so other modules can tell if a reference belongs to the wallet. */
  isWalletDepositReference(reference: string | undefined): boolean {
    return !!reference && reference.startsWith(WALLET_DEPOSIT_REFERENCE_PREFIX);
  }
}