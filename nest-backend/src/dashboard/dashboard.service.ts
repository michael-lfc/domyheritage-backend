import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  // ── LANDLORD DASHBOARD ──────────────────────────────────────
  async getLandlordDashboard(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('User not found');

    const [
      totalProperties,
      activeProperties,
      pendingProperties,
      totalTenants,
      activeTenants,
      totalRevenue,
      pendingMaintenanceTickets,
      recentProperties,
    ] = await Promise.all([
      this.prisma.property.count({ where: { user_id: userId } }),
      this.prisma.property.count({ where: { user_id: userId, status: 'approved', availability_status: 'rented' } }),
      this.prisma.property.count({ where: { user_id: userId, status: 'pending' } }),
      this.prisma.tenantProfile.count({ where: { landlord_id: userId } }),
      this.prisma.tenantProfile.count({ where: { landlord_id: userId, is_active: true } }),
      this.prisma.rentPayment.aggregate({
        where: { tenant: { tenant_profile: { landlord_id: userId } }, status: 'completed' },
        _sum: { amount: true },
      }),
      this.prisma.maintenanceTicket.count({
        where: { property: { user_id: userId }, status: 'open' },
      }),
      this.prisma.property.findMany({
        where: { user_id: userId },
        take: 5,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          property_title: true,
          status: true,
          availability_status: true,
          city: true,
          price: true,
          images: { where: { is_primary: true }, take: 1 },
        },
      }),
    ]);

    return {
      role: 'landlord',
      summary: {
        total_properties: totalProperties,
        active_properties: activeProperties,
        pending_properties: pendingProperties,
        total_tenants: totalTenants,
        active_tenants: activeTenants,
        total_revenue: Number(totalRevenue._sum.amount ?? 0),
        pending_maintenance_tickets: pendingMaintenanceTickets,
      },
      recent_properties: recentProperties,
    };
  }

  // ── TENANT DASHBOARD ────────────────────────────────────────
  async getTenantDashboard(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('User not found');

    const [
      tenantProfile,
      totalRentPayments,
      pendingRentPayments,
      maintenanceTickets,
      leaseDocuments,
      viewings,
    ] = await Promise.all([
      this.prisma.tenantProfile.findUnique({
        where: { tenant_id: userId },
        include: {
          property: {
            select: {
              id: true,
              property_title: true,
              address: true,
              city: true,
              state: true,
              images: { where: { is_primary: true }, take: 1 },
            },
          },
        },
      }),
      this.prisma.rentPayment.count({ where: { tenant_id: userId } }),
      this.prisma.rentPayment.count({ where: { tenant_id: userId, status: 'pending' } }),
      this.prisma.maintenanceTicket.findMany({
        where: { tenant_id: userId },
        take: 5,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          title: true,
          status: true,
          created_at: true,
        },
      }),
      this.prisma.leaseDocument.findMany({
        where: { tenant_id: userId },
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          document_url: true,
          signed: true,
          expires_at: true,
          created_at: true,
        },
      }),
      this.prisma.viewingSchedule.findMany({
        where: { user_id: userId, status: 'confirmed' },
        take: 3,
        orderBy: { scheduled_date: 'asc' },
        select: {
          id: true,
          scheduled_date: true,
          status: true,
          property: {
            select: {
              id: true,
              property_title: true,
              city: true,
            },
          },
        },
      }),
    ]);

    return {
      role: 'tenant',
      tenant_profile: tenantProfile,
      summary: {
        total_rent_payments: totalRentPayments,
        pending_rent_payments: pendingRentPayments,
        total_maintenance_tickets: maintenanceTickets.length,
        lease_documents: leaseDocuments.length,
      },
      recent_maintenance_tickets: maintenanceTickets,
      lease_documents: leaseDocuments,
      upcoming_viewings: viewings,
    };
  }

  // ── DEVELOPER DASHBOARD ─────────────────────────────────────
  async getDeveloperDashboard(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('User not found');

    const [
      totalProperties,
      activeConstructions,
      completedConstructions,
      totalInvestors,
      recentProperties,
    ] = await Promise.all([
      this.prisma.property.count({ where: { user_id: userId } }),
      this.prisma.construction.count({ where: { developer_id: userId, status: 'in_progress' } }),
      this.prisma.construction.count({ where: { developer_id: userId, status: 'completed' } }),
      this.prisma.investment.count({
        where: { property: { user_id: userId } },
      }),
      this.prisma.property.findMany({
        where: { user_id: userId },
        take: 5,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          property_title: true,
          status: true,
          city: true,
          price: true,
          is_fractional: true,
          construction: {
            select: {
              status: true,
              progress: true,
            },
          },
          images: { where: { is_primary: true }, take: 1 },
        },
      }),
    ]);

    return {
      role: 'developer',
      summary: {
        total_properties: totalProperties,
        active_constructions: activeConstructions,
        completed_constructions: completedConstructions,
        total_investors: totalInvestors,
      },
      recent_properties: recentProperties,
    };
  }

  // ── INVESTOR DASHBOARD ──────────────────────────────────────
  async getInvestorDashboard(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('User not found');

    const [
      totalInvestments,
      activeInvestments,
      maturedInvestments,
      totalInvested,
      recentInvestments,
    ] = await Promise.all([
      this.prisma.investment.count({ where: { user_id: userId } }),
      this.prisma.investment.count({ where: { user_id: userId, status: 'active' } }),
      this.prisma.investment.count({ where: { user_id: userId, status: 'matured' } }),
      this.prisma.investment.aggregate({
        where: { user_id: userId },
        _sum: { amount: true },
      }),
      this.prisma.investment.findMany({
        where: { user_id: userId },
        take: 5,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          shares: true,
          amount: true,
          status: true,
          returns: true,
          maturity_date: true,
          created_at: true,
          property: {
            select: {
              id: true,
              property_title: true,
              city: true,
              price_per_share: true,
              images: { where: { is_primary: true }, take: 1 },
            },
          },
        },
      }),
    ]);

    const totalReturns = recentInvestments.reduce(
      (sum, inv) => sum + Number(inv.returns ?? 0),
      0,
    );

    return {
      role: 'investor',
      summary: {
        total_investments: totalInvestments,
        active_investments: activeInvestments,
        matured_investments: maturedInvestments,
        total_invested: Number(totalInvested._sum.amount ?? 0),
        total_returns: totalReturns,
      },
      recent_investments: recentInvestments,
    };
  }

  // ── AGENT DASHBOARD ─────────────────────────────────────────
  async getAgentDashboard(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('User not found');

    const [
      totalListings,
      approvedListings,
      pendingListings,
      totalViews,
      totalFavorites,
      recentListings,
    ] = await Promise.all([
      this.prisma.property.count({ where: { user_id: userId } }),
      this.prisma.property.count({ where: { user_id: userId, status: 'approved' } }),
      this.prisma.property.count({ where: { user_id: userId, status: 'pending' } }),
      this.prisma.property.aggregate({
        where: { user_id: userId },
        _sum: { view_count: true },
      }),
      this.prisma.favorite.count({
        where: { property: { user_id: userId } },
      }),
      this.prisma.property.findMany({
        where: { user_id: userId },
        take: 5,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          property_title: true,
          status: true,
          availability_status: true,
          view_count: true,
          city: true,
          price: true,
          images: { where: { is_primary: true }, take: 1 },
        },
      }),
    ]);

    return {
      role: 'agent',
      summary: {
        total_listings: totalListings,
        approved_listings: approvedListings,
        pending_listings: pendingListings,
        total_views: Number(totalViews._sum.view_count ?? 0),
        total_favorites: totalFavorites,
      },
      recent_listings: recentListings,
    };
  }
}