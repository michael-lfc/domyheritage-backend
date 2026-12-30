import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  UseGuards,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';

import { SubscriptionService } from './subscription.service';
import { SubscribeDto } from './dto/subscribe.dto';
import { ValidateSubscriptionDto } from './dto/validate-subscription.dto';

import {
  SubscriptionMutationResponseDto,
  SubscriptionMetricsResponseDto,
} from './dto/subscription-response.dto';

import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';

@ApiTags('Subscription')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('subscription')
export class SubscriptionController {
  constructor(
    private readonly subscriptionService: SubscriptionService,
  ) {}

  @Post('subscribe-to-plan')
  @ApiOperation({
    summary: 'Subscribe to a plan',
  })
  @ApiResponse({
    status: 201,
    description: 'Subscription created successfully',
    type: SubscriptionMutationResponseDto,
  })
  subscribeToPlan(
    @GetUser('id') userId: string,
    @Body() dto: SubscribeDto,
  ) {
    return this.subscriptionService.subscribeToPlan(userId, dto);
  }

  @Post('validate-subscription')
  @ApiOperation({
    summary: 'Validate subscription after payment',
  })
  @ApiResponse({
    status: 201,
    description: 'Subscription activated successfully',
    type: SubscriptionMutationResponseDto,
  })
  validateSubscription(
    @GetUser('id') userId: string,
    @Body() dto: ValidateSubscriptionDto,
  ) {
    return this.subscriptionService.validateSubscription(
      userId,
      dto,
    );
  }

  @Delete()
  @ApiOperation({
    summary: 'Delete the authenticated user subscription',
    description: 'Removes the subscription belonging to the authenticated user.',
  })
  @ApiResponse({ status: 200, description: 'Subscription deleted successfully' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  deleteSubscription(@GetUser('id') userId: string) {
    return this.subscriptionService.deleteSubscription(userId);
  }

  // Compatibility route for clients using the existing verb-style naming.
  @Delete('delete-subscription')
  @ApiOperation({ summary: 'Delete the authenticated user subscription (compatibility route)' })
  @ApiResponse({ status: 200, description: 'Subscription deleted successfully' })
  deleteSubscriptionCompatibility(@GetUser('id') userId: string) {
    return this.subscriptionService.deleteSubscription(userId);
  }

  @Get('metrics')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({
    summary: 'Get subscription metrics — Admin only',
  })
  @ApiResponse({
    status: 200,
    description: 'Subscription metrics retrieved successfully',
    type: SubscriptionMetricsResponseDto,
  })
  getSubscriptionMetrics() {
    return this.subscriptionService.getSubscriptionMetrics();
  }
}
