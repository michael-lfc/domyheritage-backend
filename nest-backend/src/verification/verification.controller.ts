import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Query,
  Param,
  UseGuards,
  UseFilters,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
  GoneException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
  ApiParam,
  ApiResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { CompleteLivenessDto } from './dto/complete-liveness.dto';
import { CompleteDocumentCaptureDto } from './dto/complete-document-capture.dto';
import { VerificationService } from './verification.service';

// Request DTOs
import { VerifyBvnDto } from './dto/verify-bvn.dto';
import { VerifyNinDto } from './dto/verify-nin.dto';
import { VerifyForeignIdentityDto } from './dto/verify-foreign-identity.dto';
import { DocumentTypeDto, UploadDocumentDto } from './dto/upload-document.dto';
import { RejectDocumentDto } from './dto/reject-document.dto';
import { KycVerificationMethodRequestDto } from './dto/verification-method.dto';
import { ReviewSelfieDto } from './dto/review-selfie.dto';

// Response DTOs
import { BvnVerificationResponseDto } from './dto/bvn-verification-response.dto';
import { NinVerificationResponseDto } from './dto/nin-verification-response.dto';
import { UploadDocumentResponseDto } from './dto/upload-document-response.dto';
import { VerificationStatusResponseDto } from './dto/verification-status-response.dto';
import { PendingVerificationPageDto } from './dto/pending-verification-response.dto';
import { VerificationMessageResponseDto } from './dto/verification-message-response.dto';
import { DocumentViewResponseDto } from './dto/document-view-response.dto';
import { SelfieVerificationResponseDto } from './dto/selfie-verification-response.dto';
import { SelfieViewResponseDto } from './dto/selfie-view-response.dto';
import { PaginationDto } from '../common/dto/pagination.dto';

// Guards & decorators
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';

// Shared with the Document Vault: same 4 MB limit and the same 413 message.
import { MAX_PRIVATE_DOCUMENT_SIZE } from '../upload/upload.service';
import { FileTooLargeFilter } from '../document-vault/file-too-large.filter';

// Each BVN/NIN attempt calls a paid external API, and repeated attempts
// could be used to guess numbers. 10 attempts per hour per IP.
const IDENTITY_CHECK_LIMIT = { long: { limit: 10, ttl: 60 * 60 * 1000 } };

// Each document upload is stored in Cloudinary. 20 uploads per hour per IP.
const DOCUMENT_UPLOAD_LIMIT = { long: { limit: 20, ttl: 60 * 60 * 1000 } };

@ApiTags('Verification')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing, invalid or expired access token' })
@Controller('verification')
export class VerificationController {
  constructor(
    private readonly verificationService: VerificationService,
  ) {}

  @Post('method')
  @ApiOperation({
    summary: 'Choose one KYC verification method',
    description:
      'Choose identity_number for BVN/NIN verification or document for manual identity-document review. The choice is exclusive once KYC activity starts.',
  })
  @ApiSuccessResponse(VerificationMessageResponseDto, {
    description: 'KYC verification method selected',
  })
  setVerificationMethod(
    @GetUser('id') userId: string,
    @Body() dto: KycVerificationMethodRequestDto,
  ) {
    return this.verificationService.setVerificationMethod(userId, dto);
  }

  @Post('bvn')
  @Throttle(IDENTITY_CHECK_LIMIT)
  @ApiOperation({
    summary: 'Verify BVN',
    description:
      'The BVN is checked against the provider and the name must match your account. ' +
      'It is never stored in plain text: only a keyed hash and the last 4 digits are kept.',
  })
  @ApiSuccessResponse(BvnVerificationResponseDto, { description: 'BVN verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid BVN, name mismatch, or provider error' })
  @ApiResponse({ status: 409, description: 'BVN already verified, or used by another account' })
  @ApiResponse({ status: 429, description: 'Too many attempts. Try again later.' })
  @ApiResponse({ status: 503, description: 'Identity provider unavailable. Try again later.' })
  verifyBvn(
    @GetUser('id') userId: string,
    @Body() dto: VerifyBvnDto,
  ) {
    return this.verificationService.verifyBvn(userId, dto);
  }

