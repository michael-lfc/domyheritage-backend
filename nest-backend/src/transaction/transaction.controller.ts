import {
  Controller,
  Get,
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
} from '@nestjs/swagger';

import { TransactionService } from './transaction.service';
import { TransactionQueryDto } from './dto/transaction-query.dto';

import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';

import {
  TransactionHistoryResponseDto,
  TransactionStatsResponseDto,
  TransactionResponseDto,
  AdminTransactionSummaryResponseDto,
} from './dto/transaction-response.dto';

@ApiTags('Transaction')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('transaction')
export class TransactionController {
  constructor(
    private readonly transactionService: TransactionService,
  ) {}

  // ── USER TRANSACTION HISTORY ────────────────────────────────

  @Get('my-history')
  @ApiOperation({
    summary: 'Get logged in user transaction history',
    description:
      'Returns the authenticated user transaction history with pagination, filtering, and ordering.',
  })
  @ApiOkResponse({
    description: 'Transaction history retrieved successfully',
    type: TransactionHistoryResponseDto,
  })
  getUserTransactionHistory(
    @GetUser('id') userId: string,
    @Query() dto: TransactionQueryDto,
  ) {
    return this.transactionService.getUserTransactionHistory(
      userId,
      dto,
    );
  }

  // ── USER TRANSACTION STATS ──────────────────────────────────

  @Get('stats/my-stat')
  @ApiOperation({
    summary: 'Get logged in user transaction stats',
    description:
      'Returns transaction statistics and total amount spent by the authenticated user.',
  })
  @ApiOkResponse({
    description: 'Transaction statistics retrieved successfully',
    type: TransactionStatsResponseDto,
  })
  getUserTransactionStats(
    @GetUser('id') userId: string,
  ) {
    return this.transactionService.getUserTransactionStats(
      userId,
    );
  }

  // ── ADMIN TRANSACTION SUMMARY ───────────────────────────────

  @Get('summary/admin')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Get all transactions summary — Admin only',
    description:
      'Returns paginated transactions together with transaction summary information such as total revenue.',
  })
  @ApiOkResponse({
    description: 'Admin transaction summary retrieved successfully',
    type: AdminTransactionSummaryResponseDto,
  })
  getAdminTransactionSummary(
    @Query() dto: TransactionQueryDto,
  ) {
    return this.transactionService.getAdminTransactionSummary(
      dto,
    );
  }

  // ── GET SINGLE TRANSACTION ──────────────────────────────────

  @Get(':id')
  @ApiOperation({
    summary: 'Get single transaction by ID',
    description:
      'Returns a single transaction belonging to the authenticated user, including property and escrow information.',
  })
  @ApiParam({
    name: 'id',
    description: 'Transaction ID',
    example: 'cltransaction123',
  })
  @ApiOkResponse({
    description: 'Transaction retrieved successfully',
    type: TransactionResponseDto,
  })
  getTransactionById(
    @Param('id') id: string,
    @GetUser('id') userId: string,
  ) {
    return this.transactionService.getTransactionById(
      id,
      userId,
    );
  }
}