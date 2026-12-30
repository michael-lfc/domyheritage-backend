import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewService {
  constructor(private prisma: PrismaService) {}

  async createReview(userId: string, dto: CreateReviewDto) {
    const property = await this.prisma.property.findUnique({ where: { id: dto.property_id } });
    if (!property) throw new NotFoundException('Property not found');

    const existing = await this.prisma.review.findUnique({
      where: { user_id_property_id: { user_id: userId, property_id: dto.property_id } },
    });
    if (existing) throw new ConflictException('You have already reviewed this property');

    const review = await this.prisma.review.create({
      data: { user_id: userId, property_id: dto.property_id, rating: dto.rating, comment: dto.comment },
      include: { user: { select: { id: true, first_name: true, last_name: true, avatar: true } } },
    });

    return { message: 'Review submitted successfully', review };
  }

  async getPropertyReviews(propertyId: string) {
    const reviews = await this.prisma.review.findMany({
      where: { property_id: propertyId },
      include: { user: { select: { id: true, first_name: true, last_name: true, avatar: true } } },
      orderBy: { created_at: 'desc' },
    });

    const avgRating = reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

    return { data: reviews, avg_rating: Math.round(avgRating * 10) / 10, total: reviews.length };
  }
}