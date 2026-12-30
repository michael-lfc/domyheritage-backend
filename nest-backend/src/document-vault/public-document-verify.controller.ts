import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { DocumentVaultService } from './document-vault.service';
import { PublicVerifyResponseDto } from './dto/responses/document-vault-response.dto';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';

// PUBLIC controller: deliberately has NO JwtGuard, so anyone who scans a
// QR code can verify a document without logging in. Keep it separate from
// DocumentVaultController, which applies JwtGuard to the whole class.
@ApiTags('Document Vault')
@Controller('document-vault/verify')
export class PublicDocumentVerifyController {
  constructor(private readonly documentVaultService: DocumentVaultService) {}

  @Get(':token')
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary: 'Verify a document from its QR code — public, no login needed',
    description:
      'status "verified" means a DomyHeritage admin approved the document. ' +
      'status "pending" means it is registered but NOT verified. ' +
      'Never returns the file link, email addresses or internal IDs.',
  })
  @ApiParam({ name: 'token', description: '64-character token from the QR code link' })
  @ApiSuccessResponse(PublicVerifyResponseDto, {
    description: 'Document found — check the status field',
  })
  @ApiResponse({ status: 404, description: 'Document not found or QR code is invalid' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  verify(@Param('token') token: string) {
    return this.documentVaultService.verifyDocumentByToken(token);
  }
}