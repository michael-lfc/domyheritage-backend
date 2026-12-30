import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiOkResponse,
  ApiQuery,
} from '@nestjs/swagger';

import { ViewingService } from './viewing.service';
import { CreateViewingDto } from './dto/create-viewing.dto';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';

import {
  ScheduleViewingResponseDto,
  ViewingItemResponseDto,
  UpdateViewingStatusResponseDto,
} from './dto/viewing-response.dto';

@ApiTags('Viewing')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('viewing')
export class ViewingController {
  constructor(
    private readonly viewingService: ViewingService,
  ) {}

  // ── SCHEDULE VIEWING ────────────────────────────────────────

  @Post('schedule')
  @ApiOperation({
    summary: 'Schedule a property viewing',
  })
  @ApiOkResponse({
    description: 'Viewing scheduled successfully',
    type: ScheduleViewingResponseDto,
  })
  scheduleViewing(
    @GetUser('id') userId: string,
    @Body() dto: CreateViewingDto,
  ) {
    return this.viewingService.scheduleViewing(userId, dto);
  }

  // ── GET MY VIEWINGS ─────────────────────────────────────────

  @Get('my-viewings')
  @ApiOperation({
    summary: 'Get my scheduled viewings',
  })
  @ApiOkResponse({
    description: 'Scheduled viewings retrieved successfully',
    type: [ViewingItemResponseDto],
  })
  getMyViewings(
    @GetUser('id') userId: string,
  ) {
    return this.viewingService.getMyViewings(userId);
  }

  // ── UPDATE VIEWING STATUS ───────────────────────────────────

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Update viewing status',
  })
  @ApiParam({
    name: 'id',
    description: 'Viewing schedule ID',
    example: 'viewing_123',
  })
  @ApiQuery({
    name: 'status',
    required: true,
    description: 'New viewing status',
    example: 'confirmed',
  })
  @ApiOkResponse({
    description: 'Viewing status updated successfully',
    type: UpdateViewingStatusResponseDto,
  })
  updateViewingStatus(
    @Param('id') id: string,
    @Query('status') status: string,
  ) {
    return this.viewingService.updateViewingStatus(id, status);
  }
}