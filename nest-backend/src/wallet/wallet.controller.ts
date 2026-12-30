import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { ApiErrorResponses } from '../common/decorators/api-error-responses.decorator';
import { WalletService } from './wallet.service';
import { WalletPaymentService } from './wallet-payment.service';
import { PayWithWalletDto } from './dto/pay-with-wallet.dto';
import { InitializeDepositDto } from './dto/deposit.dto';
import { WithdrawDto } from './dto/withdraw.dto';
import { ExchangeDto, ExchangeQuoteQueryDto } from './dto/exchange.dto';
import { ListWalletTransactionsDto } from './dto/list-wallet-transactions.dto';
import {
  DepositInitializedDto,
  ExchangeQuoteDto,
  ExchangeResultDto,
  PaidFromWalletDto,
  WalletActionResultDto,
  WalletEntryListDto,
  WalletSummaryDto,
} from './dto/responses/wallet-responses.dto';

@ApiTags('Wallet')
@ApiBearerAuth('access-token')
@UseGuards(JwtGuard)
@Controller('wallet')
export class WalletController {
  constructor(
    private readonly wallet: WalletService,
    private readonly walletPayments: WalletPaymentService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Wallet summary: balance per currency plus funds held in escrow',
    description: 'Powers the balance card and the Escrow / Main sub-wallet rows on the wallet screen.',
  })
  @ApiSuccessResponse(WalletSummaryDto)
  @ApiErrorResponses({ 401: true })
  getSummary(@GetUser('id') userId: string) {
    return this.wallet.getSummary(userId);
  }

  @Get('transactions')
  @ApiOperation({
    summary: 'Wallet transaction history',
    description: 'Use `direction=in|out` for the All / In / Out tabs.',
  })
  @ApiSuccessResponse(WalletEntryListDto)
  @ApiErrorResponses({ 401: true })
  listTransactions(@GetUser('id') userId: string, @Query() query: ListWalletTransactionsDto) {
    return this.wallet.listTransactions(userId, query);
  }

  @Post('deposit')
  @ApiOperation({
    summary: 'Start a wallet deposit',
    description: 'Returns a Paystack checkout URL. The wallet is credited once Paystack confirms the payment (webhook or verify).',
  })
  @ApiBody({ type: InitializeDepositDto })
  @ApiSuccessResponse(DepositInitializedDto, { status: 201 })
  @ApiErrorResponses({ 400: 'Invalid amount or unsupported currency', 401: true, 403: 'Wallet frozen' })
  deposit(@GetUser('id') userId: string, @Body() dto: InitializeDepositDto) {
    return this.wallet.initializeDeposit(userId, dto);
  }

  @Get('deposit/verify/:reference')
  @ApiOperation({ summary: 'Confirm a deposit after the user returns from Paystack (safe to call repeatedly)' })
  @ApiParam({ name: 'reference', example: 'DMH-WLT-1790000000000-A1B2C3D4' })
  @ApiSuccessResponse(WalletActionResultDto)
  @ApiErrorResponses({ 401: true, 403: 'Not your deposit', 404: 'Deposit not found' })
  verifyDeposit(
    @GetUser('id') userId: string,
    @GetUser('role') role: string,
    @Param('reference') reference: string,
  ) {
    return this.wallet.verifyDeposit(userId, role, reference);
  }

  @Post('withdraw')
  @ApiOperation({
    summary: 'Withdraw wallet funds to the saved bank account',
    description:
      'NGN only. Requires verified KYC and a saved bank account (`POST /payout/bank-account`). ' +
      'The wallet is debited immediately and refunded automatically if the transfer fails.',
  })
  @ApiBody({ type: WithdrawDto })
  @ApiSuccessResponse(WalletActionResultDto, { status: 201 })
  @ApiErrorResponses({ 400: 'Insufficient balance, no bank account, or invalid amount', 401: true, 403: 'KYC not verified' })
  withdraw(@GetUser('id') userId: string, @Body() dto: WithdrawDto) {
    return this.wallet.withdraw(userId, dto);
  }

  @Get('withdraw/verify/:reference')
  @ApiOperation({ summary: 'Check a pending withdrawal with Paystack and settle it' })
  @ApiParam({ name: 'reference', example: 'dmh-wdr-1790000000000-a1b2c3d4' })
  @ApiSuccessResponse(WalletActionResultDto)
  @ApiErrorResponses({ 401: true, 403: 'Not your withdrawal', 404: 'Withdrawal not found' })
  verifyWithdrawal(
    @GetUser('id') userId: string,
    @GetUser('role') role: string,
    @Param('reference') reference: string,
  ) {
    return this.wallet.verifyWithdrawal(userId, role, reference);
  }

  @Post('pay')
  @ApiOperation({
    summary: 'Pay rent or a booking from the wallet (the "Digital Wallet" option at checkout)',
    description:
      'The price is always read from the stored rental application or booking, never from the client. ' +
      'Funds go into escrow exactly like a card payment, and the booking/application is updated immediately.',
  })
  @ApiBody({ type: PayWithWalletDto })
  @ApiSuccessResponse(PaidFromWalletDto, { status: 201 })
  @ApiErrorResponses({
    400: 'Insufficient wallet balance, approval missing, dates taken, or already paid',
    401: true,
    404: 'Rental application or booking not found',
  })
  pay(@GetUser('id') userId: string, @Body() dto: PayWithWalletDto) {
    return this.walletPayments.pay(userId, dto);
  }

  @Get('exchange/quote')
  @ApiOperation({ summary: 'Preview a currency exchange (rate, fee, amount received)' })
  @ApiSuccessResponse(ExchangeQuoteDto)
  @ApiErrorResponses({ 400: 'Unsupported currency pair, invalid amount, or exchange rate unavailable', 401: true })
  quote(@Query() query: ExchangeQuoteQueryDto) {
    return this.wallet.getExchangeQuote(query);
  }

  @Post('exchange')
  @ApiOperation({
    summary: 'Convert money between your wallets (e.g. NGN to USD)',
    description: 'The rate is always calculated by the server at the moment of the request.',
  })
  @ApiBody({ type: ExchangeDto })
  @ApiSuccessResponse(ExchangeResultDto, { status: 201 })
  @ApiErrorResponses({ 400: 'Insufficient balance, invalid pair, or exchange rate unavailable', 401: true })
  exchange(@GetUser('id') userId: string, @Body() dto: ExchangeDto) {
    return this.wallet.exchange(userId, dto);
  }
}