import { Module } from '@nestjs/common';
import { DocumentVaultController } from './document-vault.controller';
import { PublicDocumentVerifyController } from './public-document-verify.controller';
import { DocumentVaultService } from './document-vault.service';
import { UploadModule } from '../upload/upload.module';

@Module({
  imports: [UploadModule],
  controllers: [DocumentVaultController, PublicDocumentVerifyController],
  providers: [DocumentVaultService],
  exports: [DocumentVaultService],
})
export class DocumentVaultModule {}
