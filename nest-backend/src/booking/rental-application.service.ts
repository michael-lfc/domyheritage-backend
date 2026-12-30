import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRentalApplicationDto } from './dto/create-rental-application.dto';
import { DecideRentalApplicationDto } from './dto/decide-rental-application.dto';

const ACTIVE_APPLICATION_STATUSES = ['pending', 'approved', 'payment_pending', 'paid'] as const;

@Injectable()
export class RentalApplicationService {
  constructor(private readonly prisma: PrismaService) {}

  async create(applicantId: string, dto: CreateRentalApplicationDto) {
    try {
      const application = await this.prisma.$transaction(async (tx) => {
        const property = await tx.property.findUnique({
          where: { id: dto.property_id },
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
          throw new BadRequestException('Only rental or lease properties accept rental applications');
        }
        if (property.status !== 'approved' || property.availability_status !== 'available') {
          throw new BadRequestException('This property is not currently available for rent');
        }

        // Acquire a row-level write lock and re-check availability. Payment
        // confirmation uses the same property row when it claims a tenancy.
        const propertyClaim = await tx.property.updateMany({
          where: { id: property.id, status: 'approved', availability_status: 'available' },
          data: { updated_at: new Date() },
        });
        if (propertyClaim.count !== 1) {
          throw new BadRequestException('This property is no longer available for rent');
        }

        const landlordId = property.landlord_id ?? property.user_id;
        if (landlordId === applicantId) {
          throw new BadRequestException('You cannot apply to rent your own property');
        }

        let agreedPrice = Number(property.price.toString());
        let currency = String(property.currency ?? 'NGN').toUpperCase();
        let negotiationId: string | null = null;

        if (dto.negotiation_id) {
          const negotiation = await tx.propertyNegotiation.findUnique({
            where: { id: dto.negotiation_id },
          });
          if (!negotiation) throw new NotFoundException('Property negotiation not found');
          if (
            negotiation.property_id !== property.id ||
            negotiation.tenant_id !== applicantId ||
            negotiation.landlord_id !== landlordId
          ) {
            throw new ForbiddenException('This negotiation does not belong to you and this property');
          }
          if (negotiation.status !== 'agreed' || !negotiation.agreed_amount) {
            throw new BadRequestException('The negotiation must have an accepted offer before applying');
          }
          if (negotiation.currency.toUpperCase() !== String(property.currency ?? 'NGN').toUpperCase()) {
            throw new BadRequestException('The accepted offer currency no longer matches the property currency');
          }
          agreedPrice = Number(negotiation.agreed_amount.toString());
          currency = negotiation.currency.toUpperCase();
          negotiationId = negotiation.id;
        }

        if (!Number.isFinite(agreedPrice) || agreedPrice <= 0) {
          throw new BadRequestException('The rental price is invalid');
        }

        const existing = await tx.rentalApplication.findFirst({
          where: {
            applicant_id: applicantId,
            property_id: property.id,
            status: { in: [...ACTIVE_APPLICATION_STATUSES] },
          },
        });
        if (existing) {
          throw new BadRequestException('You already have an active application for this property');
        }

        return tx.rentalApplication.create({
          data: {
            applicant_id: applicantId,
            landlord_id: landlordId,
            property_id: property.id,
            negotiation_id: negotiationId,
            // Immutable final price snapshot: advertised price for a direct
            // application, or the amount accepted by both parties.
            listed_price: agreedPrice.toFixed(2),
            currency,
          },
          include: {
            property: {
              select: { id: true, property_title: true, address: true, city: true, state: true },
            },
            negotiation: { select: { id: true, status: true, agreed_amount: true, currency: true } },
          },
        });
      });

      return {
        message: application.negotiation_id
          ? 'Rental application submitted at the negotiated price. Payment is unavailable until landlord approval.'
          : 'Rental application submitted at the advertised price. Payment is unavailable until landlord approval.',
        application,
      };
    } catch (error) {
      // PostgreSQL partial unique index is the concurrency-safe final guard.
      if ((error as { code?: string })?.code === 'P2002') {
        throw new BadRequestException(
          'You already have an active application for this property or this accepted negotiation has already been used',
        );
      }
      throw error;
    }
  }

  async decide(
    applicationId: string,
    landlordId: string,
    userRole: string,
    dto: DecideRentalApplicationDto,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const application = await tx.rentalApplication.findUnique({
        where: { id: applicationId },
        include: {
          property: { select: { status: true, availability_status: true } },
          negotiation: true,
        },
      });
      if (!application) throw new NotFoundException('Rental application not found');
      if (application.landlord_id !== landlordId && userRole !== 'admin') {
        throw new ForbiddenException('Only the property landlord or an admin can review this application');
      }
      if (application.status !== 'pending') {
        throw new BadRequestException('Only pending applications can be approved or rejected');
      }

      if (dto.decision === 'approved') {
        // Serialize approval against the payment path's conditional property
        // claim. If payment has already secured it, approval cannot proceed.
        const propertyLock = await tx.property.updateMany({
          where: {
            id: application.property_id,
            status: 'approved',
            availability_status: 'available',
          },
          data: { updated_at: new Date() },
        });
        if (propertyLock.count !== 1) {
          throw new BadRequestException('The property is no longer available for rent');
        }

        if (application.negotiation_id) {
          const negotiation = application.negotiation;
          if (
            !negotiation ||
            negotiation.status !== 'agreed' ||
            !negotiation.agreed_amount ||
            Math.round(Number(negotiation.agreed_amount.toString()) * 100) !==
              Math.round(Number(application.listed_price.toString()) * 100) ||
            negotiation.currency.toUpperCase() !== application.currency.toUpperCase()
          ) {
            throw new BadRequestException('The accepted negotiation no longer matches this application price');
          }
        }
      }

      const changed = await tx.rentalApplication.updateMany({
        where: { id: applicationId, status: 'pending' },
        data: {
          status: dto.decision,
          reviewed_at: new Date(),
          rejection_reason: dto.decision === 'rejected' ? (dto.rejection_reason ?? null) : null,
        },
      });
      if (changed.count !== 1) {
        throw new BadRequestException('This rental application has already been reviewed');
      }

      if (dto.decision === 'rejected' && application.negotiation_id) {
        // Reopen the negotiation in the same DB transaction as rejection so
        // the application and negotiation cannot be left in contradictory states.
        await tx.propertyNegotiation.updateMany({
          where: { id: application.negotiation_id, status: 'agreed' },
          data: { status: 'open', agreed_amount: null, agreed_at: null },
        });
      }

      return tx.rentalApplication.findUnique({
        where: { id: applicationId },
        include: {
          property: { select: { id: true, property_title: true, price: true, currency: true } },
          applicant: { select: { id: true, first_name: true, last_name: true, email: true } },
          negotiation: { select: { id: true, status: true, agreed_amount: true, currency: true } },
        },
      });
    });

