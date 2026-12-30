import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateNegotiationOfferDto } from './dto/create-negotiation-offer.dto';
import { CreateNegotiationMessageDto } from './dto/create-negotiation-message.dto';
import { DecideNegotiationOfferDto } from './dto/decide-negotiation-offer.dto';

@Injectable()
export class NegotiationService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertParticipant(negotiationId: string, userId: string, userRole?: string) {
    const negotiation = await this.prisma.propertyNegotiation.findUnique({
      where: { id: negotiationId },
    });
    if (!negotiation) throw new NotFoundException('Property negotiation not found');
    if (userRole !== 'admin' && negotiation.tenant_id !== userId && negotiation.landlord_id !== userId) {
      throw new ForbiddenException('You are not a participant in this property negotiation');
    }
    return negotiation;
  }

  async startForProperty(userId: string, propertyId: string) {
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true,
        user_id: true,
        landlord_id: true,
        property_title: true,
        property_category: true,
        price: true,
        currency: true,
        status: true,
        availability_status: true,
      },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (!['rent', 'lease'].includes(property.property_category)) {
      throw new BadRequestException('Negotiation is available only for rent and lease properties');
    }
    if (property.status !== 'approved' || property.availability_status !== 'available') {
      throw new BadRequestException('This property is not currently available for negotiation');
    }

    const landlordId = property.landlord_id ?? property.user_id;
    if (landlordId === userId) {
      throw new BadRequestException('You cannot negotiate your own property');
    }

    const existing = await this.prisma.propertyNegotiation.findUnique({
      where: { property_id_tenant_id: { property_id: propertyId, tenant_id: userId } },
    });
    if (existing) {
      return {
        message: 'Existing property negotiation retrieved.',
        negotiation: existing,
      };
    }

    try {
      const negotiation = await this.prisma.$transaction(async (tx) => {
        const propertyLock = await tx.property.updateMany({
          where: { id: propertyId, status: 'approved', availability_status: 'available' },
          data: { updated_at: new Date() },
        });
        if (propertyLock.count !== 1) {
          throw new BadRequestException('This property is no longer available for negotiation');
        }
        return tx.propertyNegotiation.create({
          data: {
            property_id: propertyId,
            tenant_id: userId,
            landlord_id: landlordId,
            currency: property.currency.toUpperCase(),
          },
          include: {
            property: { select: { id: true, property_title: true, price: true, currency: true } },
          },
        });
      });
      return { message: 'Property negotiation started.', negotiation };
    } catch (error) {
      // The compound unique key prevents two simultaneous threads for the same pair.
      if ((error as { code?: string })?.code === 'P2002') {
        const negotiation = await this.prisma.propertyNegotiation.findUnique({
          where: { property_id_tenant_id: { property_id: propertyId, tenant_id: userId } },
        });
        if (negotiation) return { message: 'Existing property negotiation retrieved.', negotiation };
      }
      throw error;
    }
  }

  async listForProperty(userId: string, propertyId: string, userRole?: string) {
    return this.prisma.propertyNegotiation.findMany({
      where: {
        property_id: propertyId,
        ...(userRole === 'admin' ? {} : { OR: [{ tenant_id: userId }, { landlord_id: userId }] }),
      },
      include: {
        property: { select: { id: true, property_title: true, address: true, city: true, price: true, currency: true } },
        tenant: { select: { id: true, first_name: true, last_name: true, email: true } },
        landlord: { select: { id: true, first_name: true, last_name: true, email: true } },
        offers: { orderBy: { created_at: 'asc' } },
        messages: {
          orderBy: { created_at: 'asc' },
          include: { sender: { select: { id: true, first_name: true, last_name: true } } },
        },
      },
      orderBy: { updated_at: 'desc' },
    });
  }

  async listAll() {
    return this.prisma.propertyNegotiation.findMany({
      include: {
        property: { select: { id: true, property_title: true, address: true, city: true, price: true, currency: true } },
        tenant: { select: { id: true, first_name: true, last_name: true, email: true } },
        landlord: { select: { id: true, first_name: true, last_name: true, email: true } },
        offers: { orderBy: { created_at: 'asc' } },
        _count: { select: { messages: true } },
      },
      orderBy: { updated_at: 'desc' },
    });
  }

  async listMine(userId: string, userRole?: string) {
    if (userRole === 'admin') return this.listAll();
    return this.prisma.propertyNegotiation.findMany({
      where: { OR: [{ tenant_id: userId }, { landlord_id: userId }] },
      include: {
        property: { select: { id: true, property_title: true, address: true, city: true, price: true, currency: true } },
        tenant: { select: { id: true, first_name: true, last_name: true, email: true } },
        landlord: { select: { id: true, first_name: true, last_name: true, email: true } },
        offers: { orderBy: { created_at: 'asc' } },
        _count: { select: { messages: true } },
      },
      orderBy: { updated_at: 'desc' },
    });
  }

  async getOne(negotiationId: string, userId: string, userRole?: string) {
    await this.assertParticipant(negotiationId, userId, userRole);
    return this.prisma.propertyNegotiation.findUnique({
      where: { id: negotiationId },
      include: {
        property: { select: { id: true, property_title: true, address: true, city: true, price: true, currency: true } },
        tenant: { select: { id: true, first_name: true, last_name: true, email: true } },
        landlord: { select: { id: true, first_name: true, last_name: true, email: true } },
        offers: { orderBy: { created_at: 'asc' } },
        messages: {
          orderBy: { created_at: 'asc' },
          include: { sender: { select: { id: true, first_name: true, last_name: true } } },
        },
      },
    });
  }

  async sendMessage(negotiationId: string, userId: string, dto: CreateNegotiationMessageDto) {
    const negotiation = await this.assertParticipant(negotiationId, userId);
    if (negotiation.status === 'closed') {
      throw new BadRequestException('This negotiation is closed');
    }
    const body = dto.body.trim();
    if (!body) throw new BadRequestException('Message cannot be empty');

    await this.prisma.$transaction(async (tx) => {
      const touched = await tx.propertyNegotiation.updateMany({
        where: { id: negotiationId, status: { not: 'closed' } },
        data: { updated_at: new Date() },
      });
      if (touched.count !== 1) throw new BadRequestException('This negotiation is closed');
      await tx.negotiationMessage.create({
        data: { negotiation_id: negotiationId, sender_id: userId, body },
        include: { sender: { select: { id: true, first_name: true, last_name: true } } },
      });
    });
    return { message: 'Negotiation message sent.', negotiation: await this.getOne(negotiationId, userId) };
  }

  async makeOffer(negotiationId: string, userId: string, dto: CreateNegotiationOfferDto) {
    const negotiation = await this.assertParticipant(negotiationId, userId);
    if (negotiation.status !== 'open') {
      throw new BadRequestException('Offers can only be made while the negotiation is open');
    }

    const property = await this.prisma.property.findUnique({
      where: { id: negotiation.property_id },
      select: { currency: true, status: true, availability_status: true },
    });
    if (!property || property.status !== 'approved' || property.availability_status !== 'available') {
      throw new BadRequestException('This property is no longer available for negotiation');
    }

    const currency = (dto.currency ?? property.currency).toUpperCase();
    if (currency !== property.currency.toUpperCase()) {
      throw new BadRequestException(`Offer currency must match the property currency (${property.currency})`);
    }
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new BadRequestException('Offer amount must be greater than zero');
    }

    let offer: any;
    try {
      offer = await this.prisma.$transaction(async (tx) => {
        const propertyLock = await tx.property.updateMany({
          where: { id: negotiation.property_id, status: 'approved', availability_status: 'available' },
          data: { updated_at: new Date() },
        });
        if (propertyLock.count !== 1) {
          throw new BadRequestException('This property is no longer available for negotiation');
        }

        // Lock the negotiation row before checking the pending offer. This
        // serializes counteroffers with simultaneous accept/reject requests.
        const locked = await tx.propertyNegotiation.updateMany({
          where: { id: negotiationId, status: 'open' },
          data: { updated_at: new Date() },
        });
        if (locked.count !== 1) {
          throw new BadRequestException('This negotiation is no longer open');
        }

        const pendingOffer = await tx.offer.findFirst({
          where: { negotiation_id: negotiationId, status: 'pending' },
          orderBy: { created_at: 'desc' },
        });
        if (pendingOffer?.user_id === userId) {
          throw new BadRequestException('Wait for the other party to respond to your pending offer');
        }
        const previousOffer = pendingOffer ?? await tx.offer.findFirst({
          where: { negotiation_id: negotiationId },
          orderBy: { created_at: 'desc' },
        });

        if (pendingOffer) {
          const countered = await tx.offer.updateMany({
            where: { id: pendingOffer.id, status: 'pending' },
            data: { status: 'countered' },
          });
          if (countered.count !== 1) {
            throw new BadRequestException('The pending offer has already been answered. Refresh and try again.');
          }
        }

        return tx.offer.create({
          data: {
            user_id: userId,
            property_id: negotiation.property_id,
            negotiation_id: negotiationId,
            parent_offer_id: previousOffer?.id ?? null,
            amount: dto.amount.toFixed(2),
            currency,
            message: dto.message?.trim() || null,
            status: 'pending',
          },
        });
      });
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        throw new BadRequestException('Another offer was submitted at the same time. Refresh the negotiation and try again.');
      }
      throw error;
    }

    return { message: 'Offer submitted.', negotiation: await this.getOne(negotiationId, userId), offer };
  }

  async decideOffer(
    negotiationId: string,
    offerId: string,
    userId: string,
    dto: DecideNegotiationOfferDto,
  ) {
    const negotiation = await this.assertParticipant(negotiationId, userId);
    if (negotiation.status !== 'open') {
      throw new BadRequestException('This negotiation is no longer open');
    }

    const offer = await this.prisma.offer.findFirst({
      where: { id: offerId, negotiation_id: negotiationId },
    });
    if (!offer) throw new NotFoundException('Offer not found');
    if (offer.user_id === userId) {
      throw new ForbiddenException('You cannot accept or reject your own offer');
    }
    if (offer.status !== 'pending') {
      throw new BadRequestException('Only a pending offer can be accepted or rejected');
    }

    await this.prisma.$transaction(async (tx) => {
      // Lock the thread before changing the offer so concurrent offer creation
      // cannot add a new pending offer after this decision is accepted.
      const locked = await tx.propertyNegotiation.updateMany({
        where: { id: negotiationId, status: 'open' },
        data: { updated_at: new Date() },
      });
      if (locked.count !== 1) {
        throw new BadRequestException('This negotiation has already been concluded');
      }

      const claimed = await tx.offer.updateMany({
        where: { id: offerId, negotiation_id: negotiationId, status: 'pending' },
        data: { status: dto.decision },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException('This offer has already been answered');
      }

      if (dto.decision === 'accepted') {
        const agreed = await tx.propertyNegotiation.updateMany({
          where: { id: negotiationId, status: 'open' },
          data: {
            status: 'agreed',
            agreed_amount: offer.amount,
            currency: offer.currency,
            agreed_at: new Date(),
          },
        });
        if (agreed.count !== 1) {
          throw new BadRequestException('This negotiation has already been concluded');
        }
      }
    });

    return {
      message: dto.decision === 'accepted'
        ? 'Offer accepted. The agreed rental price is now recorded.'
        : 'Offer rejected. Either party may submit another offer.',
      negotiation: await this.getOne(negotiationId, userId),
    };
  }
}
