import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExcludeEndpoint,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { ApiErrorResponses } from '../common/decorators/api-error-responses.decorator';
import { RentReconciliationService } from './rent-reconciliation.service';
import { ReconcileRentResponseDto } from './dto/responses/reconcile-rent-response.dto';

@ApiTags('Payment')
@Controller('payment')
export class RentReconciliationController {
  constructor(private readonly reconciliation: RentReconciliationService) {}

  // Scheduler entry point. Vercel Cron issues GET requests and sends
  // `Authorization: Bearer $CRON_SECRET`. Hidden from Swagger: not for the frontend.
  @Get('cron/reconcile-rent')
  @UseGuards(CronSecretGuard)
  @ApiExcludeEndpoint()
  runFromScheduler() {
    return this.reconciliation.run();
  }

  @Post('admin/reconcile-rent')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Run the rent-payment reconciliation sweep now — Admin only',
    description:
      'Re-verifies rent payments stuck in `pending`, retries automatic refunds that never reached Paystack, ' +
      'and reports payments that need manual review. The same sweep runs on a schedule via the cron endpoint. ' +
      'Safe to call repeatedly.',
  })
  @ApiSuccessResponse(ReconcileRentResponseDto, { description: 'Sweep completed' })
  @ApiErrorResponses({ 401: true, 403: 'Only admins can run reconciliation' })
  runNow() {
    return this.reconciliation.run();
  }
}