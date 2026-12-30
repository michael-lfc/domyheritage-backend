import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MapsController } from './maps.controller';
import { MapsService } from './maps.service';
import { GoogleRoutesClient } from './google/google-routes.client';

// PrismaModule and CacheModule are registered globally in AppModule,
// so they do not need to be imported here.
@Module({
  imports: [ConfigModule],
  controllers: [MapsController],
  providers: [MapsService, GoogleRoutesClient],
  exports: [MapsService],
})
export class MapsModule {}