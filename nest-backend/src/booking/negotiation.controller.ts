import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessArrayResponse, ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { ApiErrorResponses } from '../common/decorators/api-error-responses.decorator';
import { NegotiationService } from './negotiation.service';
import { CreateNegotiationOfferDto } from './dto/create-negotiation-offer.dto';
import { CreateNegotiationMessageDto } from './dto/create-negotiation-message.dto';
import { DecideNegotiationOfferDto } from './dto/decide-negotiation-offer.dto';
import { NegotiationActionResponseDto, NegotiationDto } from './dto/responses/negotiation-response.dto';

@ApiTags('Property Negotiations')
@ApiBearerAuth('access-token')
@UseGuards(JwtGuard)
@Controller('booking')
export class NegotiationController {
  constructor(private readonly negotiations: NegotiationService) {}

  @Post('properties/:propertyId/negotiations')
  @ApiOperation({
    summary: 'Start or retrieve a property-specific rental negotiation',
    description: 'Creates one negotiation thread for the current tenant and rent/lease property. Repeated calls return the existing thread.',
  })
  @ApiParam({ name: 'propertyId', description: 'Property UUID' })
  @ApiSuccessResponse(NegotiationActionResponseDto, { status: 201 })
  @ApiErrorResponses({ 400: 'Property is not a rentable listing or is unavailable', 401: true, 404: 'Property not found' })
  start(@Param('propertyId') propertyId: string, @GetUser('id') userId: string) {
    return this.negotiations.startForProperty(userId, propertyId);
  }

  @Get('properties/:propertyId/negotiations')
  @ApiOperation({
    summary: 'List negotiation threads for a property visible to the current user',
    description: 'A tenant sees their own thread; the landlord sees threads for tenants negotiating that property.',
  })
  @ApiParam({ name: 'propertyId', description: 'Property UUID' })
  @ApiSuccessArrayResponse(NegotiationDto)
  @ApiErrorResponses({ 401: true })
  listForProperty(
    @Param('propertyId') propertyId: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.negotiations.listForProperty(userId, propertyId, userRole);
  }

  @Get('negotiations')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'List all property negotiation conversations — Admin only' })
  @ApiSuccessArrayResponse(NegotiationDto)
  listAll() {
    return this.negotiations.listAll();
  }

  @Get('my-negotiations')
  @ApiOperation({ summary: 'List property negotiation threads involving the current user' })
  @ApiSuccessArrayResponse(NegotiationDto)
  listMine(@GetUser('id') userId: string, @GetUser('role') userRole: string) {
    return this.negotiations.listMine(userId, userRole);
  }

  @Get('negotiations/:id')
  @ApiOperation({ summary: 'Get a property negotiation, its offers and its messages' })
  @ApiParam({ name: 'id', description: 'Negotiation UUID' })
  @ApiSuccessResponse(NegotiationDto)
  @ApiErrorResponses({ 401: true, 403: 'Not a negotiation participant', 404: 'Negotiation not found' })
  getOne(@Param('id') id: string, @GetUser('id') userId: string, @GetUser('role') userRole: string) {
    return this.negotiations.getOne(id, userId, userRole);
  }

  @Post('negotiations/:id/messages')
  @ApiOperation({ summary: 'Send a message in a property negotiation thread' })
  @ApiParam({ name: 'id', description: 'Negotiation UUID' })
  @ApiBody({ type: CreateNegotiationMessageDto })
  @ApiSuccessResponse(NegotiationActionResponseDto)
  @ApiErrorResponses({ 400: 'Negotiation is closed or message is invalid', 401: true, 403: 'Not a negotiation participant' })
  sendMessage(@Param('id') id: string, @GetUser('id') userId: string, @Body() dto: CreateNegotiationMessageDto) {
    return this.negotiations.sendMessage(id, userId, dto);
  }

  @Post('negotiations/:id/offers')
  @ApiOperation({
    summary: 'Submit an initial offer or counteroffer',
    description: 'Only one offer may be awaiting a response at a time. The other party must respond or counter it.',
  })
  @ApiParam({ name: 'id', description: 'Negotiation UUID' })
  @ApiBody({ type: CreateNegotiationOfferDto })
  @ApiSuccessResponse(NegotiationActionResponseDto, { status: 201 })
  @ApiErrorResponses({ 400: 'Negotiation closed, pending offer exists, or currency mismatch', 401: true, 403: 'Not a negotiation participant' })
  makeOffer(@Param('id') id: string, @GetUser('id') userId: string, @Body() dto: CreateNegotiationOfferDto) {
    return this.negotiations.makeOffer(id, userId, dto);
  }

  @Patch('negotiations/:id/offers/:offerId/decision')
  @ApiOperation({ summary: 'Accept or reject the other party’s pending offer' })
  @ApiParam({ name: 'id', description: 'Negotiation UUID' })
  @ApiParam({ name: 'offerId', description: 'Offer UUID' })
  @ApiBody({ type: DecideNegotiationOfferDto })
  @ApiSuccessResponse(NegotiationActionResponseDto)
  @ApiErrorResponses({ 400: 'Offer is no longer pending or negotiation is closed', 401: true, 403: 'Only the other party may respond', 404: 'Offer not found' })
  decideOffer(
    @Param('id') id: string,
    @Param('offerId') offerId: string,
    @GetUser('id') userId: string,
    @Body() dto: DecideNegotiationOfferDto,
  ) {
    return this.negotiations.decideOffer(id, offerId, userId, dto);
  }
}
