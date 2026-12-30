import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { MapsService } from './maps.service';
import { CommuteQueryDto, RouteQueryDto } from './dto/route-query.dto';
import { DistanceMatrixDto } from './dto/distance-matrix.dto';
import {
  CommuteResponseDto,
  DistanceMatrixResponseDto,
  MapsErrorResponseDto,
  RouteResponseDto,
} from './dto/responses/maps-responses.dto';

const PROPERTY_ID_PARAM = {
  name: 'id',
  format: 'uuid',
  example: '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11',
  description:
    'Id of an APPROVED property that has map coordinates. This is the START of the trip.',
};

/**
 * Routes, commute times and distance matrices.
 *
 * Both controllers share the "property" prefix. The three paths here
 * (":id/map/route", ":id/map/commute", "map/distance-matrix") never
 * clash with PropertyController's paths, and the id parameter is
 * UUID-checked so a word like "map" is never mistaken for an id.
 *
 * These endpoints are public, like the other map endpoints, because
 * they only work on approved listings.
 */
@ApiTags('Maps')
@Controller('property')
export class MapsController {
  constructor(private readonly mapsService: MapsService) {}

  // ── ROUTE ───────────────────────────────────────────────────
  @Get(':id/map/route')
  @ApiOperation({
    summary: 'Get the route from a property to a destination',
    description: [
      'Returns the road route between a property and a destination, including the line to draw on a map.',
      '',
      '**How to use it on the frontend**',
      '1. Call this when the user picks a destination (for example by tapping the map).',
      '2. Draw `polyline` on the map. It is a Google *encoded polyline*: decode it with `google.maps.geometry.encoding.decodePath(polyline)` (needs the `geometry` library) or the `@mapbox/polyline` package.',
      '3. Show `distance_text` and `duration_text` in the UI.',
      '',
      '**Good to know**',
      '- The duration is the *free-flow* time (no traffic). For a time that includes traffic use `GET /property/{id}/map/commute`.',
      '- Results are cached for 6 hours, so repeating the same request is fast and free.',
      '- If Google has no route for the chosen mode (common for TRANSIT and BICYCLE in Nigeria) you get `404`. Offer the user DRIVE or WALK instead.',
    ].join('\n'),
  })
  @ApiParam(PROPERTY_ID_PARAM)
  @ApiSuccessResponse(RouteResponseDto, {
    status: 200,
    description: 'The route, its distance and duration, and the line to draw.',
  })
  @ApiResponse({
    status: 400,
    type: MapsErrorResponseDto,
    description:
      'Invalid input: id is not a UUID, a coordinate is out of range or missing, mode is not DRIVE/WALK/BICYCLE/TRANSIT, or an unknown query parameter was sent. `message` is an array of readable reasons.',
  })
  @ApiResponse({
    status: 404,
    type: MapsErrorResponseDto,
    description:
      'The property does not exist or is not approved, or Google has no route for this travel mode.',
  })
  @ApiResponse({
    status: 422,
    type: MapsErrorResponseDto,
    description:
      'The property exists but has no map coordinates yet, so nothing can be measured from it.',
  })
  @ApiResponse({
    status: 429,
    type: MapsErrorResponseDto,
    description: 'Too many requests from this IP address. Wait a moment and retry.',
  })
  @ApiResponse({
    status: 503,
    type: MapsErrorResponseDto,
    description:
      'The routing provider (Google) is unavailable or busy. Safe to retry after a few seconds.',
  })
  getRoute(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() dto: RouteQueryDto,
  ) {
    return this.mapsService.getRoute(id, dto);
  }

