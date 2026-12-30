import { Module } from '@nestjs/common';
import { SecurityActivityController } from './security-activity.controller';
import { SecurityActivityService } from './security-activity.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SecurityActivityController],
  providers: [SecurityActivityService],
  exports: [SecurityActivityService],
})
export class SecurityActivityModule {}
