import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscribeNewsletterDto } from './dto/subscribe-newsletter.dto';

@Injectable()
export class NewsletterService {
  constructor(private prisma: PrismaService) {}

  async subscribe(dto: SubscribeNewsletterDto, userId?: string) {
    const existing = await this.prisma.newsletter.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already subscribed');

    const newsletter = await this.prisma.newsletter.create({
      data: { email: dto.email, user_id: userId ?? null },
    });

    return { message: 'Subscribed to newsletter successfully', newsletter };
  }

  async unsubscribe(email: string) {
    await this.prisma.newsletter.deleteMany({ where: { email } });
    return { message: 'Unsubscribed from newsletter successfully' };
  }

  async getAllSubscribers() {
    return this.prisma.newsletter.findMany({ orderBy: { created_at: 'desc' } });
  }
}