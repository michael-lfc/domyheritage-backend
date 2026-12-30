import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionQueryDto } from './dto/transaction-query.dto';

@Injectable()
export class TransactionService {
  constructor(private prisma: PrismaService) {}

  // ── USER TRANSACTION HISTORY ────────────────────────────────
  async getUserTransactionHistory(
    userId: string,
    dto: TransactionQueryDto,
  ) {
    const { page = 1, limit = 10, status, from, to, order = 'desc' } = dto;
    const skip = (page - 1) * limit;

    // Build dynamic where clause
    const where: any = { user_id: userId };

    if (status) where.status = status;

    if (from || to) {
      where.created_at = {};
      if (from) where.created_at.gte = new Date(from);
      if (to) where.created_at.lte = new Date(to);
    }

    const [transactions, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: order as 'asc' | 'desc' },
        include: {
          property: {
            select: {
              id: true,
              property_title: true,
              city: true,
              state: true,
              images: {
                where: { is_primary: true },
                take: 1,
              },
            },
          },
          escrow: true,
        },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      data: transactions,
      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    };
  }

  // ── USER TRANSACTION STATS ──────────────────────────────────
  async getUserTransactionStats(userId: string) {
    const [
      totalTransactions,
      totalCompleted,
      totalPending,
      totalInEscrow,
      totalDisputed,
      totalRefunded,
    ] = await Promise.all([
      this.prisma.transaction.count({ where: { user_id: userId } }),
      this.prisma.transaction.count({
        where: { user_id: userId, status: 'completed' },
      }),
      this.prisma.transaction.count({
        where: { user_id: userId, status: 'pending' },
      }),
      this.prisma.transaction.count({
        where: { user_id: userId, status: 'in_escrow' },
      }),
      this.prisma.transaction.count({
        where: { user_id: userId, status: 'disputed' },
      }),
      this.prisma.transaction.count({
        where: { user_id: userId, status: 'refunded' },
      }),
    ]);

    // Calculate total amount spent
    const completedTransactions = await this.prisma.transaction.findMany({
      where: { user_id: userId, status: 'completed' },
      select: { amount: true, currency: true },
    });

    const totalAmountSpent = completedTransactions.reduce(
      (sum, t) => sum + Number(t.amount),
      0,
    );

    return {
      total_transactions: totalTransactions,
      completed: totalCompleted,
      pending: totalPending,
      in_escrow: totalInEscrow,
      disputed: totalDisputed,
      refunded: totalRefunded,
      total_amount_spent: totalAmountSpent,
    };
  }

  // ── GET SINGLE TRANSACTION ──────────────────────────────────
  async getTransactionById(id: string, userId: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, user_id: userId },
      include: {
        property: {
          select: {
            id: true,
            property_title: true,
            city: true,
            state: true,
            price: true,
            images: {
              where: { is_primary: true },
              take: 1,
            },
          },
        },
        escrow: true,
      },
    });

    if (!transaction) throw new NotFoundException('Transaction not found');
    return transaction;
  }

  // ── ADMIN TRANSACTION SUMMARY ───────────────────────────────
  async getAdminTransactionSummary(dto: TransactionQueryDto) {
    const { page = 1, limit = 10, status, from, to, order = 'desc' } = dto;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;

    if (from || to) {
      where.created_at = {};
      if (from) where.created_at.gte = new Date(from);
      if (to) where.created_at.lte = new Date(to);
    }

    const [transactions, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: order as 'asc' | 'desc' },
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
              state: true,
            },
          },
          escrow: true,
        },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    // Calculate total revenue
    const completedTransactions = await this.prisma.transaction.findMany({
      where: { ...where, status: 'completed' },
      select: { amount: true },
    });

    const totalRevenue = completedTransactions.reduce(
      (sum, t) => sum + Number(t.amount),
      0,
    );

    return {
      data: transactions,
      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
      summary: {
        total_revenue: totalRevenue,
      },
    };
  }
}