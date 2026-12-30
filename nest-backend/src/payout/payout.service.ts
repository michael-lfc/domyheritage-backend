import {
  Injectable,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AddBankAccountDto } from './dto/add-bank-account.dto';
import axios, { AxiosError } from 'axios';

// ── Paystack Response Interfaces ────────────────────────────
interface PaystackBankListResponse {
  status: boolean;
  data: { name: string; code: string; slug: string }[];
}

interface PaystackResolveAccountResponse {
  status: boolean;
  data: { account_number: string; account_name: string };
}

interface PaystackRecipientResponse {
  status: boolean;
  data: { recipient_code: string };
}

interface PaystackTransferResponse {
  status: boolean;
  data: { reference: string; status: string; amount: number };
}

interface PaystackRefundResponse {
  status: boolean;
  data: { status: string; amount: number };
}

@Injectable()
export class PayoutService {
  private readonly logger = new Logger(PayoutService.name);

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  private get paystackSecret(): string {
    const secret = this.config.get<string>('paystack.secretKey');
    if (!secret) throw new Error('Paystack secret key is not configured');
    return secret;
  }

  private get paystackBaseUrl(): string {
    return this.config.get<string>('paystack.baseUrl') ?? 'https://api.paystack.co';
  }

  private get paystackHeaders() {
    return {
      Authorization: `Bearer ${this.paystackSecret}`,
      'Content-Type': 'application/json',
    };
  }

  private handlePaystackError(error: unknown, defaultMessage: string): never {
    this.logger.error(`Paystack payout error: ${defaultMessage}`, error);
    if (error instanceof AxiosError) {
      const message = error.response?.data?.message ?? defaultMessage;
      throw new BadRequestException(`Paystack error: ${message}`);
    }
    throw new InternalServerErrorException(defaultMessage);
  }

  // ── GET LIST OF NIGERIAN BANKS ───────────────────────────────
  async getBankList() {
    try {
      const response = await axios.get<PaystackBankListResponse>(
        `${this.paystackBaseUrl}/bank?country=nigeria`,
        { headers: this.paystackHeaders },
      );
      return response.data.data;
    } catch (error) {
      this.handlePaystackError(error, 'Failed to fetch bank list');
    }
  }

  // ── ADD BANK ACCOUNT (creates Paystack Transfer Recipient) ──
  async addBankAccount(userId: string, dto: AddBankAccountDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    // Step 1: Resolve account number to confirm it's valid and get account name
    let resolvedAccount: PaystackResolveAccountResponse['data'];
    try {
      const resolveResponse = await axios.get<PaystackResolveAccountResponse>(
        `${this.paystackBaseUrl}/bank/resolve?account_number=${dto.account_number}&bank_code=${dto.bank_code}`,
        { headers: this.paystackHeaders },
      );
      resolvedAccount = resolveResponse.data.data;
    } catch (error) {
      this.handlePaystackError(error, 'Could not verify bank account details');
    }

    // Step 2: Create a Transfer Recipient on Paystack
    let recipient: PaystackRecipientResponse;
    try {
      const recipientResponse = await axios.post<PaystackRecipientResponse>(
        `${this.paystackBaseUrl}/transferrecipient`,
        {
          type: 'nuban',
          name: resolvedAccount.account_name,
          account_number: dto.account_number,
          bank_code: dto.bank_code,
          currency: 'NGN',
        },
        { headers: this.paystackHeaders },
      );
      recipient = recipientResponse.data;
    } catch (error) {
      this.handlePaystackError(error, 'Failed to register bank account for payouts');
    }

    if (!recipient.status) {
      throw new BadRequestException('Failed to register bank account');
    }

    // Step 3: Save to user record
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        bank_name: dto.bank_name,
        bank_code: dto.bank_code,
        bank_account_number: dto.account_number,
        bank_account_name: resolvedAccount.account_name,
        paystack_recipient_code: recipient.data.recipient_code,
      },
    });

    this.logger.log(`Bank account added for user ${userId}`);

    return {
      message: 'Bank account added successfully.',
      bank_details: {
        bank_name: dto.bank_name,
        account_number: dto.account_number,
        account_name: resolvedAccount.account_name,
      },
    };
  }

  // ── GET MY BANK DETAILS ──────────────────────────────────────
  async getMyBankDetails(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        bank_name: true,
        bank_code: true,
        bank_account_number: true,
        bank_account_name: true,
        paystack_recipient_code: true,
      },
    });

    if (!user) throw new NotFoundException('User not found');

    return {
      has_bank_account: !!user.paystack_recipient_code,
      bank_name: user.bank_name,
      bank_account_number: user.bank_account_number,
      bank_account_name: user.bank_account_name,
    };
  }

  // ── PAYOUT TO SELLER (called internally by escrow release) ──
  async payoutToSeller(sellerId: string, amount: number, reason: string) {
    const seller = await this.prisma.user.findUnique({ where: { id: sellerId } });
    if (!seller) throw new NotFoundException('Seller not found');

    if (!seller.paystack_recipient_code) {
      throw new BadRequestException(
        'Seller has not added a bank account. Cannot process payout.',
      );
    }

    const amountInKobo = Math.round(amount * 100);

    let transferResponse: PaystackTransferResponse;
    try {
      const response = await axios.post<PaystackTransferResponse>(
        `${this.paystackBaseUrl}/transfer`,
        {
          source: 'balance',
          amount: amountInKobo,
          recipient: seller.paystack_recipient_code,
          reason,
        },
        { headers: this.paystackHeaders },
      );
      transferResponse = response.data;
    } catch (error) {
      this.handlePaystackError(error, 'Failed to process payout to seller');
    }

    if (!transferResponse.status) {
      throw new BadRequestException('Payout to seller failed');
    }

    this.logger.log(
      `Payout of ₦${amount} sent to seller ${sellerId}. Reference: ${transferResponse.data.reference}`,
    );

    return {
      reference: transferResponse.data.reference,
      status: transferResponse.data.status,
      amount,
    };
  }

  // ── REFUND TO BUYER (called internally by escrow refund) ────
  async refundToBuyer(paystackTransactionReference: string, amount: number) {
    const amountInKobo = Math.round(amount * 100);

    let refundResponse: PaystackRefundResponse;
    try {
      const response = await axios.post<PaystackRefundResponse>(
        `${this.paystackBaseUrl}/refund`,
        {
          transaction: paystackTransactionReference,
          amount: amountInKobo,
        },
        { headers: this.paystackHeaders },
      );
      refundResponse = response.data;
    } catch (error) {
      this.handlePaystackError(error, 'Failed to process refund to buyer');
    }

    if (!refundResponse.status) {
      throw new BadRequestException('Refund to buyer failed');
    }

    this.logger.log(
      `Refund of ₦${amount} processed for transaction ${paystackTransactionReference}`,
    );

    return {
      status: refundResponse.data.status,
      amount,
    };
  }
}