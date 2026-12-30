import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiOkResponse,
} from '@nestjs/swagger';

import { ReviewService } from './review.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';

import {
  CreateReviewResponseDto,
  PropertyReviewsResponseDto,
} from './dto/review-response.dto';

@ApiTags('Review')
@Controller('review')
export class ReviewController {
  constructor(
    private readonly reviewService: ReviewService,
  ) {}

  // ── CREATE REVIEW ───────────────────────────────────────────

  @Post('add')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Add a review to a property',
  })
  @ApiOkResponse({
    description: 'Review submitted successfully',
    type: CreateReviewResponseDto,
  })
  createReview(
    @GetUser('id') userId: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewService.createReview(userId, dto);
  }

  // ── GET PROPERTY REVIEWS ────────────────────────────────────

  @Get('property/:propertyId')
  @ApiOperation({
    summary: 'Get all reviews for a property',
  })
  @ApiParam({
    name: 'propertyId',
    description: 'Property ID',
    example: 'property_123',
  })
  @ApiOkResponse({
    description: 'Property reviews retrieved successfully',
    type: PropertyReviewsResponseDto,
  })
  getPropertyReviews(
    @Param('propertyId') propertyId: string,
  ) {
    return this.reviewService.getPropertyReviews(propertyId);
  }
}