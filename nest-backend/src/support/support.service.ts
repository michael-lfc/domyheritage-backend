import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { PaginationDto } from '../common/dto/pagination.dto';

@Injectable()
export class SupportService {
  constructor(private prisma: PrismaService) {}

  async createTicket(userId: string, dto: CreateTicketDto) {
    const ticket = await this.prisma.supportTicket.create({
      data: {
        email: dto.email,
        issue_title: dto.issue_title,
        issue_description: dto.issue_description,
        user_id: userId,
      },
    });
    return { message: 'Support ticket created successfully', ticket };
  }

  async getMyTickets(userId: string, dto: PaginationDto) {
    const { page = 1, limit = 10 } = dto;
    const skip = (page - 1) * limit;

    const [tickets, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where: { user_id: userId },
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.supportTicket.count({ where: { user_id: userId } }),
    ]);

    return {
      data: tickets,
      meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
    };
  }

  async getAllTickets(dto: PaginationDto) {
    const { page = 1, limit = 10 } = dto;
    const skip = (page - 1) * limit;

    const [tickets, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          user: {
            select: { id: true, first_name: true, last_name: true, email: true },
          },
        },
      }),
      this.prisma.supportTicket.count(),
    ]);

    return {
      data: tickets,
      meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
    };
  }

  async getSupportMetrics() {
    const [total, open, in_progress, resolved, closed] = await Promise.all([
      this.prisma.supportTicket.count(),
      this.prisma.supportTicket.count({ where: { status: 'open' } }),
      this.prisma.supportTicket.count({ where: { status: 'in_progress' } }),
      this.prisma.supportTicket.count({ where: { status: 'resolved' } }),
      this.prisma.supportTicket.count({ where: { status: 'closed' } }),
    ]);
    return { total, open, in_progress, resolved, closed };
  }

  async updateTicketStatus(id: string, status: string) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) throw new NotFoundException('Ticket not found');

    await this.prisma.supportTicket.update({
      where: { id },
      data: { status: status as any },
    });
    return { message: `Ticket ${status} successfully` };
  }
}