  // ── COMMUTE ─────────────────────────────────────────────────
  @Get(':id/map/commute')
  @ApiOperation({
    summary: 'Get the commute time from a property to a destination',
    description: [
      'Answers "how long would my commute be from this property?". For DRIVE the time includes traffic.',
      '',
      '**How to use it on the frontend**',
      '- Show `duration_text` (for example "38 min") next to the property, with `distance_text` underneath.',
      '- For a rush-hour estimate pass `departure_time` (for example next Monday 07:30). Without it you get the commute for right now.',
      '- `traffic_delay_seconds` is how much longer traffic makes the trip. Show it as "+11 min in traffic" when it is above 0.',
      '',
      '**Good to know**',
      '- Only DRIVE uses traffic. For WALK, BICYCLE and TRANSIT `traffic_aware` is `false` and `traffic_delay_seconds` is `null`.',
      '- "Right now" answers are cached for 5 minutes; scheduled answers for 1 hour (and grouped into 15-minute departure windows).',
      '- This endpoint does not return the line to draw. Use `GET /property/{id}/map/route` for that.',
    ].join('\n'),
  })
  @ApiParam(PROPERTY_ID_PARAM)
  @ApiSuccessResponse(CommuteResponseDto, {
    status: 200,
    description: 'Commute distance and time, with traffic when driving.',
  })
  @ApiResponse({
    status: 400,
    type: MapsErrorResponseDto,
    description:
      'Invalid input: bad id or coordinates, unknown mode, `departure_time` not an ISO 8601 date-time, in the past, or more than 90 days ahead.',
  })
  @ApiResponse({
    status: 404,
    type: MapsErrorResponseDto,
    description:
      'The property does not exist or is not approved, or Google has no route for this travel mode.',
  })
  @ApiResponse({
    status: 422,
    type: MapsErrorResponseDto,
    description: 'The property has no map coordinates yet.',
  })
  @ApiResponse({
    status: 429,
    type: MapsErrorResponseDto,
    description: 'Too many requests from this IP address. Wait a moment and retry.',
  })
  @ApiResponse({
    status: 503,
    type: MapsErrorResponseDto,
    description:
      'The routing provider (Google) is unavailable or busy. Safe to retry after a few seconds.',
  })
  getCommute(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() dto: CommuteQueryDto,
  ) {
    return this.mapsService.getCommute(id, dto);
  }

  // ── DISTANCE MATRIX ─────────────────────────────────────────
  @Post('map/distance-matrix')
  @HttpCode(200)
  @Throttle({
    short: { limit: 2, ttl: 1000 },
    long: { limit: 20, ttl: 60000 },
  })
  @ApiOperation({
    summary: 'Measure distance and time from several properties to several places',
    description: [
      'Answers "how far is each of these properties from each of these places?" in ONE call, instead of one request per pair.',
      '',
      '**Typical uses**',
      '- A property list that shows "38 min to your office" on every card.',
      '- Comparing shortlisted properties against work, school and family addresses.',
      '',
      '**How to read the response**',
      '- `results` has one entry per (property, destination) pair. Match entries with `property_id` and `destination_index` (or your own `destination_label`).',
      '- If `route_found` is `false`, Google could not connect that pair and the metric fields are `null`.',
      '- **Always check `skipped_properties`.** A property that is not approved, or has no coordinates, is left out and the request still returns `200`.',
      '',
      '**Limits**',
      `- Up to 10 properties and 25 destinations per request (250 pairs).`,
      '- Rate limited more strictly than other endpoints: 2 requests per second and 20 per minute per IP.',
      '- `include_traffic: true` (DRIVE only) is slower and costs more, and is cached for 5 minutes. The default free-flow answer is cached for 6 hours.',
    ].join('\n'),
  })
  @ApiBody({
    type: DistanceMatrixDto,
    description: 'The properties to measure from and the places to measure to.',
    examples: {
      driveToOffice: {
        summary: 'Two properties, one office, driving',
        value: {
          property_ids: [
            '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11',
            '9a1e7b36-5c44-41f0-8f2d-0c7d6b5a4e22',
          ],
          destinations: [
            {
              latitude: 6.4281,
              longitude: 3.4219,
              label: 'Office - Victoria Island',
            },
          ],
        },
      },
      rushHourWithTraffic: {
        summary: 'Rush-hour drive to two places, with traffic',
        value: {
          property_ids: ['3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11'],
          destinations: [
            { latitude: 6.4281, longitude: 3.4219, label: 'Office' },
            { latitude: 6.5244, longitude: 3.3792, label: 'Child\'s school' },
          ],
          mode: 'DRIVE',
          include_traffic: true,
          departure_time: '2026-10-26T07:30:00Z',
        },
      },
    },
  })
  @ApiSuccessResponse(DistanceMatrixResponseDto, {
    status: 200,
    description:
      'Distance and time for every property and destination pair. Check `skipped_properties` for properties that were left out.',
  })
  @ApiResponse({
    status: 400,
    type: MapsErrorResponseDto,
    description:
      'Invalid body: empty or oversized arrays, duplicate or non-UUID property ids, coordinates out of range, unknown mode, bad `departure_time`, or unknown fields (the API rejects fields it does not recognise).',
  })
  @ApiResponse({
    status: 429,
    type: MapsErrorResponseDto,
    description:
      'Too many requests: this endpoint allows 2 per second and 20 per minute per IP address.',
  })
  @ApiResponse({
    status: 503,
    type: MapsErrorResponseDto,
    description:
      'The routing provider (Google) is unavailable or busy. Safe to retry after a few seconds.',
  })
  getDistanceMatrix(@Body() dto: DistanceMatrixDto) {
    return this.mapsService.getDistanceMatrix(dto);
  }
}