import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';

@Injectable()
export class PlanService {
  constructor(private prisma: PrismaService) {}

  async getAllPlans(includeInactive = false) {
    return this.prisma.plan.findMany({
      ...(includeInactive ? {} : { where: { is_active: true } }),
      orderBy: { price: 'asc' },
    });
  }

  async createPlan(dto: CreatePlanDto) {
    const plan = await this.prisma.plan.create({
      data: { ...dto, price: dto.price.toString() },
    });
    return { message: 'Plan created successfully', plan };
  }

  async updatePlan(id: string, dto: UpdatePlanDto) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('Plan not found');

    const updated = await this.prisma.plan.update({
      where: { id },
      data: { ...dto, price: dto.price?.toString() },
    });
    return { message: 'Plan updated successfully', plan: updated };
  }

  private async isSubscriptionForeignKeyViolation(error: unknown, planId: string): Promise<boolean> {
    const databaseError = error as {
      code?: string;
      message?: string;
      meta?: { code?: string; message?: string; field_name?: string };
    };
    const errorText = `${databaseError.message ?? ''} ${databaseError.meta?.message ?? ''} ${databaseError.meta?.field_name ?? ''}`;
    const errorCode = databaseError.code ?? databaseError.meta?.code;
    const hasForeignKeySignal =
      (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') ||
      errorCode === 'P2003' ||
      errorCode === 'P2014' ||
      errorCode === '23001' ||
      errorCode === '23503' ||
      /23001|23503/i.test(errorText);

    if (!hasForeignKeySignal) return false;

    // Do not turn an unrelated FK failure into a successful deactivation.
    // PostgreSQL/Prisma messages normally include the relation name; when they
    // do not, confirm that a subscription now exists (the expected race case).
    if (/subscription|subscriptions_plan_id_fkey|planto subscription|plan_id/i.test(errorText)) {
      return true;
    }

    return (await this.prisma.subscription.count({ where: { plan_id: planId } })) > 0;
  }

  async deletePlan(id: string) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('Plan not found');

    const subscriptionCount = await this.prisma.subscription.count({ where: { plan_id: id } });
    if (subscriptionCount > 0) {
      const updated = await this.prisma.plan.update({
        where: { id },
        data: { is_active: false, deleted_at: new Date() },
      });
      return {
        message: 'Subscription plan successfully deactivated',
        data: { id: updated.id, is_active: updated.is_active },
      };
    }

    try {
      await this.prisma.plan.delete({ where: { id } });
      return { message: 'Subscription plan deleted successfully' };
    } catch (error) {
      if (await this.isSubscriptionForeignKeyViolation(error, id)) {
        const deactivatedPlan = await this.prisma.plan.update({
          where: { id },
          data: { is_active: false, deleted_at: new Date() },
        });
        return {
          message: 'Subscription plan successfully deactivated',
          data: { id: deactivatedPlan.id, is_active: deactivatedPlan.is_active },
        };
      }
      throw error;
    }
  }
}
