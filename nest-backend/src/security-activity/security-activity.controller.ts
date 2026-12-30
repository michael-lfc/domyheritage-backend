import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { SecurityActivityService } from './security-activity.service';
import {
  SECURITY_ACTIVITY_EVENT_TYPES,
  SecurityActivityListResponseDto,
  SecurityActivityQueryDto,
} from './dto/security-activity.dto';

@ApiTags('Account & security')
@ApiBearerAuth('access-token')
@UseGuards(JwtGuard)
@Controller('user/security-activity')
export class SecurityActivityController {
  constructor(private readonly securityActivityService: SecurityActivityService) {}

  @Get()
  @ApiOperation({
    summary: 'Get login and security activity history',
    description: 'Returns the authenticated user’s chronological security history. Results are user-scoped and newest first. The optional filters are designed for the Stitch Security activity list and do not expose another user’s events.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1, description: '1-based page number.' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20, description: 'Items per page, from 1 to 100.' })
  @ApiQuery({ name: 'event_type', required: false, enum: SECURITY_ACTIVITY_EVENT_TYPES, example: 'LOGIN' })
  @ApiQuery({ name: 'status', required: false, enum: ['SUCCESS', 'FAILURE'], example: 'SUCCESS' })
  @ApiSuccessResponse(SecurityActivityListResponseDto, { description: 'Security activity returned successfully.' })
  @ApiResponse({ status: 400, description: 'Invalid page, limit, event_type, or status query parameter.' })
  @ApiResponse({ status: 401, description: 'Missing, invalid, or expired access token.' })
  list(
    @GetUser('id') userId: string,
    @Query() query: SecurityActivityQueryDto,
  ) {
    return this.securityActivityService.list(userId, query);
  }
}
