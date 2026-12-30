import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { JwtGuard } from '../common/guards/jwt.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';

@ApiTags('Dashboard')
@UseGuards(JwtGuard)
@ApiBearerAuth('access-token')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  // ── LANDLORD DASHBOARD ──────────────────────────────────────
  @Get('landlord')
  @UseGuards(RolesGuard)
  @Roles('landlord', 'admin')
  @ApiOperation({ summary: 'Get landlord dashboard — Landlord/Admin only' })
  @ApiResponse({
    status: 200,
    description: 'Landlord dashboard data.',
    schema: {
      example: {
        success: true,
        data: {
          role: 'landlord',
          summary: {
            total_properties: 5,
            active_properties: 3,
            pending_properties: 1,
            total_tenants: 8,
            active_tenants: 6,
            total_revenue: 2400000,
            pending_maintenance_tickets: 2,
          },
          recent_properties: [
            {
              id: 'uuid',
              property_title: '3-Bedroom Flat',
              status: 'approved',
              availability_status: 'rented',
              city: 'Lagos',
              price: '150000',
              images: [],
            },
          ],
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — not a landlord' })
  getLandlordDashboard(@GetUser('id') userId: string) {
    return this.dashboardService.getLandlordDashboard(userId);
  }

  // ── TENANT DASHBOARD ────────────────────────────────────────
  @Get('tenant')
  @UseGuards(RolesGuard)
  @Roles('tenant', 'admin')
  @ApiOperation({ summary: 'Get tenant dashboard — Tenant/Admin only' })
  @ApiResponse({
    status: 200,
    description: 'Tenant dashboard data.',
    schema: {
      example: {
        success: true,
        data: {
          role: 'tenant',
          tenant_profile: {
            id: 'uuid',
            monthly_rent: '150000',
            lease_start: '2026-01-01',
            lease_end: '2027-01-01',
            is_active: true,
            property: {
              property_title: '3-Bedroom Flat',
              address: '15 Marina Street',
              city: 'Lagos',
            },
          },
          summary: {
            total_rent_payments: 6,
            pending_rent_payments: 1,
            total_maintenance_tickets: 2,
            lease_documents: 1,
          },
          recent_maintenance_tickets: [],
          lease_documents: [],
          upcoming_viewings: [],
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — not a tenant' })
  getTenantDashboard(@GetUser('id') userId: string) {
    return this.dashboardService.getTenantDashboard(userId);
  }

  // ── DEVELOPER DASHBOARD ─────────────────────────────────────
  @Get('developer')
  @UseGuards(RolesGuard)
  @Roles('developer', 'admin')
  @ApiOperation({ summary: 'Get developer dashboard — Developer/Admin only' })
  @ApiResponse({
    status: 200,
    description: 'Developer dashboard data.',
    schema: {
      example: {
        success: true,
        data: {
          role: 'developer',
          summary: {
            total_properties: 10,
            active_constructions: 3,
            completed_constructions: 7,
            total_investors: 45,
          },
          recent_properties: [
            {
              id: 'uuid',
              property_title: 'Luxury Apartment Complex',
              status: 'approved',
              city: 'Lagos',
              is_fractional: true,
              construction: { status: 'in_progress', progress: 65 },
              images: [],
            },
          ],
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — not a developer' })
  getDeveloperDashboard(@GetUser('id') userId: string) {
    return this.dashboardService.getDeveloperDashboard(userId);
  }

  // ── INVESTOR DASHBOARD ──────────────────────────────────────
  @Get('investor')
  @UseGuards(RolesGuard)
  @Roles('investor', 'admin')
  @ApiOperation({ summary: 'Get investor dashboard — Investor/Admin only' })
  @ApiResponse({
    status: 200,
    description: 'Investor portfolio dashboard.',
    schema: {
      example: {
        success: true,
        data: {
          role: 'investor',
          summary: {
            total_investments: 5,
            active_investments: 3,
            matured_investments: 2,
            total_invested: 2500000,
            total_returns: 125000,
          },
          recent_investments: [
            {
              id: 'uuid',
              shares: 5,
              amount: '500000',
              status: 'active',
              returns: null,
              maturity_date: '2027-01-01',
              property: {
                property_title: 'Luxury Apartment Complex',
                city: 'Lagos',
                price_per_share: '100000',
              },
            },
          ],
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — not an investor' })
  getInvestorDashboard(@GetUser('id') userId: string) {
    return this.dashboardService.getInvestorDashboard(userId);
  }

  // ── AGENT DASHBOARD ─────────────────────────────────────────
  @Get('agent')
  @UseGuards(RolesGuard)
  @Roles('agent', 'admin')
  @ApiOperation({ summary: 'Get agent dashboard — Agent/Admin only' })
  @ApiResponse({
    status: 200,
    description: 'Agent listings dashboard.',
    schema: {
      example: {
        success: true,
        data: {
          role: 'agent',
          summary: {
            total_listings: 15,
            approved_listings: 12,
            pending_listings: 3,
            total_views: 1250,
            total_favorites: 87,
          },
          recent_listings: [
            {
              id: 'uuid',
              property_title: '4-Bedroom Duplex',
              status: 'approved',
              availability_status: 'available',
              view_count: 45,
              city: 'Lagos',
              price: '130000000',
              images: [],
            },
          ],
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — not an agent' })
  getAgentDashboard(@GetUser('id') userId: string) {
    return this.dashboardService.getAgentDashboard(userId);
  }
}