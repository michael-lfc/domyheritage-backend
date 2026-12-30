import { Module } from '@nestjs/common';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { GovernanceController } from './governance.controller';
import { GovernanceService } from './governance.service';

@Module({
  controllers: [GovernanceController],
  providers: [GovernanceService, CronSecretGuard],
  exports: [GovernanceService],
})
export class GovernanceModule {}