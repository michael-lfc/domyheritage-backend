import {
  Controller,
  Get,
  Patch,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiOkResponse,
} from '@nestjs/swagger';

import { NotificationService } from './notification.service';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';

import {
  NotificationResponseDto,
  NotificationMessageResponseDto,
} from './dto/notification-response.dto';

@ApiTags('Notification')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('notification')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
  ) {}

  // ── GET MY NOTIFICATIONS ───────────────────────────────────

  @Get('my-notifications')
  @ApiOperation({
    summary: 'Get my notifications',
  })
  @ApiOkResponse({
    description: 'User notifications retrieved successfully',
    type: NotificationResponseDto,
    isArray: true,
  })
  getMyNotifications(
    @GetUser('id') userId: string,
  ) {
    return this.notificationService.getMyNotifications(userId);
  }

  // ── MARK ONE AS READ ────────────────────────────────────────

  @Patch(':id/read')
  @ApiOperation({
    summary: 'Mark a notification as read',
  })
  @ApiParam({
    name: 'id',
    description: 'Notification ID',
    example: 'abc123',
  })
  @ApiOkResponse({
    description: 'Notification marked as read successfully',
    type: NotificationMessageResponseDto,
  })
  markAsRead(
    @GetUser('id') userId: string,
    @Param('id') id: string,
  ) {
    return this.notificationService.markAsRead(userId, id);
  }

  // ── MARK ALL AS READ ───────────────────────────────────────

  @Patch('read-all')
  @ApiOperation({
    summary: 'Mark all notifications as read',
  })
  @ApiOkResponse({
    description: 'All notifications marked as read successfully',
    type: NotificationMessageResponseDto,
  })
  markAllAsRead(
    @GetUser('id') userId: string,
  ) {
    return this.notificationService.markAllAsRead(userId);
  }
}