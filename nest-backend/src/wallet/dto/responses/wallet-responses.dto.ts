import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WalletBalanceDto {
  @ApiProperty({ example: 'NGN' }) currency!: string;
  @ApiProperty({ example: '600890.00' }) balance!: string;
  @ApiProperty({ description: 'Funds the user has paid into escrow that are not yet released', example: '1850000.00' })
  escrow_held!: string;
}

export class WalletSummaryDto {
  @ApiProperty({ example: 'NGN' }) default_currency!: string;
  @ApiProperty({ type: [WalletBalanceDto] }) balances!: WalletBalanceDto[];
  @ApiProperty({ type: [String], example: ['NGN', 'USD'] }) supported_currencies!: string[];
  @ApiProperty({ description: 'True when a bank account is saved, so withdrawals are possible' })
  can_withdraw!: boolean;
}

export class WalletEntryDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['deposit', 'withdrawal', 'exchange_in', 'exchange_out', 'payment', 'payment_refund'] }) type!: string;
  @ApiProperty({ enum: ['in', 'out'] }) direction!: string;
  @ApiProperty({ enum: ['pending', 'completed', 'failed', 'reversed'] }) status!: string;
  @ApiProperty({ example: '50000.00' }) amount!: string;
  @ApiProperty({ example: '0.00' }) fee!: string;
  @ApiProperty({ example: 'NGN' }) currency!: string;
  @ApiPropertyOptional({ nullable: true }) balance_after!: string | null;
  @ApiProperty() reference!: string;
  @ApiPropertyOptional({ nullable: true }) description!: string | null;
  @ApiPropertyOptional({ nullable: true }) failure_reason!: string | null;
  @ApiProperty() created_at!: string;
  @ApiPropertyOptional({ nullable: true }) completed_at!: string | null;
}

export class WalletEntryListMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() total_pages!: number;
}

export class WalletEntryListDto {
  @ApiProperty({ type: [WalletEntryDto] }) data!: WalletEntryDto[];
  @ApiProperty({ type: WalletEntryListMetaDto }) meta!: WalletEntryListMetaDto;
}

export class DepositInitializedDto {
  @ApiProperty() message!: string;
  @ApiProperty({ description: 'Redirect the user here to pay' }) authorization_url!: string;
  @ApiProperty() access_code!: string;
  @ApiProperty({ example: 'DMH-WLT-1790000000000-A1B2C3D4' }) reference!: string;
}

export class WalletActionResultDto {
  @ApiProperty() message!: string;
  @ApiProperty({ enum: ['pending', 'completed', 'failed', 'reversed'] }) status!: string;
  @ApiProperty() reference!: string;
  @ApiPropertyOptional({ description: 'Wallet balance after this action, when known' }) balance?: string;
}

export class ExchangeQuoteDto {
  @ApiProperty({ example: 'NGN' }) from_currency!: string;
  @ApiProperty({ example: 'USD' }) to_currency!: string;
  @ApiProperty({ example: '150000.00' }) amount!: string;
  @ApiProperty({ example: '1500.00', description: 'Platform fee, in from_currency' }) fee!: string;
  @ApiProperty({ example: '0.000667', description: 'Units of to_currency per 1 from_currency' }) rate!: string;
  @ApiProperty({ example: '99.00' }) receive_amount!: string;
  @ApiProperty({ example: 1 }) fee_percent!: number;
}

export class ExchangeResultDto {
  @ApiProperty() message!: string;
  @ApiProperty() group_reference!: string;
  @ApiProperty({ type: ExchangeQuoteDto }) quote!: ExchangeQuoteDto;
}

export class PaidFromWalletDto {
  @ApiProperty() message!: string;
  @ApiProperty({ example: 'in_escrow' }) status!: string;
  @ApiProperty({ example: 'DMH-WAL-1790000000000-A1B2C3D4' }) reference!: string;
  @ApiProperty({ example: '1500000.00' }) amount!: string;
  @ApiProperty({ example: 'NGN' }) currency!: string;
  @ApiProperty({ example: 'wallet' }) payment_method!: string;
  @ApiProperty({ example: '600890.00', description: 'Wallet balance after the payment' }) wallet_balance!: string;
}