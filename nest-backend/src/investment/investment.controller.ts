import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { InvestmentService } from './investment.service';
import { CreateInvestmentDto } from './dto/create-investment.dto';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';

@ApiTags('Investment')
@Controller('investment')
export class InvestmentController {
  constructor(private readonly investmentService: InvestmentService) {}

  @Post('invest')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Invest in a fractional property' })
  @ApiResponse({
    status: 201,
    description: 'Investment created successfully.',
    schema: {
      example: {
        success: true,
        data: {
          message: 'Investment created successfully.',
          investment: {
            id: 'uuid',
            shares_purchased: 5,
            price_per_share: '100000',
            total_amount: 500000,
            shares_remaining: 45,
            status: 'active',
            property: {
              property_title: 'Luxury Apartment Complex',
              city: 'Lagos',
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Not a fractional property or insufficient shares' })
  @ApiResponse({ status: 404, description: 'Property not found' })
  invest(
    @GetUser('id') userId: string,
    @Body() dto: CreateInvestmentDto,
  ) {
    return this.investmentService.invest(userId, dto);
  }

  @Get('my-investments')
  @UseGuards(JwtGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get my investment portfolio' })
  @ApiResponse({
    status: 200,
    description: 'User investment portfolio.',
    schema: {
      example: {
        success: true,
        data: {
          data: [],
          summary: {
            total_investments: 0,
            total_invested: 0,
          },
        },
      },
    },
  })
  getMyInvestments(@GetUser('id') userId: string) {
    return this.investmentService.getMyInvestments(userId);
  }

  @Get('property/:propertyId')
  @ApiOperation({ summary: 'Get investment details for a property' })
  @ApiParam({ name: 'propertyId', description: 'Property UUID' })
  @ApiResponse({
    status: 200,
    description: 'Property investment details.',
    schema: {
      example: {
        success: true,
        data: {
          id: 'uuid',
          property_title: 'Luxury Apartment Complex',
          total_shares: 100,
          price_per_share: '100000',
          purchased_shares: 55,
          available_shares: 45,
          total_investors: 10,
          percentage_sold: 55,
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Property not found' })
  getPropertyInvestmentDetails(@Param('propertyId') propertyId: string) {
    return this.investmentService.getPropertyInvestmentDetails(propertyId);
  }

  @Get('all')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get all investments — Admin only' })
  @ApiResponse({
    status: 200,
    description: 'All investments with summary.',
    schema: {
      example: {
        success: true,
        data: {
          data: [
            {
              id: 'uuid',
              shares: 5,
              amount: '500000',
              status: 'active',
              created_at: '2026-07-01T00:00:00.000Z',
              user: {
                id: 'uuid',
                first_name: 'John',
                last_name: 'Doe',
                email: 'john@example.com',
              },
              property: {
                id: 'uuid',
                property_title: 'Luxury Apartment Complex',
                city: 'Lagos',
                price_per_share: '100000',
              },
            },
          ],
          summary: {
            total_investments: 1,
            total_invested: 500000,
          },
        },
      },
    },
  })
  getAllInvestments() {
    return this.investmentService.getAllInvestments();
  }
}