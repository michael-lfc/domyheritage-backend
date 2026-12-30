import { Module } from '@nestjs/common';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { RentReconciliationController } from './rent-reconciliation.controller';
import { RentReconciliationService } from './rent-reconciliation.service';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { WalletModule } from '../wallet/wallet.module';

@Module({
  imports: [WalletModule],
  controllers: [PaymentController, RentReconciliationController],
  providers: [PaymentService, RentReconciliationService, CronSecretGuard],
  exports: [PaymentService],
})
export class PaymentModule {}