import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscribeDto } from './dto/subscribe.dto';
import { ValidateSubscriptionDto } from './dto/validate-subscription.dto';

@Injectable()
export class SubscriptionService {
  constructor(private prisma: PrismaService) {}

  async subscribeToPlan(userId: string, dto: SubscribeDto) {
    const plan = await this.prisma.plan.findUnique({ where: { id: dto.plan_id } });
    if (!plan || !plan.is_active) {
      throw new NotFoundException('Plan not found or is no longer available');
    }

    const expires_at = new Date();
    expires_at.setDate(expires_at.getDate() + parseInt(plan.duration));

    const subscription = await this.prisma.subscription.upsert({
      where: { user_id: userId },
      create: {
        user_id: userId,
        plan_id: dto.plan_id,
        reference: dto.reference,
        is_active: false,
        expires_at,
      },
      update: {
        plan_id: dto.plan_id,
        reference: dto.reference,
        is_active: false,
        expires_at,
      },
      include: { plan: true },
    });

    return { message: 'Subscribed successfully. Pending payment validation.', subscription };
  }

  async validateSubscription(userId: string, dto: ValidateSubscriptionDto) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { user_id: userId },
    });
    if (!subscription) throw new NotFoundException('Subscription not found');
    if (subscription.reference !== dto.reference) {
      throw new BadRequestException('Invalid subscription reference');
    }

    const updated = await this.prisma.subscription.update({
      where: { user_id: userId },
      data: { is_active: true },
      include: { plan: true },
    });

    return { message: 'Subscription activated successfully', subscription: updated };
  }

  async deleteSubscription(userId: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { user_id: userId },
    });
    if (!subscription) throw new NotFoundException('Subscription not found');

    await this.prisma.subscription.delete({
      where: { user_id: userId },
    });

    return {
      message: 'Subscription deleted successfully',
      subscription,
    };
  }

  async getSubscriptionMetrics() {
    const [total, active] = await Promise.all([
      this.prisma.subscription.count(),
      this.prisma.subscription.count({ where: { is_active: true } }),
    ]);
    return { total, active, inactive: total - active };
  }
}
