import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateViewingDto } from './dto/create-viewing.dto';

@Injectable()
export class ViewingService {
  constructor(private prisma: PrismaService) {}

  async scheduleViewing(userId: string, dto: CreateViewingDto) {
    const property = await this.prisma.property.findUnique({ where: { id: dto.property_id } });
    if (!property) throw new NotFoundException('Property not found');

    const viewing = await this.prisma.viewingSchedule.create({
      data: {
        user_id: userId,
        property_id: dto.property_id,
        scheduled_date: new Date(dto.scheduled_date),
        notes: dto.notes,
      },
      include: {
        property: { select: { id: true, property_title: true, address: true, city: true } },
      },
    });

    return { message: 'Viewing scheduled successfully', viewing };
  }

  async getMyViewings(userId: string) {
    return this.prisma.viewingSchedule.findMany({
      where: { user_id: userId },
      include: {
        property: { select: { id: true, property_title: true, address: true, city: true, images: { where: { is_primary: true }, take: 1 } } },
      },
      orderBy: { scheduled_date: 'asc' },
    });
  }

  async updateViewingStatus(id: string, status: string) {
    const viewing = await this.prisma.viewingSchedule.findUnique({ where: { id } });
    if (!viewing) throw new NotFoundException('Viewing not found');

    await this.prisma.viewingSchedule.update({
      where: { id },
      data: { status: status as any },
    });

    return { message: `Viewing ${status} successfully` };
  }
}