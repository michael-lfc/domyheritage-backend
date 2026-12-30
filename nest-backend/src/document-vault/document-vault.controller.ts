import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  ParseEnumPipe,
  UploadedFile,
  UseInterceptors,
  UseFilters,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { DocumentStatus } from '@prisma/client';
import { DocumentVaultService } from './document-vault.service';
import { UploadVaultDocumentDto } from './dto/upload-document.dto';
import { VaultDocumentType } from './dto/document-type.enum';
import { UploadPrivateVaultDocumentDto } from './dto/upload-private-document.dto';
import { StatusReasonDto, OptionalStatusReasonDto } from './dto/status-reason.dto';
import {
  VaultDocumentDetailDto,
  UploadVaultDocumentResponseDto,
  MyDocumentsResponseDto,
  PropertyDocumentsResponseDto,
  AdminDocumentsResponseDto,
  VaultMessageResponseDto,
  VaultStatusChangeResponseDto,
} from './dto/responses/document-vault-response.dto';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { MAX_PRIVATE_DOCUMENT_SIZE } from '../upload/upload.service';
import { FileTooLargeFilter } from './file-too-large.filter';

@ApiTags('Document Vault')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Missing, invalid or expired access token' })
@Controller('document-vault')
export class DocumentVaultController {
  constructor(private readonly documentVaultService: DocumentVaultService) {}

