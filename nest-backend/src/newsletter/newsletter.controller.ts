import {
  Controller,
  Post,
  Delete,
  Get,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiCreatedResponse,
} from '@nestjs/swagger';

import { NewsletterService } from './newsletter.service';
import { SubscribeNewsletterDto } from './dto/subscribe-newsletter.dto';

import { NewsletterResponseDto } from './dto/newsletter-response.dto';
import { SubscribeNewsletterResponseDto } from './dto/subscribe-newsletter-response.dto';
import { NewsletterMessageResponseDto } from './dto/newsletter-message-response.dto';

import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('Newsletter')
@Controller('newsletter')
export class NewsletterController {
  constructor(
    private readonly newsletterService: NewsletterService,
  ) {}

  @Post('subscribe')
  @ApiOperation({
    summary: 'Subscribe to newsletter',
  })
  @ApiCreatedResponse({
    description: 'Subscribed to newsletter successfully',
    type: SubscribeNewsletterResponseDto,
  })
  subscribe(@Body() dto: SubscribeNewsletterDto) {
    return this.newsletterService.subscribe(dto);
  }

  @Delete('unsubscribe')
  @ApiOperation({
    summary: 'Unsubscribe from newsletter',
  })
  @ApiOkResponse({
    description: 'Unsubscribed from newsletter successfully',
    type: NewsletterMessageResponseDto,
  })
  unsubscribe(@Query('email') email: string) {
    return this.newsletterService.unsubscribe(email);
  }

  @Get('subscribers')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Get all newsletter subscribers — Admin only',
  })
  @ApiOkResponse({
    description: 'Newsletter subscribers retrieved successfully',
    type: NewsletterResponseDto,
    isArray: true,
  })
  getAllSubscribers() {
    return this.newsletterService.getAllSubscribers();
  }
}