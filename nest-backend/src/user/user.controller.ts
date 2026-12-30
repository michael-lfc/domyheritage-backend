import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Delete,
  Headers,
  HttpCode,
  Ip,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { isUUID } from 'class-validator';

import { UserService } from './user.service';
import { UploadService } from '../upload/upload.service';

import { UpdateUserDto } from './dto/update-user.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

import { DeleteAccountDto } from './dto/delete-account.dto';
import { DeleteAccountResponseDto } from './dto/delete-response.dto';

import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';

// Response DTOs
import { AvatarResponseDto } from './dto/responses/avatar-response.dto';
import { UserFavoriteListResponseDto } from './dto/responses/favorite-list-response.dto';
import { UserMessageResponseDto } from './dto/responses/message-response.dto';
import { NotificationListResponseDto } from './dto/responses/notification-list-response.dto';
import { UserPropertyListResponseDto } from './dto/responses/property-list-response.dto';
import { SubscriptionResponseDto } from './dto/responses/subscription-response.dto';
import { TransactionListResponseDto } from './dto/responses/transaction-list-response.dto';
import { UpdateUserResponseDto } from './dto/responses/update-user-response.dto';
import { UserProfileResponseDto } from './dto/responses/user-profile-response.dto';
import { WalletResponseDto } from './dto/responses/wallet-response.dto';

