import { Injectable, BadRequestException, UnauthorizedException, Logger, Inject, Optional } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UpdatePropertyStatusDto } from './dto/update-property-status.dto';
import { NotFoundException } from '../common/exceptions/not-found.exception';
import { PaginationDto } from '../common/dto/pagination.dto';
import { AdminDeleteAccountDto, DeletionType } from './dto/admin-delete-account.dto';
import { MailService } from '../mail/mail.service';
import { deletedEmailPlaceholder, softDeleteUser } from '../user/account-deletion.policy';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
    @Optional() @Inject(CACHE_MANAGER) private cacheManager?: Cache,
  ) {}

  // ── GET ALL ADMINS ──────────────────────────────────────────
  async getAllAdmins() {
    const admins = await this.prisma.user.findMany({
      where: { role: 'admin' },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        status: true,
        created_at: true,
      },
    });

    return admins;
  }

  // ── GET ALL CUSTOMERS ───────────────────────────────────────
  async getAllCustomers(dto: PaginationDto) {
    const { page = 1, limit = 10, search } = dto;
    const skip = (page - 1) * limit;

    const where: any = {
      role: { in: ['user', 'agent'] },
      is_deleted: false,
    };

    if (search) {
      where.OR = [
        { first_name: { contains: search, mode: 'insensitive' } },
        { last_name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          first_name: true,
          last_name: true,
          email: true,
          role: true,
          status: true,
          is_verified: true,
          phone: true,
          avatar: true,
          created_at: true,
          is_deleted: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: users,
      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    };
  }

  // ── GET USER METRICS ────────────────────────────────────────
  async getUserMetrics() {
    const [
      totalUsers,
      totalAgents,
      activeUsers,
      suspendedUsers,
      verifiedUsers,
      newUsersThisMonth,
      deletedUsers,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: 'user', is_deleted: false } }),
      this.prisma.user.count({ where: { role: 'agent', is_deleted: false } }),
      this.prisma.user.count({ where: { status: 'active', is_deleted: false } }),
      this.prisma.user.count({ where: { status: 'suspended', is_deleted: false } }),
      this.prisma.user.count({ where: { is_verified: true, is_deleted: false } }),
      this.prisma.user.count({
        where: {
          created_at: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
          is_deleted: false,
        },
      }),
      this.prisma.user.count({ where: { is_deleted: true } }),
    ]);

    return {
      total_users: totalUsers,
      total_agents: totalAgents,
      active_users: activeUsers,
      suspended_users: suspendedUsers,
      verified_users: verifiedUsers,
      new_users_this_month: newUsersThisMonth,
      deleted_users: deletedUsers,
    };
  }

  // ── GET PENDING PROPERTIES ──────────────────────────────────
  async getPendingProperties(dto: PaginationDto) {
    const { page = 1, limit = 10 } = dto;
    const skip = (page - 1) * limit;

    const [properties, total] = await Promise.all([
      this.prisma.property.findMany({
        where: { status: 'pending' },
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          images: true,
          user: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              email: true,
              phone: true,
            },
          },
        },
      }),
      this.prisma.property.count({ where: { status: 'pending' } }),
    ]);

    return {
      data: properties,
      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    };
  }

  // ── UPDATE USER STATUS ──────────────────────────────────────
  async updateUserStatus(dto: UpdateUserStatusDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: dto.id },
    });

    if (!user) throw new NotFoundException('User not found');
    if (user.is_deleted) throw new BadRequestException('Cannot update deleted user');

    const updated = await this.prisma.user.update({
      where: { id: dto.id },
      data: { status: dto.status },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        status: true,
      },
    });

    return {
      message: `User ${dto.status === 'suspended' ? 'suspended' : 'activated'} successfully`,
      user: updated,
    };
  }

  // ── UPDATE PROPERTY STATUS ──────────────────────────────────
  async updatePropertyStatus(dto: UpdatePropertyStatusDto) {
    const property = await this.prisma.property.findUnique({
      where: { id: dto.id },
    });

    if (!property) throw new NotFoundException('Property not found');

    const updated = await this.prisma.property.update({
      where: { id: dto.id },
      data: {
        status: dto.status,
        // Keep the legacy property verification flag aligned with the
        // authoritative workflow status used by the admin UI.
        is_verified: dto.status === 'approved',
      },
      select: {
        id: true,
        property_title: true,
        status: true,
        updated_at: true,
      },
    });

    // PropertyService caches public listings by a shared version key. Bump
    // that version so an approval/rejection is visible immediately.
    if (this.cacheManager) {
      const versionKey = 'properties:cache-version';
      const currentVersion = (await this.cacheManager.get<number>(versionKey)) ?? 1;
      await this.cacheManager.set(versionKey, currentVersion + 1);
      await this.cacheManager.del(`property:${dto.id}`);
    }

    return {
      message: `Property ${dto.status} successfully`,
      property: updated,
    };
  }

  // ── ADMIN DELETE USER ACCOUNT ──────────────────────────────
  async adminDeleteUserAccount(
    adminId: string,
    targetUserId: string,
    dto: AdminDeleteAccountDto,
  ) {
    // ── 1. VALIDATE ADMIN ──────────────────────────────────
    const admin = await this.validateAdmin(adminId);

    // ── 2. VALIDATE TARGET USER ───────────────────────────
    const user = await this.validateTargetUser(targetUserId);

    // ── 3. CHECK CONFIRMATION ─────────────────────────────
    if (!dto.confirm) {
      throw new BadRequestException(
        'Please confirm deletion by setting confirm: true',
      );
    }

    // ── 4. VALIDATE DELETION ELIGIBILITY ──────────────────
    const pendingProperties = await this.validateDeletionEligibility(user, adminId);

    // ── 5. PERFORM DELETION ──────────────────────────────
    const deletedEmail = user.email;
    const userName = `${user.first_name} ${user.last_name}`;

    await this.prisma.$transaction(async (tx) => {
      if (dto.type === DeletionType.HARD) {
        await this.performHardDelete(tx, adminId, targetUserId, user, userName, dto);
      } else {
        await this.performSoftDelete(tx, adminId, targetUserId, deletedEmail, dto);
      }

      await this.createAuditLog(
        tx,
        adminId,
        targetUserId,
        deletedEmail,
        userName,
        pendingProperties,
        dto,
        user
      );
    });

    // ── 6. SEND EMAIL NOTIFICATION ──────────────────────
    await this.sendDeletionEmail(
      admin,
      deletedEmail,
      userName,
      dto,
      targetUserId
    );

    // ── 7. LOG SUCCESS ──────────────────────────────────────
    this.logger.log(
      `Admin ${adminId} (${admin.email}) ${dto.type} deleted account ${targetUserId} (${deletedEmail}). Reason: ${dto.reason}`,
    );

    return this.buildDeletionResponse(targetUserId, deletedEmail, dto);
  }

  // ── BULK DELETE USERS ──────────────────────────────────────
  async adminBulkDeleteAccounts(
    adminId: string,
    targetUserIds: string[],
    dto: AdminDeleteAccountDto
  ) {
    if (!targetUserIds || targetUserIds.length === 0) {
      throw new BadRequestException('No user IDs provided for bulk deletion');
    }

    // Validate admin once
    await this.validateAdmin(adminId);

    const results = await Promise.allSettled(
      targetUserIds.map(userId =>
        this.adminDeleteUserAccount(adminId, userId, dto)
      )
    );

    const successful = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;

    return {
      total: targetUserIds.length,
      successful,
      failed,
      results: results.map((r, index) => ({
        user_id: targetUserIds[index],
        success: r.status === 'fulfilled',
        ...(r.status === 'rejected' && { 
          error: r.reason?.message || 'Unknown error' 
        })
      }))
    };
  }

  // ── GET DELETION AUDIT LOGS ─────────────────────────────────
  async getDeletionAuditLogs(dto: PaginationDto) {
    const { page = 1, limit = 10 } = dto;
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: { action: 'DELETE_ACCOUNT' },
        skip,
        take: limit,
        orderBy: { timestamp: 'desc' },
        include: {
          admin: {
            select: {
              id: true,
              email: true,
              first_name: true,
              last_name: true,
            },
          },
          user: {
            select: {
              id: true,
              email: true,
              first_name: true,
              last_name: true,
              original_email: true,
            },
          },
        },
      }),
      this.prisma.auditLog.count({
        where: { action: 'DELETE_ACCOUNT' },
      }),
    ]);

    return {
      data: logs,
      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    };
  }

  // ── GET DELETED EMAILS ──────────────────────────────────────
  async getDeletedEmails(dto: PaginationDto) {
    const { page = 1, limit = 10 } = dto;
    const skip = (page - 1) * limit;

    const [deletedEmails, total] = await Promise.all([
      this.prisma.deletedEmail.findMany({
        skip,
        take: limit,
        orderBy: { deleted_at: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              original_email: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.deletedEmail.count(),
    ]);

    return {
      data: deletedEmails,
      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    };
  }

  // ── GET DELETION STATISTICS ─────────────────────────────────
  async getDeletionStats() {
    const [totalDeletions, softDeletions, hardDeletions, todayDeletions, totalDeletedEmails] = await Promise.all([
      this.prisma.auditLog.count({
        where: { action: 'DELETE_ACCOUNT' },
      }),
      this.prisma.auditLog.count({
        where: {
          action: 'DELETE_ACCOUNT',
          type: 'soft',
        },
      }),
      this.prisma.auditLog.count({
        where: {
          action: 'DELETE_ACCOUNT',
          type: 'hard',
        },
      }),
      this.prisma.auditLog.count({
        where: {
          action: 'DELETE_ACCOUNT',
          timestamp: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
          },
        },
      }),
      this.prisma.deletedEmail.count(),
    ]);

    return {
      total_deletions: totalDeletions,
      soft_deletions: softDeletions,
      hard_deletions: hardDeletions,
      today_deletions: todayDeletions,
      total_deleted_emails: totalDeletedEmails,
    };
  }

  // ── PRIVATE VALIDATION METHODS ──────────────────────────────

  private async validateAdmin(adminId: string) {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        email: true,
        first_name: true,
        last_name: true,
        role: true,
      },
    });

    if (!admin || admin.role !== 'admin') {
      throw new UnauthorizedException('Invalid admin credentials');
    }
    return admin;
  }

  private async validateTargetUser(targetUserId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: {
        wallets: true,
        subscription: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  private async validateDeletionEligibility(user: any, adminId: string) {
    // Self-deletion check
    if (adminId === user.id) {
      throw new BadRequestException('Admins cannot delete their own account');
    }

    // Admin deletion check
    if (user.role === 'admin') {
      throw new BadRequestException(
        'Admins cannot delete other admin accounts through this endpoint',
      );
    }

    // Already deleted check
    if (user.status === 'suspended' || user.is_deleted) {
      throw new BadRequestException('Account is already deactivated');
    }

    // Check active escrow
    const activeEscrowCount = await this.prisma.escrow.count({
      where: {
        status: { in: ['held', 'disputed', 'releasing', 'refunding'] },
        transaction: { user_id: user.id },
      },
    });

    if (activeEscrowCount > 0) {
      throw new BadRequestException(
        'Cannot delete this account while it has an active transaction in escrow. Resolve it first.',
      );
    }

    // Check active tenancy
    const activeTenancyCount = await this.prisma.tenantProfile.count({
      where: { 
        tenant_id: user.id, 
        is_active: true 
      },
    });

    if (activeTenancyCount > 0) {
      throw new BadRequestException(
        'Cannot delete this account while it has an active tenancy. Resolve it first.',
      );
    }

    // Check pending properties
    const pendingProperties = await this.prisma.property.count({
      where: {
        user_id: user.id,
        status: 'pending',
      },
    });

    if (pendingProperties > 0) {
      throw new BadRequestException(
        'Cannot delete this account while it has pending property listings. ' +
        'Reject or approve them first.',
      );
    }

    // Check wallet balance
    // A user can hold one wallet per currency; every one of them must be empty.
    const fundedWallet = (user.wallets ?? []).find((w: { balance: { toNumber(): number } }) => w.balance.toNumber() > 0);
    if (fundedWallet) {
      throw new BadRequestException(
        `Cannot delete this account while it has a wallet balance of ${fundedWallet.balance.toNumber()} ${fundedWallet.currency}. ` +
        'Withdraw or transfer the balance first.',
      );
    }

    // Check active subscription
    if (user.subscription && user.subscription.is_active) {
      throw new BadRequestException(
        'Cannot delete this account while it has an active subscription. ' +
        'Cancel the subscription first.',
      );
    }

    return pendingProperties;
  }

  // ── PRIVATE DELETION METHODS ────────────────────────────────

  private async performHardDelete(
    tx: any,
    adminId: string,
    userId: string,
    user: any,
    userName: string,
    dto: AdminDeleteAccountDto
  ) {
    await tx.auditLog.create({
      data: {
        admin_id: adminId,
        user_id: userId,
        action: 'HARD_DELETE_ACCOUNT',
        type: dto.type,
        reason: dto.reason,
        details: {
          email: user.email,
          name: userName,
          deleted_at: new Date(),
          wallet_balance: (user.wallets ?? []).reduce((sum: number, w: { balance: { toNumber(): number } }) => sum + w.balance.toNumber(), 0),
        },
      },
    });

    await tx.user.delete({
      where: { id: userId },
    });
  }

  private async performSoftDelete(
    tx: any,
    adminId: string,
    userId: string,
    deletedEmail: string,
    dto: AdminDeleteAccountDto
  ) {
    await softDeleteUser(
      tx,
      { id: userId, email: deletedEmail },
      { deletedBy: adminId, reason: dto.reason },
    );
  }

  private async createAuditLog(
    tx: any,
    adminId: string,
    userId: string,
    deletedEmail: string,
    userName: string,
    pendingProperties: number,
    dto: AdminDeleteAccountDto,
    user: any
  ) {
    await tx.auditLog.create({
      data: {
        admin_id: adminId,
        user_id: userId,
        action: 'DELETE_ACCOUNT',
        type: dto.type,
        reason: dto.reason,
        details: {
          user_email: deletedEmail,
          user_name: userName,
          deletion_type: dto.type,
          has_wallet: (user.wallets ?? []).length > 0,
          wallet_balance: (user.wallets ?? []).reduce((sum: number, w: { balance: { toNumber(): number } }) => sum + w.balance.toNumber(), 0),
          has_subscription: !!user.subscription,
          pending_properties: pendingProperties,
        },
      },
    });
  }

  // ── PRIVATE HELPER METHODS ──────────────────────────────────

  private async sendDeletionEmail(
    admin: any,
    deletedEmail: string,
    userName: string,
    dto: AdminDeleteAccountDto,
    targetUserId: string
  ) {
    try {
      await this.mailService.sendAccountDeletionNotification({
        to: deletedEmail,
        name: userName,
        reason: dto.reason,
        adminName: `${admin.first_name} ${admin.last_name}`,
        adminEmail: admin.email,
        deletionType: dto.type,
        canReactivate: dto.type === DeletionType.SOFT,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to send deletion email to ${deletedEmail}: ${errorMessage}`,
      );
      // Don't throw - email failure shouldn't stop deletion
    }
  }

  private buildDeletionResponse(
    targetUserId: string,
    deletedEmail: string,
    dto: AdminDeleteAccountDto
  ) {
    return {
      success: true,
      message: `User account ${dto.type === 'hard' ? 'permanently ' : ''}deleted successfully`,
      data: {
        user_id: targetUserId,
        email: dto.type === 'hard' ? deletedEmail : deletedEmailPlaceholder(targetUserId),
        deletion_type: dto.type,
        can_reactivate: dto.type === 'soft',
        deleted_at: new Date(),
      },
    };
  }
}