    return {
      message: dto.decision === 'approved'
        ? 'Rental application approved. The applicant can now proceed to payment.'
        : 'Rental application rejected.',
      application: updated,
    };
  }

  async getMine(userId: string) {
    return this.prisma.rentalApplication.findMany({
      where: { applicant_id: userId },
      include: {
        property: { select: { id: true, property_title: true, address: true, city: true, price: true, currency: true } },
        negotiation: { select: { id: true, status: true, agreed_amount: true, currency: true } },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async getForLandlord(userId: string, userRole: string) {
    return this.prisma.rentalApplication.findMany({
      where: userRole === 'admin' ? {} : { landlord_id: userId },
      include: {
        property: { select: { id: true, property_title: true, address: true, city: true, price: true, currency: true } },
        applicant: { select: { id: true, first_name: true, last_name: true, email: true, phone: true } },
        negotiation: { select: { id: true, status: true, agreed_amount: true, currency: true } },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async getOne(applicationId: string, userId: string, userRole: string) {
    const application = await this.prisma.rentalApplication.findUnique({
      where: { id: applicationId },
      include: {
        property: { select: { id: true, property_title: true, address: true, price: true, currency: true } },
        applicant: { select: { id: true, first_name: true, last_name: true, email: true } },
        negotiation: { select: { id: true, status: true, agreed_amount: true, currency: true } },
      },
    });
    if (!application) throw new NotFoundException('Rental application not found');
    if (userRole !== 'admin' && application.applicant_id !== userId && application.landlord_id !== userId) {
      throw new ForbiddenException('You are not authorized to view this rental application');
    }
    return application;
  }
}