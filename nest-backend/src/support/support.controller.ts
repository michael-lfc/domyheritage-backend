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
  ApiQuery,
  ApiOkResponse,
} from '@nestjs/swagger';

import { SupportService } from './support.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';

import {
  CreateSupportTicketResponseDto,
  SupportTicketsResponseDto,
  AdminSupportTicketsResponseDto,
  SupportMetricsResponseDto,
  UpdateTicketStatusResponseDto,
} from './dto/support-response.dto';

@ApiTags('Support')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('support')
export class SupportController {
  constructor(
    private readonly supportService: SupportService,
  ) {}

  // ── CREATE TICKET ───────────────────────────────────────────

  @Post('new-ticket')
  @ApiOperation({
    summary: 'Create a new support ticket',
  })
  @ApiOkResponse({
    description: 'Support ticket created successfully',
    type: CreateSupportTicketResponseDto,
  })
  createTicket(
    @GetUser('id') userId: string,
    @Body() dto: CreateTicketDto,
  ) {
    return this.supportService.createTicket(userId, dto);
  }

  // ── MY TICKETS ──────────────────────────────────────────────

  @Get('my-support')
  @ApiOperation({
    summary: 'Get my support tickets',
  })
  @ApiOkResponse({
    description: 'Support tickets retrieved successfully',
    type: SupportTicketsResponseDto,
  })
  getMyTickets(
    @GetUser('id') userId: string,
    @Query() dto: PaginationDto,
  ) {
    return this.supportService.getMyTickets(userId, dto);
  }

  // ── ALL TICKETS ─────────────────────────────────────────────

  @Get('all-support')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Get all support tickets — Admin only',
  })
  @ApiOkResponse({
    description: 'All support tickets retrieved successfully',
    type: AdminSupportTicketsResponseDto,
  })
  getAllTickets(
    @Query() dto: PaginationDto,
  ) {
    return this.supportService.getAllTickets(dto);
  }

  // ── SUPPORT METRICS ─────────────────────────────────────────

  @Get('support-metrics')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Get support metrics — Admin only',
  })
  @ApiOkResponse({
    description: 'Support metrics retrieved successfully',
    type: SupportMetricsResponseDto,
  })
  getSupportMetrics() {
    return this.supportService.getSupportMetrics();
  }

  // ── UPDATE STATUS ───────────────────────────────────────────

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Update ticket status — Admin only',
  })
  @ApiParam({
    name: 'id',
    description: 'Ticket ID',
    example: 'ticket_123',
  })
  @ApiQuery({
    name: 'status',
    required: true,
    description: 'New support ticket status',
    example: 'resolved',
  })
  @ApiOkResponse({
    description: 'Ticket status updated successfully',
    type: UpdateTicketStatusResponseDto,
  })
  updateTicketStatus(
    @Param('id') id: string,
    @Query('status') status: string,
  ) {
    return this.supportService.updateTicketStatus(id, status);
  }
}