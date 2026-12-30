import {
  Controller,
  Get,
  Patch,
  Delete,
  Body,
  Query,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';

import { AdminService } from './admin.service';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UpdatePropertyStatusDto } from './dto/update-property-status.dto';

import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';

// ── ADD THESE IMPORTS ──────────────────────────────────────
import { AdminDeleteAccountDto } from './dto/admin-delete-account.dto';
import { DeleteAccountResponseDto } from '../user/dto/delete-response.dto';

import {
  AdminUserResponseDto,
  AdminCustomersResponseDto,
  AdminUserMetricsResponseDto,
  AdminPendingPropertiesResponseDto,
  UpdateUserStatusResponseDto,
  UpdatePropertyStatusResponseDto,
} from './dto/admin-response.dto';

@ApiTags('Admin')
@UseGuards(JwtGuard, RolesGuard)
@Roles('admin')
@ApiBearerAuth('access-token')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
  ) {}

  // ── GET ALL ADMINS ──────────────────────────────────────────
  @Get()
  @ApiOperation({
    summary: 'Get all admins',
    description: 'Returns all users with the admin role.',
  })
  @ApiOkResponse({
    description: 'Admins retrieved successfully',
    type: AdminUserResponseDto,
    isArray: true,
  })
  getAllAdmins() {
    return this.adminService.getAllAdmins();
  }

  // ── GET ALL CUSTOMERS ───────────────────────────────────────
  @Get('fetch-customer')
  @ApiOperation({
    summary: 'Get all customers with pagination',
    description: 'Returns paginated users and agents with optional search filtering.',
  })
  @ApiOkResponse({
    description: 'Customers retrieved successfully',
    type: AdminCustomersResponseDto,
  })
  getAllCustomers(
    @Query() dto: PaginationDto,
  ) {
    return this.adminService.getAllCustomers(dto);
  }

  // ── GET USER METRICS ────────────────────────────────────────
  @Get('user-metric')
  @ApiOperation({
    summary: 'Get user metrics and stats',
    description: 'Returns user and agent counts, active and suspended users, verified users, and new users registered this month.',
  })
  @ApiOkResponse({
    description: 'User metrics retrieved successfully',
    type: AdminUserMetricsResponseDto,
  })
  getUserMetrics() {
    return this.adminService.getUserMetrics();
  }

  // ── GET PENDING PROPERTIES ──────────────────────────────────
  @Get('fetch-pending-properties')
  @ApiOperation({
    summary: 'Get all pending property approvals',
    description: 'Returns paginated property listings awaiting administrator approval.',
  })
  @ApiOkResponse({
    description: 'Pending properties retrieved successfully',
    type: AdminPendingPropertiesResponseDto,
  })
  getPendingProperties(
    @Query() dto: PaginationDto,
  ) {
    return this.adminService.getPendingProperties(dto);
  }

  // ── UPDATE USER STATUS ──────────────────────────────────────
  @Patch('update-user-status')
  @ApiOperation({
    summary: 'Suspend or activate a user',
    description: 'Updates the account status of a user.',
  })
  @ApiOkResponse({
    description: 'User status updated successfully',
    type: UpdateUserStatusResponseDto,
  })
  updateUserStatus(
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.adminService.updateUserStatus(dto);
  }

  // ── UPDATE PROPERTY STATUS ──────────────────────────────────
  @Patch('update-property-status')
  @ApiOperation({
    summary: 'Approve or reject a property listing',
    description: 'Updates the approval status of a property listing.',
  })
  @ApiOkResponse({
    description: 'Property status updated successfully',
    type: UpdatePropertyStatusResponseDto,
  })
  updatePropertyStatus(
    @Body() dto: UpdatePropertyStatusDto,
  ) {
    return this.adminService.updatePropertyStatus(dto);
  }

  // ── ADMIN DELETE USER ACCOUNT ──────────────────────────────
  @Delete('user/:id')
  @ApiOperation({
    summary: 'Delete (deactivate) a user account — Admin only',
    description: 'Soft-deletes any non-admin user account. Requires a written reason for the audit ' +
      'trail. Blocked if the target user has an active escrow or an active tenancy. ' +
      'The account is deactivated, all sessions are logged out, and BVN/NIN are cleared; ' +
      'historical transaction and property records are preserved.',
  })
  @ApiParam({ name: 'id', description: 'Target user UUID to delete' })
  @ApiResponse({
    status: 200,
    description: 'User account deleted (deactivated) successfully.',
    type: DeleteAccountResponseDto,
    schema: {
      example: {
        success: true,
        data: { message: 'User account deleted successfully' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Active escrow/tenancy blocks deletion, or target is an admin' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  adminDeleteUserAccount(
    @GetUser('id') adminId: string,
    @Param('id') targetUserId: string,
    @Body() dto: AdminDeleteAccountDto,
  ) {
    return this.adminService.adminDeleteUserAccount(adminId, targetUserId, dto);
  }

  // ── 🆕 GET DELETION AUDIT LOGS ─────────────────────────────
  @Get('deletion-audit-logs')
  @ApiOperation({
    summary: 'Get audit logs for account deletions',
    description: 'Returns paginated audit logs of all account deletions.',
  })
  @ApiOkResponse({
    description: 'Audit logs retrieved successfully',
  })
  getDeletionAuditLogs(@Query() dto: PaginationDto) {
    return this.adminService.getDeletionAuditLogs(dto);
  }

  // ── 🆕 GET DELETED EMAILS ──────────────────────────────────
  @Get('deleted-emails')
  @ApiOperation({
    summary: 'Get all deleted email records',
    description: 'Returns paginated list of all emails that have been deleted.',
  })
  @ApiOkResponse({
    description: 'Deleted emails retrieved successfully',
  })
  getDeletedEmails(@Query() dto: PaginationDto) {
    return this.adminService.getDeletedEmails(dto);
  }

  // ── 🆕 GET DELETION STATISTICS ─────────────────────────────
  @Get('deletion-stats')
  @ApiOperation({
    summary: 'Get deletion statistics',
    description: 'Returns statistics about account deletions.',
  })
  @ApiOkResponse({
    description: 'Deletion statistics retrieved successfully',
  })
  getDeletionStats() {
    return this.adminService.getDeletionStats();
  }
}