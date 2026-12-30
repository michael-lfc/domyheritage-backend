import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PropertyInvestmentController } from './property-investment.controller';
import { PropertyInvestmentService } from './property-investment.service';

@Module({
  imports: [PrismaModule],
  controllers: [PropertyInvestmentController],
  providers: [PropertyInvestmentService],
  exports: [PropertyInvestmentService],
})
export class PropertyInvestmentModule {}