@ApiTags('User')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('user')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly uploadService: UploadService,
  ) {}

  // ── GET MY PROFILE ──────────────────────────────────────────
  @Get('fetch-user')
  @ApiOperation({ summary: 'Get logged in user profile' })
  @ApiSuccessResponse(UserProfileResponseDto, {
    status: 200,
    description: 'User profile returned successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  getMe(@GetUser('id') userId: string) {
    return this.userService.getMe(userId);
  }

  // ── UPDATE MY PROFILE ───────────────────────────────────────
  @Patch('update-me')
  @ApiOperation({ summary: 'Update logged in user profile' })
  @ApiSuccessResponse(UpdateUserResponseDto, {
    status: 200,
    description: 'Profile updated successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  updateMe(
    @GetUser('id') userId: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.userService.updateMe(userId, dto);
  }

  // ── UPDATE AVATAR ───────────────────────────────────────────
  @Post('update-avatar')
  @ApiOperation({ summary: 'Upload and update profile avatar' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiSuccessResponse(AvatarResponseDto, {
    status: 201,
    description: 'Avatar updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid file type or file size exceeds 2MB.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return cb(
            new BadRequestException('Only image files are allowed'),
            false,
          );
        }

        cb(null, true);
      },
      limits: {
        fileSize: 2 * 1024 * 1024,
      },
    }),
  )
  async updateAvatar(
    @GetUser('id') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const uploaded = await this.uploadService.uploadFile(file);

    return this.userService.updateAvatar(userId, uploaded.url);
  }

  // ── CHANGE PASSWORD ─────────────────────────────────────────
  @Patch('change-password')
  @ApiOperation({ summary: 'Change logged in user password' })
  @ApiSuccessResponse(UserMessageResponseDto, {
    status: 200,
    description: 'Password changed successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Current password is incorrect.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  changePassword(
    @GetUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.userService.changePassword(userId, dto);
  }

  // ── GET MY PROPERTIES ───────────────────────────────────────
  @Get('my-properties')
  @ApiOperation({
    summary: 'Get all properties listed by logged in user',
  })
  @ApiSuccessResponse(UserPropertyListResponseDto, {
    status: 200,
    description: 'List of user properties.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  getMyProperties(@GetUser('id') userId: string) {
    return this.userService.getMyProperties(userId);
  }

  // ── GET MY TRANSACTIONS ─────────────────────────────────────
  @Get('my-transactions')
  @ApiOperation({
    summary: 'Get all transactions of logged in user',
  })
  @ApiSuccessResponse(TransactionListResponseDto, {
    status: 200,
    description: 'List of user transactions.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  getMyTransactions(@GetUser('id') userId: string) {
    return this.userService.getMyTransactions(userId);
  }

  // ── GET MY FAVORITES ────────────────────────────────────────
  @Get('my-favorites')
  @ApiOperation({
    summary: 'Get all favorite properties of logged in user',
  })
  @ApiSuccessResponse(UserFavoriteListResponseDto, {
    status: 200,
    description: 'List of favorited properties.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  getMyFavorites(@GetUser('id') userId: string) {
    return this.userService.getMyFavorites(userId);
  }

  // ── GET MY NOTIFICATIONS ───────────────────────────────────
  @Get('my-notifications')
  @ApiOperation({
    summary: 'Get all notifications of logged in user',
  })
  @ApiSuccessResponse(NotificationListResponseDto, {
    status: 200,
    description: 'List of user notifications.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  getMyNotifications(@GetUser('id') userId: string) {
    return this.userService.getMyNotifications(userId);
  }

  // ── MARK NOTIFICATION AS READ ───────────────────────────────
  @Patch('notifications/:id/read')
  @ApiOperation({
    summary: 'Mark a notification as read',
  })
  @ApiParam({
    name: 'id',
    description: 'Notification UUID',
  })
  @ApiSuccessResponse(UserMessageResponseDto, {
    status: 200,
    description: 'Notification marked as read.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  @ApiResponse({
    status: 404,
    description: 'Notification not found.',
  })
  markNotificationRead(
    @GetUser('id') userId: string,
    @Param('id') notificationId: string,
  ) {
    return this.userService.markNotificationRead(
      userId,
      notificationId,
    );
  }

  // ── GET MY WALLET ───────────────────────────────────────────
  @Get('my-wallet')
  @ApiOperation({
    summary: 'Get logged in user digital wallet',
  })
  @ApiSuccessResponse(WalletResponseDto, {
    status: 200,
    description: 'User wallet returned.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  getMyWallet(@GetUser('id') userId: string) {
    return this.userService.getMyWallet(userId);
  }

  // ── GET MY SUBSCRIPTION ─────────────────────────────────────
  @Get('my-subscription')
  @ApiOperation({
    summary: 'Get logged in user active subscription',
  })
  @ApiSuccessResponse(SubscriptionResponseDto, {
    status: 200,
    description: 'User subscription returned.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized.',
  })
  getMySubscription(@GetUser('id') userId: string) {
    return this.userService.getMySubscription(userId);
  }

  // ── DELETE MY ACCOUNT ───────────────────────────────────────
  @Delete('account')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Delete my account',
    description:
      'Soft-deletes the logged-in user: login is disabled, every session and refresh token is revoked, ' +
      'and personal details (email, phone, address, BVN/NIN, bank details) are cleared. ' +
      'Financial, property, tenancy and audit records are kept. ' +
      'Refused while the user has open obligations: escrow, pending payments, wallet balance, ' +
      'active investments, tenancies, rent, rental applications, bookings, offers, negotiations, ' +
      'live listings, an active subscription, or open maintenance/work orders. ' +
      'A returning user may register again with the same email as a new account after normal verification. ' +
      'The previous deleted-email record remains available for audit and compliance purposes.',
  })
  @ApiResponse({
    status: 200,
    description: 'Account deleted.',
    type: DeleteAccountResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Wrong confirmation phrase, incorrect password, admin account, or deletion blocked (message lists every blocker).',
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid access token.',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found.',
  })
  @ApiResponse({
    status: 409,
    description: 'Account is already deleted.',
  })
  deleteAccount(
    @GetUser('id') userId: string,
    @GetUser('session_id') sessionId: string | undefined,
    @Body() dto: DeleteAccountDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.userService.deleteAccount(userId, dto, {
      ip_address: ip,
      user_agent: userAgent,
      session_id: sessionId && isUUID(sessionId) ? sessionId : null,
    });
  }
}
