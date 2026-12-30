import { Module } from '@nestjs/common';
import { VerificationController } from './verification.controller';
import { VerificationService } from './verification.service';
import { VoveService } from './vove.service';
import { KycProviderService } from './kyc-provider.service';
import { PdfRendererService } from './pdf-renderer.service';
import { UploadModule } from '../upload/upload.module';

@Module({
  imports: [UploadModule],
  controllers: [VerificationController],
  providers: [VerificationService, VoveService, KycProviderService, PdfRendererService],
})
export class VerificationModule {}
