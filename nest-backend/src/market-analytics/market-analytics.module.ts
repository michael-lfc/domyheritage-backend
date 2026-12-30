import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { MarketAnalyticsController } from './market-analytics.controller';
import { MarketAnalyticsService } from './market-analytics.service';

@Module({
  imports: [PrismaModule],
  controllers: [MarketAnalyticsController],
  providers: [MarketAnalyticsService],
  exports: [MarketAnalyticsService],
})
export class MarketAnalyticsModule {}