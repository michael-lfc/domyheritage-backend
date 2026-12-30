import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { InspectionsController } from './inspections.controller';
import { InspectionsService } from './inspections.service';
import { InspectionMediaService } from './inspection-media.service';
import { InspectionStorageClient } from './storage/inspection-storage.client';

// PrismaModule is global (registered in AppModule).
@Module({
  imports: [ConfigModule],
  controllers: [InspectionsController],
  providers: [InspectionsService, InspectionMediaService, InspectionStorageClient],
  exports: [InspectionsService],
})
export class InspectionsModule {}