  @Post('nin')
  @Throttle(IDENTITY_CHECK_LIMIT)
  @ApiOperation({
    summary: 'Verify NIN',
    description:
      'The NIN is checked against the provider and the name must match your account. ' +
      'It is never stored in plain text: only a keyed hash and the last 4 digits are kept.',
  })
  @ApiSuccessResponse(NinVerificationResponseDto, { description: 'NIN verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid NIN, name mismatch, or provider error' })
  @ApiResponse({ status: 409, description: 'NIN already verified, or used by another account' })
  @ApiResponse({ status: 429, description: 'Too many attempts. Try again later.' })
  @ApiResponse({ status: 503, description: 'Identity provider unavailable. Try again later.' })
  verifyNin(
    @GetUser('id') userId: string,
    @Body() dto: VerifyNinDto,
  ) {
    return this.verificationService.verifyNin(userId, dto);
  }

  @Post('foreign-identity')
  @Throttle(IDENTITY_CHECK_LIMIT)
  @ApiOperation({
    summary: 'Verify a foreign identity number when a VOVE ID registry route is configured',
    description:
      'Routes by issuing country and identity type through the configured VOVE ID government registry routes. If no route exists or the result is inconclusive, the response instructs the client to use document upload fallback.',
  })
  @ApiSuccessResponse(VerificationMessageResponseDto, { description: 'Foreign identity result or document fallback instruction' })
  @ApiResponse({ status: 400, description: 'Invalid country, identity type, or identity number' })
  @ApiResponse({ status: 409, description: 'This identity number is already associated with another account' })
  verifyForeignIdentity(
    @GetUser('id') userId: string,
    @Body() dto: VerifyForeignIdentityDto,
  ) {
    return this.verificationService.verifyForeignIdentity(userId, dto);
  }

  // ── DOCUMENT ROUTE ───────────────────────────────────────────