  // ── PRIVATE FILE UPLOAD ──────────────────────────────────────
  @Post('upload-private')
  // Limit is shared with UploadService (4 MB because of Vercel's 4.5 MB body cap).
  @UseFilters(FileTooLargeFilter)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PRIVATE_DOCUMENT_SIZE } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'document_name', 'document_type'],
      properties: {
        file: { type: 'string', format: 'binary' },
        document_name: { type: 'string', example: 'Certificate of Occupancy' },
        document_type: {
          type: 'string',
          enum: Object.values(VaultDocumentType),
        },
        property_id: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiOperation({
    summary: 'Upload a private property document directly to the vault',
    description:
      'The file is stored as an authenticated Cloudinary asset. Only the returned protected download endpoint can access it. ' +
      'When property_id is given, who may upload depends on the document type: property/land documents (title deed, C of O, survey plan, ...) ' +
      'only by an admin, the property owner or the landlord; participant/transaction documents (proof of payment, ID, ...) also by someone ' +
      'with an offer, booking or payment on the property. A viewing alone never grants upload.',
  })
  @ApiSuccessResponse(UploadVaultDocumentResponseDto, {
    status: 201,
    description: 'Private document uploaded. Pending admin verification.',
  })
  @ApiResponse({ status: 400, description: 'Missing or unsupported file, or invalid fields' })
  @ApiResponse({ status: 413, description: 'File is larger than 4 MB' })
  @ApiResponse({
    status: 403,
    description:
      'This user may not attach this kind of document to this property (see the description above)',
  })
  @ApiResponse({ status: 404, description: 'Property not found' })
  uploadPrivateDocument(
    @UploadedFile() file: Express.Multer.File,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
    @Body() dto: UploadPrivateVaultDocumentDto,
  ) {
    return this.documentVaultService.uploadPrivateDocument(userId, userRole, dto, file);
  }

  // ── TEMPORARY LEGACY URL REGISTRATION ───────────────────────
  @Post('upload')
  @ApiOperation({
    summary: 'Register a legacy Cloudinary document URL',
    deprecated: true,
    description:
      'Temporary migration route for existing clients. New clients must use POST /document-vault/upload-private.',
  })
  @ApiSuccessResponse(UploadVaultDocumentResponseDto, {
    status: 201,
    description: 'Document registered through the deprecated route. Pending admin verification.',
  })
  @ApiResponse({
    status: 400,
    description: 'URL is not an HTTPS URL from the configured Cloudinary account',
  })
  @ApiResponse({
    status: 403,
    description:
      'This user may not attach this kind of document to this property: property/land documents need an admin, the owner or the landlord; participant documents also allow someone with an offer, booking or payment. A viewing alone never grants upload',
  })
  @ApiResponse({ status: 404, description: 'Property not found' })
  uploadLegacyDocument(
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
    @Body() dto: UploadVaultDocumentDto,
  ) {
    return this.documentVaultService.uploadLegacyDocument(userId, userRole, dto);
  }

  // ── GET MY DOCUMENTS ────────────────────────────────────────
  @Get('my-documents')
  @ApiOperation({ summary: 'Get all my documents in the vault' })
  @ApiSuccessResponse(MyDocumentsResponseDto, { description: 'List of my documents' })
  getMyDocuments(@GetUser('id') userId: string) {
    return this.documentVaultService.getMyDocuments(userId);
  }

  // ── GET PROPERTY DOCUMENTS ──────────────────────────────────
  @Get('property/:propertyId')
  @ApiOperation({
    summary: 'Get documents for a property',
    description:
      'Admins and the property owner/landlord see every document for the property. ' +
      'Everyone else only sees the documents they uploaded themselves.',
  })
  @ApiParam({ name: 'propertyId', description: 'Property UUID' })
  @ApiSuccessResponse(PropertyDocumentsResponseDto, { description: 'List of property documents' })
  @ApiResponse({ status: 400, description: 'propertyId is not a valid UUID' })
  @ApiResponse({ status: 404, description: 'Property not found' })
  getPropertyDocuments(
    @Param('propertyId', ParseUUIDPipe) propertyId: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.documentVaultService.getPropertyDocuments(propertyId, userId, userRole);
  }

  // ── ADMIN: GET ALL DOCUMENTS ────────────────────────────────
  @Get('admin/all')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Get all documents with status counts — Admin only' })
  @ApiQuery({ name: 'status', required: false, enum: ['pending', 'verified', 'rejected', 'revoked'] })
  @ApiQuery({ name: 'is_verified', required: false, enum: ['true', 'false'], description: 'Older filter; ignored when status is given' })
  @ApiSuccessResponse(AdminDocumentsResponseDto, {
    description: 'All documents with status counts',
  })
  @ApiResponse({ status: 400, description: 'status is not a valid value' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  getAllDocuments(
    @Query('is_verified') isVerified?: string,
    @Query('status', new ParseEnumPipe(DocumentStatus, { optional: true }))
    status?: DocumentStatus,
  ) {
    return this.documentVaultService.getAllDocuments(isVerified, status);
  }

  // ── PROTECTED DOCUMENT DOWNLOAD ─────────────────────────────
  @Get(':id/download')
  @ApiOperation({
    summary: 'Get a short-lived protected document URL',
    description: 'Authenticates and authorizes the caller, then returns a Cloudinary URL that expires after 10 minutes.',
  })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiResponse({ status: 200, description: 'Short-lived document URL returned' })
  @ApiResponse({ status: 403, description: 'Not allowed to download this document' })
  @ApiResponse({ status: 404, description: 'Document not found or has no private storage reference' })
  getDownloadUrl(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.documentVaultService.getDownloadUrl(documentId, userId, userRole);
  }

  // ── GET DOCUMENT BY ID ──────────────────────────────────────
  @Get(':id')
  @ApiOperation({ summary: 'Get a single document by ID (owner or admin only)' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiSuccessResponse(VaultDocumentDetailDto, { description: 'Document detail' })
  @ApiResponse({ status: 400, description: 'id is not a valid UUID' })
  @ApiResponse({ status: 403, description: 'Not allowed to view this document' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  getDocumentById(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.documentVaultService.getDocumentById(documentId, userId, userRole);
  }

  // ── ADMIN: STATUS CHANGES ───────────────────────────────────
  @Patch(':id/verify')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Verify a document — Admin only' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiSuccessResponse(VaultStatusChangeResponseDto, { description: 'Document verified' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  @ApiResponse({ status: 409, description: 'The document cannot be verified from its current status' })
  adminVerify(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
  ) {
    return this.documentVaultService.adminVerifyDocument(documentId, adminId);
  }

  @Patch(':id/reject')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Reject a document — Admin only' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiSuccessResponse(VaultStatusChangeResponseDto, { description: 'Document rejected' })
  @ApiResponse({ status: 400, description: 'Reason is required' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  @ApiResponse({ status: 409, description: 'The document cannot be rejected from its current status' })
  adminReject(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
    @Body() dto: StatusReasonDto,
  ) {
    return this.documentVaultService.adminRejectDocument(documentId, adminId, dto.reason);
  }

  @Patch(':id/revoke')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Revoke a verified document — Admin only' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiSuccessResponse(VaultStatusChangeResponseDto, { description: 'Document revoked' })
  @ApiResponse({ status: 400, description: 'Reason is required' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  @ApiResponse({ status: 409, description: 'The document cannot be revoked from its current status' })
  adminRevoke(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
    @Body() dto: StatusReasonDto,
  ) {
    return this.documentVaultService.adminRevokeDocument(documentId, adminId, dto.reason);
  }

  @Patch(':id/restore')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Restore a rejected/revoked document to pending — Admin only' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiSuccessResponse(VaultStatusChangeResponseDto, { description: 'Document restored to pending' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  @ApiResponse({ status: 409, description: 'The document cannot be restored from its current status' })
  adminRestore(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') adminId: string,
    @Body() dto: OptionalStatusReasonDto,
  ) {
    return this.documentVaultService.adminRestoreDocument(documentId, adminId, dto.reason);
  }

  // ── DELETE DOCUMENT ─────────────────────────────────────────
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a document (owner or admin only)' })
  @ApiParam({ name: 'id', description: 'Document UUID' })
  @ApiSuccessResponse(VaultMessageResponseDto, { description: 'Document deleted' })
  @ApiResponse({ status: 403, description: 'Not allowed to delete this document' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  @ApiResponse({ status: 409, description: 'Verified documents cannot be deleted' })
  deleteDocument(
    @Param('id', ParseUUIDPipe) documentId: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.documentVaultService.deleteDocument(documentId, userId, userRole);
  }
}