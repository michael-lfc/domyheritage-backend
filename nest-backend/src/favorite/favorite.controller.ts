import {
  Controller,
  Post,
  Get,
  Param,
  Query,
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

import { FavoriteService } from './favorite.service';
import { AddFavoriteDto } from './dto/add-favorite.dto';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';

import {
  AddRemoveFavoriteResponseDto,
  FavoriteStatusResponseDto,
  FavoriteListResponseDto,
} from './dto/favorite-response.dto';

@ApiTags('Favorite')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('favorite')
export class FavoriteController {
  constructor(
    private readonly favoriteService: FavoriteService,
  ) {}

  // ── ADD / REMOVE FAVORITE ───────────────────────────────────

  @Post('add')
  @ApiOperation({
    summary: 'Add or remove a property from favorites',
    description:
      'Adds a property to the authenticated user favorites when is_favorite is true, or removes it when false.',
  })
  @ApiOkResponse({
    description: 'Favorite status updated successfully',
    type: AddRemoveFavoriteResponseDto,
  })
  addOrRemoveFavorite(
    @GetUser('id') userId: string,
    @Body() dto: AddFavoriteDto,
  ) {
    return this.favoriteService.addOrRemoveFavorite(userId, dto);
  }

  // ── CHECK FAVORITE ──────────────────────────────────────────

  @Get(':property_id')
  @ApiOperation({
    summary: 'Check if a property is in favorites',
  })
  @ApiParam({
    name: 'property_id',
    description: 'Property ID',
    example: 'property_123',
  })
  @ApiOkResponse({
    description: 'Favorite status retrieved successfully',
    type: FavoriteStatusResponseDto,
  })
  getFavorite(
    @GetUser('id') userId: string,
    @Param('property_id') propertyId: string,
  ) {
    return this.favoriteService.getFavorite(userId, propertyId);
  }

  // ── GET ALL FAVORITES ───────────────────────────────────────

  @Get('/')
  @ApiOperation({
    summary: 'Get all favorite properties',
    description:
      'Returns the authenticated user favorite properties with pagination, search, property type, price filtering, and sorting.',
  })
  @ApiOkResponse({
    description: 'Favorite properties retrieved successfully',
    type: FavoriteListResponseDto,
  })
  getAllFavorites(
    @GetUser('id') userId: string,
    @Query() query: any,
  ) {
    return this.favoriteService.getAllFavorites(userId, query);
  }
}