  @Post('document/upload')
  @Throttle(DOCUMENT_UPLOAD_LIMIT)
  // Limit is shared with UploadService (4 MB because of Vercel's 4.5 MB body cap).
  @UseFilters(FileTooLargeFilter)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PRIVATE_DOCUMENT_SIZE } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'document_type'],
      properties: {
        file: { type: 'string', format: 'binary', description: 'PDF preferred; JPEG or PNG accepted as fallback. Maximum 4 MB.' },
        document_type: { type: 'string', enum: Object.values(DocumentTypeDto) },
        issuing_country: { type: 'string', example: 'NG', description: 'Issuing authority country code' },
        document_sides: { type: 'string', enum: ['identity_page', 'front_back'], description: 'Passport: identity_page. National ID/driver’s licence: front_back; include both sides in the single PDF or combined image.' },
        document_purpose: {
          type: 'string',
          enum: ['primary_identity', 'proof_of_address'],
          description: 'Optional; inferred from document_type',
        },
      },
    },
  })
  @ApiOperation({
    summary: 'Upload a KYC identity document',
    description:
      'Use only after choosing the document route. The file is stored as a private Cloudinary asset and is never ' +
      'returned to the user or exposed through a public link. PDF is the preferred format and is limited to 4 MB; JPEG ' +
      'and PNG are accepted as fallbacks. Upload the passport identity-information page, or both sides of a national ' +
      'ID/driver’s licence together in one PDF or combined image. Upload a primary identity document first; proof of ' +
      'address is optional and cannot verify an account by itself.',
  })
  @ApiSuccessResponse(UploadDocumentResponseDto, {
    status: 201,
    description: 'Document uploaded. Pending admin review.',
  })
  @ApiResponse({ status: 400, description: 'Missing or unsupported file, or invalid fields' })
  @ApiResponse({ status: 409, description: 'This account is using the BVN/NIN route' })
  @ApiResponse({ status: 413, description: 'File is larger than 4 MB' })
  @ApiResponse({ status: 429, description: 'Too many uploads. Try again later.' })
  uploadDocument(
    @GetUser('id') userId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadDocumentDto,
  ) {
    return this.verificationService.uploadDocument(userId, file, dto);
  }

  @Get('sdk/config')
  @ApiOperation({
    summary: 'Which in-app verification steps are enabled, and the public SDK key',
    description: 'Tells the app whether to run SDK liveness or document capture, plus the public VOVE ID SDK key and environment (Sandbox or Production). The public key is safe to expose; public_merchant_key is a legacy alias of public_key.',
  })
  getSdkConfig() {
    return this.verificationService.getSdkConfig();
  }

  @Post('liveness/session')
  @Throttle(IDENTITY_CHECK_LIMIT)
  @ApiOperation({
    summary: 'Start an in-app liveness session',
    description: 'Requires an uploaded identity document. Returns a DomyHeritage session_id for completion plus sdk_session_id and session_token for the VOVE ID SDK. The session is bound to your account and expires after 15 minutes.',
  })
  @ApiResponse({ status: 400, description: 'No uploaded identity document, or in-app liveness not enabled' })
  @ApiResponse({ status: 503, description: 'Identity provider unavailable. Try again later.' })
  startLivenessSession(@GetUser('id') userId: string) {
    return this.verificationService.startLivenessSession(userId);
  }

  @Post('liveness/complete')
  @Throttle(IDENTITY_CHECK_LIMIT)
  @ApiOperation({
    summary: 'Finish liveness: read the result from the provider and run face matching',
    description: 'The result is read from the provider server-side; the browser is not trusted. status is pending (call again in retry_after_seconds), failed, manual_review or completed.',
  })
  @ApiResponse({ status: 404, description: 'Session not found' })
  @ApiResponse({ status: 409, description: 'Session already used or expired' })
  completeLiveness(@GetUser('id') userId: string, @Body() dto: CompleteLivenessDto) {
    return this.verificationService.completeLiveness(userId, dto.session_id);
  }

  @Post('document/capture/session')
  @Throttle(IDENTITY_CHECK_LIMIT)
  @ApiOperation({
    summary: 'Start a user-bound VOVE ID document-capture session',
    description: 'Creates a VOVE ID verification session bound to the authenticated account. Start the VOVE ID SDK with the returned session_token and public_key, then send the same session_id when completing capture.',
  })
  @ApiResponse({ status: 400, description: 'Document capture is not enabled' })
  @ApiResponse({ status: 503, description: 'Identity provider unavailable' })
  startDocumentCaptureSession(@GetUser('id') userId: string) {
    return this.verificationService.startDocumentCaptureSession(userId);
  }

  @Post('document/capture/complete')
  @Throttle(IDENTITY_CHECK_LIMIT)
  @ApiOperation({
    summary: 'Finish in-app document capture',
    description: 'Requires the DomyHeritage session_id. Reads the result from VOVE ID using the server-issued session reference, never a browser-supplied id. While VOVE ID is still processing, the response has status "pending" and retry_after_seconds: call again after that delay. If the result cannot be confirmed, fallback_required is true and the user should upload the document instead.',
  })
  @ApiResponse({ status: 409, description: 'Capture result already used' })
  completeDocumentCapture(@GetUser('id') userId: string, @Body() dto: CompleteDocumentCaptureDto) {
    return this.verificationService.completeDocumentCapture(userId, dto);
  }

  @Get('checks/:userId')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'List all automated KYC checks and evidence for a user — Admin only',
    description: 'Includes liveness, face match, document analysis and AML results with their stored evidence, for manual review.',
  })
  @ApiParam({ name: 'userId', description: 'User UUID' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  getKycChecks(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.verificationService.getKycChecks(userId);
  }

  @Post('selfie/verify')
  @Throttle(IDENTITY_CHECK_LIMIT)
  @UseFilters(FileTooLargeFilter)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PRIVATE_DOCUMENT_SIZE } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description:
            'Selfie image (JPEG, PNG or WebP), up to 4 MB. Front-facing, well lit, one face, no filters.',
        },
      },
    },
  })
  @ApiOperation({
    summary: 'Run liveness and face matching on one selfie',
    description:
      'Runs the enabled selfie checks on the same selfie in a single request. The face is compared with the identity ' +
      'document you already uploaded (taken from private storage, never from this request). Approval counts only the ' +
      'results of this request. Anything unresolved stays pending for administrator review. ' +
      'A private copy of the selfie is kept so an administrator can review it manually; sending a new selfie ' +
      'replaces the earlier one.',
  })
  @ApiSuccessResponse(SelfieVerificationResponseDto, {
    status: 201,
    description: 'Selfie checks ran. See verified and message for the outcome.',
  })
  @ApiResponse({ status: 400, description: 'Not an image, no uploaded identity document, or selfie checks not enabled' })
  @ApiResponse({ status: 413, description: 'File is larger than 4 MB' })
  @ApiResponse({ status: 429, description: 'Too many attempts. Try again later.' })
  @ApiResponse({ status: 503, description: 'Identity provider unavailable. Try again later.' })
  verifySelfie(@GetUser('id') userId: string, @UploadedFile() file: Express.Multer.File) {
    return this.verificationService.verifySelfie(userId, file);
  }

  @Post('selfie/liveness')
  @ApiOperation({
    summary: 'Removed: standalone liveness check',
    deprecated: true,
    description: 'Liveness and face matching now run together on one selfie. Use POST /verification/selfie/verify.',
  })
  @ApiResponse({ status: 410, description: 'Route removed. Use POST /verification/selfie/verify' })
  removedLiveness(): never {
    throw new GoneException('This route has been removed. Use POST /verification/selfie/verify (multipart/form-data, field "file").');
  }

  @Post('face-match')
  @ApiOperation({
    summary: 'Removed: standalone face match',
    deprecated: true,
    description: 'The client-supplied document image allowed a different image than the analysed one. Use POST /verification/selfie/verify.',
  })
  @ApiResponse({ status: 410, description: 'Route removed. Use POST /verification/selfie/verify' })
  removedFaceMatch(): never {
    throw new GoneException('This route has been removed. Use POST /verification/selfie/verify (multipart/form-data, field "file").');
  }

  @Post('aml-screening')
  @Throttle(IDENTITY_CHECK_LIMIT)
  @ApiOperation({ summary: 'Run optional VOVE ID AML screening for the authenticated user' })
  screenAml(@GetUser('id') userId: string) {
    return this.verificationService.screenAml(userId);
  }

  @Post('document')
  @ApiOperation({
    summary: 'Removed: submit a KYC document by URL',
    deprecated: true,
    description:
      'This route accepted public file links, which exposed identity documents. Use POST /verification/document/upload instead.',
  })
  @ApiResponse({ status: 410, description: 'Route removed. Use POST /verification/document/upload' })
  removedUrlUpload(): never {
    throw new GoneException(
      'This route has been removed because it accepted public file links. Upload the file with POST /verification/document/upload (multipart/form-data) instead.',
    );
  }

  @Get('my-status')
  @ApiOperation({ summary: 'Get my KYC verification status' })
  @ApiSuccessResponse(VerificationStatusResponseDto, {
    description: 'KYC verification status retrieved successfully',
  })
  getMyVerificationStatus(@GetUser('id') userId: string) {
    return this.verificationService.getMyVerificationStatus(userId);
  }

  @Get('pending')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Get all pending verifications — Admin only',
    description:
      'Paginated list of primary identity documents waiting for review. Each item shows the automated check results ' +
      'and two flags: viewable (document file stored) and selfie_viewable (selfie stored). ' +
      'No file links are returned here; open files with the document/:id/view or selfie/:id/view endpoints.',
  })
  @ApiSuccessResponse(PendingVerificationPageDto, {
    description: 'Page of pending verification documents. Contains no file links.',
  })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  getPendingVerifications(@Query() pagination: PaginationDto) {
    return this.verificationService.getPendingVerifications(pagination);
  }

  @Get('aml/:userId')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'List AML screening results and evidence for a user — Admin only',
    description: 'Returns every AML check for the user including the stored PEP, sanctions, crime, associate and adverse-media hits for review.',
  })
  @ApiParam({ name: 'userId', description: 'User UUID' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  getAmlChecks(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.verificationService.getAmlChecks(userId);
  }

  @Get('document/:id/view')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Get a short-lived link to a KYC document — Admin only',
    description:
      'Checks that the caller is an admin, then returns a signed Cloudinary link that stops working after 5 minutes. ' +
      'Each request is logged with the admin id. Treat the link like a password: do not store, log or share it.',
  })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiSuccessResponse(DocumentViewResponseDto, {
    description: 'Short-lived document link returned',
  })
  @ApiResponse({ status: 400, description: 'id is not a valid UUID, or the record is a BVN/NIN check with no file' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({
    status: 404,
    description: 'Document not found, or uploaded before private storage (ask the user to resubmit)',
  })
  viewDocument(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
  ) {
    return this.verificationService.getDocumentViewUrl(documentId, adminId);
  }

  @Get('selfie/:id/view')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Get a short-lived link to a KYC selfie — Admin only',
    description:
      'Returns a signed link to the selfie the user submitted for this verification, so an admin can compare it with ' +
      'the identity document before using PATCH selfie/:id/approve or selfie/:id/reject. The link stops working after ' +
      '5 minutes. Every request writes an audit-log row (VIEW_KYC_SELFIE) with the admin id and the user id; if that ' +
      'row cannot be written no link is issued. Treat the link like a password: do not store, log or share it.',
  })
  @ApiParam({
    name: 'id',
    description: 'Primary identity verification document UUID (the id from GET /verification/pending), not the user id',
    example: 'c8d7a8f2-2f3b-4f8e-9f12-123456789abc',
  })
  @ApiSuccessResponse(SelfieViewResponseDto, { description: 'Short-lived selfie link returned' })
  @ApiResponse({ status: 400, description: 'id is not a valid UUID' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({
    status: 404,
    description:
      'Verification document not found, or no selfie is stored for it (ask the user to submit a new selfie)',
  })
  viewSelfie(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
  ) {
    return this.verificationService.getSelfieViewUrl(documentId, adminId);
  }

  @Patch('document/:id/approve')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Approve a verification document — Admin only' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiSuccessResponse(VerificationMessageResponseDto, {
    description: 'Document approved successfully',
  })
  @ApiResponse({ status: 400, description: 'id is not a valid UUID' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  approveDocument(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
  ) {
    return this.verificationService.updateDocumentStatus(
      documentId,
      'approved',
      adminId,
    );
  }

  @Patch('document/:id/reject')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Reject a verification document — Admin only',
    description:
      'An optional reason is shown to the user. BVN/NIN checks are automated and are not reviewed through this endpoint.',
  })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiSuccessResponse(VerificationMessageResponseDto, {
    description: 'Document rejected successfully',
  })
  @ApiResponse({ status: 400, description: 'id is not a valid UUID, or reason too long' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  rejectDocument(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
    @Body() dto: RejectDocumentDto,
  ) {
    return this.verificationService.updateDocumentStatus(
      documentId,
      'rejected',
      adminId,
      dto?.reason,
    );
  }

  @Patch('selfie/:id/approve')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Approve a selfie verification fallback — Admin only',
    description:
      'Manually approves the pending primary identity document after an admin reviews the selfie, identity document, and available VOVE ID verification results. The id is the verification document UUID.',
  })
  @ApiParam({
    name: 'id',
    description: 'Primary identity verification document UUID (not the user id)',
    example: 'c8d7a8f2-2f3b-4f8e-9f12-123456789abc',
  })
  @ApiSuccessResponse(VerificationMessageResponseDto, {
    description: 'Selfie fallback approved successfully',
  })
  @ApiResponse({ status: 400, description: 'id is invalid or the document has no selfie checks' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  approveSelfieFallback(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
  ) {
    return this.verificationService.reviewSelfie(documentId, 'approved', adminId);
  }

  @Patch('selfie/:id/reject')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Reject a selfie verification fallback — Admin only',
    description:
      'Manually rejects the pending primary identity document after reviewing the selfie and available VOVE ID results. The id is the verification document UUID.',
  })
  @ApiParam({
    name: 'id',
    description: 'Primary identity verification document UUID (not the user id)',
    example: 'c8d7a8f2-2f3b-4f8e-9f12-123456789abc',
  })
  @ApiBody({ type: ReviewSelfieDto, required: false })
  @ApiSuccessResponse(VerificationMessageResponseDto, {
    description: 'Selfie fallback rejected successfully',
  })
  @ApiResponse({ status: 400, description: 'id is invalid, the document has no selfie checks, or reason is too long' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  rejectSelfieFallback(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
    @Body() dto: ReviewSelfieDto,
  ) {
    return this.verificationService.reviewSelfie(documentId, 'rejected', adminId, dto?.reason);
  }
}