import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../common/guards/jwt.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { ApiSuccessArrayResponse, ApiSuccessResponse } from '../common/decorators/api-success-response.decorator';
import { ApiErrorResponses } from '../common/decorators/api-error-responses.decorator';
import { RentalApplicationService } from './rental-application.service';
import { CreateRentalApplicationDto } from './dto/create-rental-application.dto';
import { DecideRentalApplicationDto } from './dto/decide-rental-application.dto';
import {
  DecideRentalApplicationResponseDto,
  RentalApplicationDto,
  SubmitRentalApplicationResponseDto,
} from './dto/responses/rental-application-response.dto';

@ApiTags('Rental Applications')
@ApiBearerAuth('access-token')
@UseGuards(JwtGuard)
@Controller('booking')
export class RentalApplicationController {
  constructor(private readonly rentalApplications: RentalApplicationService) {}

  @Post('rental-applications')
  @ApiOperation({
    summary: 'Apply to rent or lease a property',
    description:
      'Apply directly at the advertised price, or include an accepted negotiation_id to apply at the agreed negotiated price. ' +
      'The backend snapshots the final agreed amount. Landlord/admin approval is required before payment.',
  })
  @ApiBody({ type: CreateRentalApplicationDto })
  @ApiSuccessResponse(SubmitRentalApplicationResponseDto, { status: 201 })
  @ApiErrorResponses({ 400: 'Property unavailable, duplicate active application, or negotiation not accepted', 401: true, 404: 'Property not found' })
  create(@GetUser('id') userId: string, @Body() dto: CreateRentalApplicationDto) {
    return this.rentalApplications.create(userId, dto);
  }

  @Get('my-rental-applications')
  @ApiOperation({ summary: 'Get my rental applications' })
  @ApiSuccessArrayResponse(RentalApplicationDto, { description: 'Applications submitted by the current user' })
  getMine(@GetUser('id') userId: string) {
    return this.rentalApplications.getMine(userId);
  }

  @Get('landlord/rental-applications')
  @ApiOperation({ summary: 'Get rental applications for properties I manage' })
  @ApiSuccessArrayResponse(RentalApplicationDto, { description: 'Applications awaiting or past landlord review' })
  getForLandlord(@GetUser('id') userId: string, @GetUser('role') role: string) {
    return this.rentalApplications.getForLandlord(userId, role);
  }

  @Get('rental-applications/:id')
  @ApiOperation({ summary: 'Get a rental application visible to its applicant, landlord, or admin' })
  @ApiParam({ name: 'id', description: 'Rental application UUID' })
  @ApiSuccessResponse(RentalApplicationDto)
  @ApiErrorResponses({ 401: true, 403: 'Not authorized', 404: 'Rental application not found' })
  getOne(@Param('id') id: string, @GetUser('id') userId: string, @GetUser('role') role: string) {
    return this.rentalApplications.getOne(id, userId, role);
  }

  @Patch('rental-applications/:id/decision')
  @ApiOperation({
    summary: 'Landlord/admin approves or rejects a rental application',
    description: 'Approval is possible only while the property remains available and any linked negotiation remains agreed.',
  })
  @ApiParam({ name: 'id', description: 'Rental application UUID' })
  @ApiBody({ type: DecideRentalApplicationDto })
  @ApiSuccessResponse(DecideRentalApplicationResponseDto)
  @ApiErrorResponses({ 400: 'Application already reviewed or property unavailable', 401: true, 403: 'Only landlord/admin may review', 404: 'Application not found' })
  decide(
    @Param('id') id: string,
    @GetUser('id') userId: string,
    @GetUser('role') role: string,
    @Body() dto: DecideRentalApplicationDto,
  ) {
    return this.rentalApplications.decide(id, userId, role, dto);
  }
}