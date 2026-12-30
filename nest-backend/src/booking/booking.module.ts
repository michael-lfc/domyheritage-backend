import { Module } from '@nestjs/common';
import { BookingController } from './booking.controller';
import { BookingService } from './booking.service';
import { RentalApplicationController } from './rental-application.controller';
import { RentalApplicationService } from './rental-application.service';
import { NegotiationController } from './negotiation.controller';
import { NegotiationService } from './negotiation.service';

@Module({
  controllers: [BookingController, RentalApplicationController, NegotiationController],
  providers: [BookingService, RentalApplicationService, NegotiationService],
  exports: [BookingService, RentalApplicationService, NegotiationService],
})
export class BookingModule {}