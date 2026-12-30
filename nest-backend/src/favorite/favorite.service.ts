import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddFavoriteDto } from './dto/add-favorite.dto';

@Injectable()
export class FavoriteService {
  constructor(private prisma: PrismaService) {}

  // ── ADD OR REMOVE FAVORITE ──────────────────────────────────
  async addOrRemoveFavorite(userId: string, dto: AddFavoriteDto) {
    const property = await this.prisma.property.findUnique({
      where: { id: dto.property_id },
    });
    if (!property) throw new NotFoundException('Property not found');

    if (dto.is_favorite) {
      // Add to favorites
      await this.prisma.favorite.upsert({
        where: {
          user_id_property_id: {
            user_id: userId,
            property_id: dto.property_id,
          },
        },
        create: {
          user_id: userId,
          property_id: dto.property_id,
        },
        update: {},
      });

      return { message: 'Property added to favorites' };
    } else {
      // Remove from favorites
      await this.prisma.favorite.deleteMany({
        where: {
          user_id: userId,
          property_id: dto.property_id,
        },
      });

      return { message: 'Property removed from favorites' };
    }
  }

  // ── GET SINGLE FAVORITE ─────────────────────────────────────
  async getFavorite(userId: string, propertyId: string) {
    const favorite = await this.prisma.favorite.findUnique({
      where: {
        user_id_property_id: {
          user_id: userId,
          property_id: propertyId,
        },
      },
    });

    return { is_favorite: !!favorite };
  }

  // ── GET ALL FAVORITES ───────────────────────────────────────
  async getAllFavorites(
    userId: string,
    query: {
      page?: number;
      limit?: number;
      search?: string;
      property_type?: string;
      min_price?: string;
      max_price?: string;
      sort?: string;
    },
  ) {
    const { page = 1, limit = 10, search, property_type, min_price, max_price, sort } = query;
    const skip = (page - 1) * limit;

    const where: any = { user_id: userId };

    if (search || property_type || min_price || max_price) {
      where.property = {};
      if (search) {
        where.property.OR = [
          { property_title: { contains: search, mode: 'insensitive' } },
          { city: { contains: search, mode: 'insensitive' } },
          { state: { contains: search, mode: 'insensitive' } },
        ];
      }
      if (property_type) where.property.property_type = { contains: property_type, mode: 'insensitive' };
      if (min_price) where.property.price = { gte: min_price };
      if (max_price) where.property.price = { ...where.property.price, lte: max_price };
    }

    let orderBy: any = { created_at: 'desc' };
    if (sort === 'price_asc') orderBy = { property: { price: 'asc' } };
    if (sort === 'price_desc') orderBy = { property: { price: 'desc' } };

    const [favorites, total] = await Promise.all([
      this.prisma.favorite.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          property: {
            include: {
              images: {
                where: { is_primary: true },
                take: 1,
              },
            },
          },
        },
      }),
      this.prisma.favorite.count({ where }),
    ]);

    return {
      data: favorites,
      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    };
  }
}