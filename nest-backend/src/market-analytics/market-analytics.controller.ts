import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { YieldHeatmapQueryDto } from './dto/yield-heatmap-query.dto';
import { MarketAnalyticsService } from './market-analytics.service';

@ApiTags('Market Analytics')
@Controller('market-analytics')
export class MarketAnalyticsController {
  constructor(private readonly service: MarketAnalyticsService) {}

  @Get('yield-heatmap')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Get aggregated property-market and rental-yield heatmap data',
    description: 'Public endpoint. Aggregates approved DomyHeritage listings by country/state/city, currency, and listing category. Areas below minSampleSize are omitted. This is platform-record data, not independently verified market-wide data.',
  })
  @ApiQuery({ name: 'countryCode', required: false, example: 'NG' })
  @ApiQuery({ name: 'state', required: false, example: 'Lagos' })
  @ApiQuery({ name: 'city', required: false, example: 'Ikeja' })
  @ApiQuery({ name: 'propertyCategory', required: false, enum: ['buy', 'lease', 'rent', 'shortlet', 'invest'] })
  @ApiQuery({ name: 'currency', required: false, example: 'NGN' })
  @ApiQuery({ name: 'from', required: false, example: '2025-10-26' })
  @ApiQuery({ name: 'to', required: false, example: '2026-10-26' })
  @ApiQuery({ name: 'minSampleSize', required: false, example: 3, description: 'Integer from 3 to 20; defaults to 3.' })
  getYieldHeatmap(@Query() query: YieldHeatmapQueryDto) {
    return this.service.getYieldHeatmap(query);
  }
}