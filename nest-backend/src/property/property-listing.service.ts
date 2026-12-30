import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { computeListingReadiness } from './listing-readiness';
import { getListingFeeQuote } from './listing-fees';
import { ListMyListingsDto, ListingFeeQueryDto } from './dto/list-my-listings.dto';

/**
 * The lister's side of a property: "Manage Your Listing", the completeness bar
 * on the Media & Documents step, and the final "Publish Listing" button.
 *
 * Mental model: a listing is a draft document on your desk (draft). Pressing
 * Publish hands it to the review team's inbox (pending). They then approve or
 * reject it. Only approved listings are visible to the public.
 */
@Injectable()
export class PropertyListingService {
  constructor(private readonly prisma: PrismaService) {}

  private async loadOwned(id: string, userId: string, role: string) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: {
        images: { select: { is_primary: true } },
        document_vault: { select: { id: true } },
      },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (role !== 'admin' && property.user_id !== userId) {
      // Same answer as "does not exist" so other people's drafts cannot be probed.
      throw new NotFoundException('Property not found');
    }
    return property;
  }

  private readinessOf(property: Awaited<ReturnType<PropertyListingService['loadOwned']>>) {
    return computeListingReadiness({
      property_title: property.property_title,
      property_description: property.property_description,
      property_type: property.property_type,
      property_category: property.property_category,
      address: property.address,
      city: property.city,
      state: property.state,
      price: Number(property.price.toString()),
      image_count: property.images.length,
      has_primary_image: property.images.some((i) => i.is_primary),
      virtual_tour: property.virtual_tour,
      ownership_proof: property.ownership_proof,
      vault_document_count: property.document_vault.length,
    });
  }

  // ── MANAGE YOUR LISTINGS ────────────────────────────────────

  async fetchMyListings(userId: string, dto: ListMyListingsDto) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 10;
    const where: Prisma.PropertyWhereInput = { user_id: userId, ...(dto.status ? { status: dto.status } : {}) };

    const [rows, total, grouped] = await Promise.all([
      this.prisma.property.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          property_title: true,
          property_category: true,
          city: true,
          state: true,
          price: true,
          currency: true,
          status: true,
          availability_status: true,
          is_shortlet: true,
          view_count: true,
          created_at: true,
          images: { select: { image_url: true, is_primary: true }, orderBy: { is_primary: 'desc' }, take: 1 },
        },
      }),
      this.prisma.property.count({ where }),
      this.prisma.property.groupBy({ by: ['status'], where: { user_id: userId }, _count: { _all: true } }),
    ]);

    const counts = { draft: 0, pending: 0, approved: 0, rejected: 0 };
    for (const g of grouped) counts[g.status] = g._count._all;

    return {
      data: rows.map((p) => ({
        id: p.id,
        property_title: p.property_title,
        property_category: p.property_category,
        city: p.city,
        state: p.state,
        price: p.price.toString(),
        currency: p.currency,
        status: p.status,
        availability_status: p.availability_status,
        is_shortlet: p.is_shortlet,
        view_count: p.view_count,
        cover_image: p.images[0]?.image_url ?? null,
        created_at: p.created_at.toISOString(),
      })),
      status_counts: counts,
      meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
    };
  }

  // ── COMPLETENESS BAR ────────────────────────────────────────

  async getReadiness(id: string, userId: string, role: string) {
    const property = await this.loadOwned(id, userId, role);
    return { property_id: property.id, status: property.status, ...this.readinessOf(property) };
  }

  // ── PUBLISH LISTING ─────────────────────────────────────────

  async submitForReview(id: string, userId: string, role: string) {
    const property = await this.loadOwned(id, userId, role);

    if (property.status !== 'draft') {
      throw new BadRequestException(
        property.status === 'pending'
          ? 'This listing has already been submitted and is awaiting review'
          : `Only draft listings can be submitted (this one is ${property.status})`,
      );
    }

    const readiness = this.readinessOf(property);
    if (!readiness.can_submit) {
      throw new BadRequestException(
        `Complete these before publishing: ${readiness.missing_required.join(', ')}`,
      );
    }

    // updateMany with the status in the filter: two quick double-clicks cannot both submit.
    const result = await this.prisma.property.updateMany({
      where: { id, status: 'draft' },
      data: { status: 'pending' },
    });
    if (result.count !== 1) {
      throw new BadRequestException('This listing has already been submitted');
    }

    return {
      message: 'Listing submitted for verification.',
      property_id: id,
      status: 'pending' as const,
      estimated_review_minutes: 15,
    };
  }

  // ── FEE INFORMATION ─────────────────────────────────────────

  getListingFees(query: ListingFeeQueryDto) {
    return getListingFeeQuote(query.property_category, query.price, (query.currency ?? 'NGN').toUpperCase());
  }
}