import { Module } from '@nestjs/common';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';
import { FxRateService } from './fx-rate.service';
import { WalletPaymentService } from './wallet-payment.service';

@Module({
  controllers: [WalletController],
  providers: [WalletService, WalletPaymentService, FxRateService],
  exports: [WalletService],
})
export class WalletModule {}