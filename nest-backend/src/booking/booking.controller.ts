import {
  Controller,
  Post,
  Get,
  Patch,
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
} from '@nestjs/swagger';
import { BookingService } from './booking.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';

@ApiTags('Booking')
@Controller('booking')
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  @Post('create')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a shortlet booking' })
  @ApiResponse({
    status: 201,
    description: 'Booking created successfully.',
    schema: {
      example: {
        success: true,
        data: {
          message: 'Booking created successfully. Proceed to payment.',
          booking: {
            id: 'uuid',
            property_id: 'uuid',
            check_in: '2026-08-01T00:00:00.000Z',
            check_out: '2026-08-05T00:00:00.000Z',
            guests: 2,
            nights: 4,
            price_per_night: '50000',
            total_amount: 200000,
            status: 'pending',
            property: {
              property_title: 'Luxury Shortlet Apartment',
              city: 'Lagos',
            },
          },
          payment: {
            type: 'booking_payment',
            booking_id: 'uuid',
            hold_expires_at: '2026-08-01T10:30:00.000Z',
          },
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Property not available or dates conflict' })
  @ApiResponse({ status: 404, description: 'Property not found' })
  createBooking(
    @GetUser('id') userId: string,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingService.createBooking(userId, dto);
  }

  @Get('my-bookings')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get my bookings' })
  @ApiResponse({ status: 200, description: 'List of user bookings' })
  getMyBookings(@GetUser('id') userId: string) {
    return this.bookingService.getMyBookings(userId);
  }

  @Get('property/:propertyId')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get all bookings for a property — host or admin only' })
  @ApiParam({ name: 'propertyId', description: 'Property UUID' })
  @ApiResponse({ status: 200, description: 'List of property bookings' })
  getPropertyBookings(
    @Param('propertyId') propertyId: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.bookingService.getPropertyBookings(propertyId, userId, userRole);
  }

  @Get('available-dates/:propertyId')
  @ApiOperation({ summary: 'Get available dates for a shortlet property' })
  @ApiParam({ name: 'propertyId', description: 'Property UUID' })
  @ApiResponse({
    status: 200,
    description: 'Available dates for the next 90 days.',
    schema: {
      example: {
        success: true,
        data: {
          property_id: 'uuid',
          price_per_night: '50000',
          booked_dates: [
            { check_in: '2026-08-01', check_out: '2026-08-05' },
          ],
        },
      },
    },
  })
  getAvailableDates(@Param('propertyId') propertyId: string) {
    return this.bookingService.getAvailableDates(propertyId);
  }

  @Patch(':id/status')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Update booking status',
    description:
      'Guests may cancel their own unpaid booking. Hosts may cancel or complete. ' +
      'Bookings are confirmed automatically when paid via `POST /payment/initialize-payment` with `type: "booking_payment"` and `booking_id`.',
  })
  @ApiParam({ name: 'id', description: 'Booking UUID' })
  @ApiResponse({ status: 200, description: 'Booking status updated' })
  updateBookingStatus(
    @Param('id') bookingId: string,
    @Query('status') status: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: string,
  ) {
    return this.bookingService.updateBookingStatus(bookingId, status, userId, userRole);
  }

  @Get('all')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get all bookings — Admin only' })
  @ApiResponse({ status: 200, description: 'List of all bookings' })
  getAllBookings() {
    return this.bookingService.getAllBookings();
  }
}