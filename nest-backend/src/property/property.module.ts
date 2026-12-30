import { Module } from '@nestjs/common';
import { PropertyController } from './property.controller';
import { PropertyService } from './property.service';
import { PropertyListingService } from './property-listing.service';
import { GeocodingModule } from '../geocoding/geocoding.module';

@Module({
  imports: [GeocodingModule],
  controllers: [PropertyController],
  providers: [PropertyService, PropertyListingService],
  exports: [PropertyService],
})
export class PropertyModule {}