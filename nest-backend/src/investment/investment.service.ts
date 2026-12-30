import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInvestmentDto } from './dto/create-investment.dto';

@Injectable()
export class InvestmentService {
  constructor(private prisma: PrismaService) {}

  // ── INVEST IN PROPERTY ──────────────────────────────────────
  async invest(userId: string, dto: CreateInvestmentDto) {
    const property = await this.prisma.property.findUnique({
      where: { id: dto.property_id },
    });

    if (!property) throw new NotFoundException('Property not found');

    if (!property.is_fractional) {
      throw new BadRequestException('This property is not available for fractional investment');
    }

    if (property.status !== 'approved') {
      throw new BadRequestException('Property is not available for investment');
    }

    if (!property.total_shares || !property.price_per_share) {
      throw new BadRequestException('Property investment details not configured');
    }

    // Check available shares
    const existingInvestments = await this.prisma.investment.aggregate({
      where: {
        property_id: dto.property_id,
        status: { in: ['active', 'matured'] },
      },
      _sum: { shares: true },
    });

    const purchasedShares = existingInvestments._sum.shares ?? 0;
    const availableShares = property.total_shares - purchasedShares;

    if (dto.shares > availableShares) {
      throw new BadRequestException(
        `Only ${availableShares} shares available for this property`,
      );
    }

    // Calculate total amount
    const totalAmount = Number(property.price_per_share) * dto.shares;

    // Create investment record
    const investment = await this.prisma.investment.create({
      data: {
        user_id: userId,
        property_id: dto.property_id,
        shares: dto.shares,
        amount: totalAmount.toString(),
        status: 'active',
      },
      include: {
        property: {
          select: {
            id: true,
            property_title: true,
            city: true,
            state: true,
            price_per_share: true,
            total_shares: true,
          },
        },
      },
    });

    return {
      message: 'Investment created successfully.',
      investment: {
        ...investment,
        total_amount: totalAmount,
        price_per_share: property.price_per_share,
        shares_purchased: dto.shares,
        shares_remaining: availableShares - dto.shares,
      },
    };
  }

  // ── GET MY INVESTMENTS ──────────────────────────────────────
  async getMyInvestments(userId: string) {
    const investments = await this.prisma.investment.findMany({
      where: { user_id: userId },
      include: {
        property: {
          select: {
            id: true,
            property_title: true,
            city: true,
            state: true,
            price_per_share: true,
            total_shares: true,
            images: {
              where: { is_primary: true },
              take: 1,
            },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const totalInvested = investments.reduce(
      (sum, inv) => sum + Number(inv.amount),
      0,
    );

    return {
      data: investments,
      summary: {
        total_investments: investments.length,
        total_invested: totalInvested,
      },
    };
  }

  // ── GET PROPERTY INVESTMENT DETAILS ─────────────────────────
  async getPropertyInvestmentDetails(propertyId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true,
        property_title: true,
        price: true,
        city: true,
        state: true,
        total_shares: true,
        price_per_share: true,
        is_fractional: true,
        images: {
          where: { is_primary: true },
          take: 1,
        },
      },
    });

    if (!property) throw new NotFoundException('Property not found');
    if (!property.is_fractional) {
      throw new BadRequestException('This property is not available for fractional investment');
    }

    // Get purchased shares
    const existingInvestments = await this.prisma.investment.aggregate({
      where: {
        property_id: propertyId,
        status: { in: ['active', 'matured'] },
      },
      _sum: { shares: true },
      _count: true,
    });

    const purchasedShares = existingInvestments._sum.shares ?? 0;
    const availableShares = (property.total_shares ?? 0) - purchasedShares;
    const percentageSold = property.total_shares
      ? Math.round((purchasedShares / property.total_shares) * 100)
      : 0;

    return {
      ...property,
      purchased_shares: purchasedShares,
      available_shares: availableShares,
      total_investors: existingInvestments._count,
      percentage_sold: percentageSold,
    };
  }

  // ── GET ALL INVESTMENTS (Admin) ─────────────────────────────
  async getAllInvestments() {
    const investments = await this.prisma.investment.findMany({
      include: {
        user: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
          },
        },
        property: {
          select: {
            id: true,
            property_title: true,
            city: true,
            price_per_share: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const totalInvested = investments.reduce(
      (sum, inv) => sum + Number(inv.amount),
      0,
    );

    return {
      data: investments,
      summary: {
        total_investments: investments.length,
        total_invested: totalInvested,
      },
    };
  }
}