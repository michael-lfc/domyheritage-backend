import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminRegistrationController } from './admin-registration.controller';
import { AdminRegistrationService } from './admin-registration.service';

@Module({
  controllers: [AdminController, AdminRegistrationController],
  providers: [AdminService, AdminRegistrationService],
  exports: [AdminService],
})
export class AdminModule {}