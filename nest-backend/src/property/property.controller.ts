import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';

import { PropertyService } from './property.service';
import { PropertyListingService } from './property-listing.service';
import { ListMyListingsDto, ListingFeeQueryDto } from './dto/list-my-listings.dto';
import {
  ListingFeeQuoteResponseDto,
  ListingReadinessResponseDto,
  MyListingsResponseDto,
  SubmitListingResponseDto,
} from './dto/responses/listing-management-response.dto';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { FetchPropertyDto } from './dto/fetch-property.dto';
import {
  NearbyPropertyDto,
  MapBoundsDto,
  LocationAutocompleteDto,
} from './dto/map-search.dto';
import { NearbyAmenityDto } from './dto/nearby-amenity.dto';

import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

import { ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';

// Response DTOs
import { CreatePropertyResponseDto } from './dto/responses/create-property-response.dto';
import { PropertyMessageResponseDto } from './dto/responses/message-response.dto';
import { PropertyListResponseDto } from './dto/responses/property-list-response.dto';
import { PropertyResponseDto } from './dto/responses/property-response.dto';
import { UpdatePropertyResponseDto } from './dto/responses/update-property-response.dto';
import {
  PropertyMapResponseDto,
  LocationAutocompleteResponseDto,
} from './dto/responses/property-map-response.dto';
import { NearbyAmenitiesResponseDto } from './dto/responses/nearby-amenities-response.dto';

@ApiTags('Property')
@Controller('property')
export class PropertyController {
  constructor(
    private readonly propertyService: PropertyService,
    private readonly listings: PropertyListingService,
  ) {}

  // ── CREATE PROPERTY ─────────────────────────────────────────
  @Post()
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Create a new property listing',
    description:
      'The address is automatically geocoded to latitude/longitude so the listing can appear on the map. If the frontend already captured coordinates from a map picker, send latitude and longitude directly; the backend reverse-geocodes them through Google to verify that they match the selected country before saving.',
  })
  @ApiSuccessResponse(CreatePropertyResponseDto, {
    status: 201,
    description:
      'Property submitted successfully. Pending admin approval.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Validation error or missing required fields',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  createProperty(
    @GetUser('id') userId: string,
    @Body() dto: CreatePropertyDto,
  ) {
    return this.propertyService.createProperty(
      userId,
      dto,
    );
  }

  // ══ MAP ENDPOINTS ═══════════════════════════════════════════
  // Declared before the ':id' route so Nest never mistakes
  // 'map' or 'location' for a property UUID.

  // ── LOCATION AUTOCOMPLETE ───────────────────────────────────
  @Get('location/autocomplete')
  @ApiOperation({
    summary: 'Suggest locations as the user types',
    description:
      'Proxies Google Places Autocomplete so the API key stays on the server. Feed the returned place_id straight into /property/map/nearby for the most accurate search.',
  })
  @ApiQuery({
    name: 'input',
    required: true,
    example: 'Lekki',
    description: 'What the user has typed so far (minimum 2 characters).',
  })
  @ApiQuery({
    name: 'country_code',
    required: false,
    example: 'NG',
    description: 'ISO country code. Defaults to Nigeria unless worldwide=true.',
  })
  @ApiQuery({
    name: 'worldwide',
    required: false,
    example: false,
    description: 'When true, search locations globally.',
  })
  @ApiSuccessResponse(LocationAutocompleteResponseDto, {
    status: 200,
    description: 'List of matching location suggestions.',
  })
  @ApiResponse({
    status: 400,
    description: 'Input is shorter than 2 characters',
  })
  autocompleteLocation(
    @Query() dto: LocationAutocompleteDto,
  ) {
    return this.propertyService.autocompleteLocation(
      dto.input,
      dto.country_code,
      dto.worldwide,
    );
  }

  // ── NEARBY AMENITIES ────────────────────────────────────────
  @Get('map/amenities')
  @ApiOperation({
    summary: 'Find nearby amenities and places',
    description:
      'Searches Google Places near the supplied coordinates. ZERO_RESULTS is returned as an empty amenities array; Google provider failures return 503.',
  })
  @ApiQuery({ name: 'lat', required: true, example: 6.4474 })
  @ApiQuery({ name: 'lng', required: true, example: 3.4736 })
  @ApiQuery({
    name: 'radius_m',
    required: false,
    example: 5000,
    description: 'Search radius in metres, from 1 to 50,000. Defaults to 5,000.',
  })
  @ApiQuery({
    name: 'type',
    required: false,
    example: 'school',
    description: 'Optional Google Place type filter.',
  })
  @ApiQuery({
    name: 'keyword',
    required: false,
    example: 'international school',
    description: 'Optional free-text keyword.',
  })
  @ApiSuccessResponse(NearbyAmenitiesResponseDto, {
    status: 200,
    description: 'Nearby Google Places normalized for the API consumer.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid coordinates, radius, type, or keyword.',
  })
  @ApiResponse({
    status: 503,
    description: 'Google Places is unavailable or rejected the request.',
  })
  fetchNearbyAmenities(@Query() dto: NearbyAmenityDto) {
    return this.propertyService.fetchNearbyAmenities(dto);
  }

  // ── PROPERTIES NEAR A LOCATION ──────────────────────────────
  @Get('map/nearby')
  @ApiOperation({
    summary: 'Find properties near a location',
    description:
      'Returns approved properties within a radius of a point, nearest first. Specify the centre in one of three ways: place_id (from the autocomplete endpoint), lat + lng (from a map pin or device GPS), or location (a free-text place name that will be geocoded). All the usual property filters also apply.',
  })
  @ApiQuery({
    name: 'place_id',
    required: false,
    example: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E',
    description: 'Google place_id. Most precise way to set the centre.',
  })
  @ApiQuery({
    name: 'location',
    required: false,
    example: 'Lekki Phase 1, Lagos',
    description: 'Free-text location name, geocoded on the server.',
  })
  @ApiQuery({
    name: 'country_code',
    required: false,
    example: 'NG',
    description: 'ISO country code used for location resolution and property filtering.',
  })
  @ApiQuery({
    name: 'worldwide',
    required: false,
    example: false,
    description: 'When true, resolve the location globally and do not filter by country.',
  })
  @ApiQuery({
    name: 'lat',
    required: false,
    example: 6.4474,
    description: 'Latitude of the centre. Must be sent with lng.',
  })
  @ApiQuery({
    name: 'lng',
    required: false,
    example: 3.4736,
    description: 'Longitude of the centre. Must be sent with lat.',
  })
  @ApiQuery({
    name: 'radius_km',
    required: false,
    example: 5,
    description: 'Search radius in kilometres. Defaults to 5.',
  })
  @ApiQuery({
    name: 'map_sort',
    required: false,
    enum: ['distance', 'price_asc', 'price_desc', 'newest', 'oldest'],
    description: 'Defaults to distance (nearest first).',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiQuery({
    name: 'category',
    required: false,
    enum: ['buy', 'lease', 'rent', 'shortlet', 'invest'],
  })
  @ApiQuery({ name: 'property_type', required: false, example: 'Duplex' })
  @ApiQuery({ name: 'min_price', required: false, example: 50000000 })
  @ApiQuery({ name: 'max_price', required: false, example: 200000000 })
  @ApiQuery({ name: 'bedrooms', required: false, example: 3 })
  @ApiQuery({ name: 'bathrooms', required: false, example: 2 })
  @ApiQuery({ name: 'is_verified', required: false, example: 'true' })
  @ApiQuery({
    name: 'availability_status',
    required: false,
    enum: ['available', 'unavailable', 'sold', 'rented', 'booked'],
  })
  @ApiSuccessResponse(PropertyMapResponseDto, {
    status: 200,
    description:
      'Properties within the radius, each with coordinates and distance, plus the resolved search centre.',
  })
  @ApiResponse({
    status: 400,
    description:
      'No location supplied, lat sent without lng, or the location could not be found',
  })
  @ApiResponse({
    status: 503,
    description: 'Location service temporarily unavailable',
  })
  fetchPropertiesNearby(
    @Query() dto: NearbyPropertyDto,
  ) {
    return this.propertyService.fetchPropertiesNearby(dto);
  }

  // ── PROPERTIES INSIDE MAP VIEWPORT ──────────────────────────
  @Get('map/bounds')
  @ApiOperation({
    summary: 'Find properties inside the visible map area',
    description:
      'Powers drag-and-search on the map. Pass the four corner coordinates returned by the Maps SDK (map.getBounds()) and get back every approved property inside that rectangle.',
  })
  @ApiQuery({ name: 'ne_lat', required: true, example: 6.4801 })
  @ApiQuery({ name: 'ne_lng', required: true, example: 3.5204 })
  @ApiQuery({ name: 'sw_lat', required: true, example: 6.4142 })
  @ApiQuery({ name: 'sw_lng', required: true, example: 3.4021 })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({
    name: 'country_code',
    required: false,
    example: 'NG',
    description: 'Optional ISO country code used to filter visible properties.',
  })
  @ApiQuery({
    name: 'worldwide',
    required: false,
    example: false,
    description: 'When true, ignore country_code and return properties worldwide.',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    enum: ['buy', 'lease', 'rent', 'shortlet', 'invest'],
  })
  @ApiQuery({ name: 'min_price', required: false, example: 50000000 })
  @ApiQuery({ name: 'max_price', required: false, example: 200000000 })
  @ApiQuery({ name: 'bedrooms', required: false, example: 3 })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: ['price_asc', 'price_desc', 'newest', 'oldest'],
  })
  @ApiSuccessResponse(PropertyMapResponseDto, {
    status: 200,
    description: 'Properties inside the requested map bounds.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or inverted map bounds',
  })
  fetchPropertiesInBounds(
    @Query() dto: MapBoundsDto,
  ) {
    return this.propertyService.fetchPropertiesInBounds(dto);
  }

  // ── BACKFILL COORDINATES (ADMIN) ────────────────────────────
  @Post('map/backfill-coordinates')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Geocode listings that have no coordinates — admin only',
    description:
      'Properties created before the map feature have no latitude/longitude and are invisible on the map. This processes one batch at a time and is safe to call repeatedly until "remaining" reaches zero.',
  })
  @ApiQuery({
    name: 'batch_size',
    required: false,
    example: 50,
    description: 'How many listings to geocode in this call. Defaults to 50.',
  })
  @ApiSuccessResponse(PropertyMessageResponseDto, {
    status: 200,
    description: 'Batch processed. Response reports how many remain.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized — admin only',
  })
  backfillCoordinates(
    @Query('batch_size') batchSize?: string,
  ) {
    return this.propertyService.backfillCoordinates(
      batchSize ? parseInt(batchSize, 10) : 50,
    );
  }

  // ── FETCH ALL PROPERTIES ────────────────────────────────────
  @Get('fetch-property')
  @ApiOperation({
    summary:
      'Fetch all approved properties with search and filters',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    example: 10,
  })
  @ApiQuery({
    name: 'search',
    required: false,
    example: 'Lagos duplex',
  })
  @ApiQuery({
    name: 'city',
    required: false,
    example: 'Lagos',
  })
  @ApiQuery({
    name: 'state',
    required: false,
    example: 'Lagos',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    enum: [
      'buy',
      'lease',
      'rent',
      'shortlet',
      'invest',
    ],
  })
  @ApiQuery({
    name: 'property_type',
    required: false,
    example: 'Duplex',
  })
  @ApiQuery({
    name: 'min_price',
    required: false,
    example: 50000000,
  })
  @ApiQuery({
    name: 'max_price',
    required: false,
    example: 200000000,
  })
  @ApiQuery({
    name: 'bedrooms',
    required: false,
    example: 3,
  })
  @ApiQuery({
    name: 'bathrooms',
    required: false,
    example: 2,
  })
  @ApiQuery({
    name: 'is_verified',
    required: false,
    example: 'true',
  })
  @ApiQuery({
    name: 'availability_status',
    required: false,
    enum: [
      'available',
      'unavailable',
      'sold',
      'rented',
      'booked',
    ],
  })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: [
      'price_asc',
      'price_desc',
      'newest',
      'oldest',
    ],
  })
  @ApiSuccessResponse(PropertyListResponseDto, {
    status: 200,
    description: 'List of properties with pagination.',
  })
  fetchProperties(
    @Query() dto: FetchPropertyDto,
  ) {
    return this.propertyService.fetchProperties(dto);
  }

  // ── FETCH APPROVED PROPERTIES ───────────────────────────────
  @Get('fetch-approve-property')
  @ApiOperation({
    summary:
      'Fetch approved properties filtered by category',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    enum: [
      'buy',
      'lease',
      'rent',
      'shortlet',
      'invest',
    ],
  })
  @ApiSuccessResponse(PropertyListResponseDto, {
    status: 200,
    description: 'List of approved properties.',
  })
  fetchApprovedProperties(
    @Query() dto: FetchPropertyDto,
  ) {
    return this.propertyService.fetchApprovedProperties(
      dto,
    );
  }

  // ── UPDATE PROPERTY DETAILS ─────────────────────────────────
  @Patch(':id')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Partially update a property listing — owner or admin only',
    description:
      'Updates listing details without approving it. An owner edit always returns the listing to pending review. An admin edit preserves the current status; approval or rejection must use the separate admin approval workflow. Omit images to keep them unchanged, or send an array to replace them.',
  })
  @ApiParam({ name: 'id', description: 'Property UUID' })
  @ApiSuccessResponse(UpdatePropertyResponseDto, {
    status: 200,
    description:
      'Property details updated successfully. Returns the updated listing with its images and owner (no amenities or reviews).',
  })
  @ApiResponse({
    status: 400,
    description:
      'Invalid update payload. Includes: latitude and longitude not sent together; place or coordinates do not match the selected country; updated address does not match the selected country; currency missing when moving a Nigerian (NGN) listing to another country; invalid country_code.',
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid access token.',
  })
  @ApiResponse({
    status: 403,
    description: 'Authenticated user is neither the property owner nor an admin.',
  })
  @ApiResponse({ status: 404, description: 'Property not found.' })
  updateProperty(
    @Param('id') id: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
    @Body() dto: UpdatePropertyDto,
  ) {
    return this.propertyService.updateProperty(id, userId, userRole, dto);
  }

  // ── FETCH SINGLE PROPERTY ───────────────────────────────────
  // ── MANAGE YOUR LISTINGS (lister side) ──────────────────────
  // These static routes must stay ABOVE @Get(':id') or ":id" would swallow them.

  @Get('mine')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'My listings in every status (Manage Your Listing screen)',
    description:
      'Unlike the public listing endpoints, this includes drafts, pending and rejected listings. ' +
      '`status_counts` powers the tab badges.',
  })
  @ApiSuccessResponse(MyListingsResponseDto, { status: 200 })
  fetchMyListings(@GetUser('id') userId: string, @Query() query: ListMyListingsDto) {
    return this.listings.fetchMyListings(userId, query);
  }

  @Get('listing-fees')
  @ApiOperation({
    summary: 'Fees shown for a listing type (Sell / Lease / Rent cards)',
    description: 'Information only. Fees are not collected by the API yet.',
  })
  @ApiSuccessResponse(ListingFeeQuoteResponseDto, { status: 200 })
  getListingFees(@Query() query: ListingFeeQueryDto) {
    return this.listings.getListingFees(query);
  }

  @Get(':id/readiness')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Completeness checklist for a listing (Media & Documents step)',
    description: 'Returns the completeness percentage and whether the listing can be published yet.',
  })
  @ApiParam({ name: 'id', description: 'Property UUID' })
  @ApiSuccessResponse(ListingReadinessResponseDto, { status: 200 })
  @ApiResponse({ status: 404, description: 'Property not found (or not yours)' })
  getReadiness(
    @Param('id') id: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.listings.getReadiness(id, userId, userRole);
  }

  @Post(':id/submit')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Publish a draft listing (submit it for verification)',
    description: 'Moves a draft to `pending`. Fails with 400 and the list of missing items if it is not ready.',
  })
  @ApiParam({ name: 'id', description: 'Property UUID' })
  @ApiSuccessResponse(SubmitListingResponseDto, { status: 201 })
  @ApiResponse({ status: 400, description: 'Not a draft, already submitted, or required items missing' })
  @ApiResponse({ status: 404, description: 'Property not found (or not yours)' })
  submitListing(
    @Param('id') id: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.listings.submitForReview(id, userId, userRole);
  }

  @Patch(':id/archive')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Archive a property — owner or admin' })
  @ApiParam({ name: 'id', description: 'Property UUID' })
  @ApiResponse({ status: 200, description: 'Property archived successfully' })
  archiveProperty(
    @Param('id') id: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.propertyService.archiveProperty(id, userId, userRole);
  }

  @Patch(':id/restore')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Restore an archived property — owner or admin' })
  @ApiParam({ name: 'id', description: 'Property UUID' })
  @ApiResponse({ status: 200, description: 'Property restored successfully' })
  restoreProperty(
    @Param('id') id: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.propertyService.restoreProperty(id, userId, userRole);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Fetch single property by ID',
  })
  @ApiParam({
    name: 'id',
    description: 'Property UUID',
  })
  @ApiSuccessResponse(PropertyResponseDto, {
    status: 200,
    description:
      'Property detail with images, amenities and reviews.',
  })
  @ApiResponse({
    status: 404,
    description: 'Property not found',
  })
  fetchPropertyById(
    @Param('id') id: string,
  ) {
    return this.propertyService.fetchPropertyById(id);
  }

  // ── DELETE PROPERTY ─────────────────────────────────────────
  @Delete('delete/:id')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary:
      'Delete a property — owner or admin only',
  })
  @ApiParam({
    name: 'id',
    description: 'Property UUID',
  })
  @ApiSuccessResponse(PropertyMessageResponseDto, {
    status: 200,
    description: 'Property deleted successfully.',
  })
  @ApiResponse({
    status: 401,
    description:
      'Unauthorized — not owner or admin',
  })
  @ApiResponse({
    status: 404,
    description: 'Property not found',
  })
  deleteProperty(
    @Param('id') id: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.propertyService.deleteProperty(
      id,
      userId,
      userRole,
    );
  }

  @Delete(':id')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Permanently delete a property — admin only' })
  @ApiParam({ name: 'id', description: 'Property UUID' })
  @ApiResponse({ status: 200, description: 'Property and eligible operational records deleted; financial records preserved' })
  @ApiResponse({ status: 403, description: 'Only administrators can permanently delete properties' })
  permanentlyDeleteProperty(
    @Param('id') id: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.propertyService.deleteProperty(id, userId, userRole);
  }
}
