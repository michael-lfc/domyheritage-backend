import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GeocodingService } from '../geocoding/geocoding.service';
import { InspectionMediaService, MediaRow } from './inspection-media.service';
import { loadInspectionWithAccess, NOT_FOUND_MESSAGE } from './inspection-loader';
import {
  Actor,
  allowedActions,
  canCancel,
  canSeeReport,
  hasAnyRelation,
  relationOf,
} from './inspection-access';
import {
  ACTIVE_STATUSES,
  ADMIN_CANCELLABLE_STATUSES,
  canTransition,
  INSPECTION_LIMITS,
  InspectionStatus,
  OWNER_CANCELLABLE_STATUSES,
} from './inspection.constants';
import { CreateInspectionDto } from './dto/create-inspection.dto';
import { AssignInspectorDto } from './dto/assign-inspector.dto';
import { CheckInDto } from './dto/check-in.dto';
import { SubmitInspectionDto } from './dto/submit-inspection.dto';
import { ReviewInspectionDto } from './dto/review-inspection.dto';
import { CancelInspectionDto } from './dto/cancel-inspection.dto';
import { ListInspectionsQueryDto } from './dto/list-inspections-query.dto';
import {
  InspectionListResponseDto,
  InspectionReportDto,
} from './dto/responses/inspection-responses.dto';

/** The transaction handle: only the tables this service writes to. */
type Tx = Pick<
  PrismaService,
  'inspection' | 'inspectionStatusHistory' | '$executeRaw'
>;

const PERSON_SELECT = { id: true, first_name: true, last_name: true } as const;

const PROPERTY_SELECT = {
  id: true,
  property_title: true,
  address: true,
  city: true,
  state: true,
  latitude: true,
  longitude: true,
  user_id: true,
  landlord_id: true,
} as const;

@Injectable()
export class InspectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: InspectionMediaService,
    private readonly config: ConfigService,
  ) {}

  // ─────────────────────────────────────────────────────────
  // REQUEST
  // ─────────────────────────────────────────────────────────

  async create(actor: Actor, dto: CreateInspectionDto): Promise<InspectionReportDto> {
    const property = await this.prisma.property.findUnique({
      where: { id: dto.property_id },
      select: { id: true, user_id: true, landlord_id: true },
    });

    if (!property) {
      throw new NotFoundException('Property not found');
    }

    const isAdmin = actor.role === 'admin';
    const isOwner =
      property.user_id === actor.id || property.landlord_id === actor.id;

    if (!isAdmin && !isOwner) {
      throw new ForbiddenException(
        'Only the property owner or an admin can request an inspection',
      );
    }

    const scheduledFor = this.parseSchedule(dto.scheduled_for);

    const created = await this.prisma.$transaction(async (tx: Tx) => {
      // One request at a time per property. Without this, two simultaneous
      // requests could both see "no open inspection" and both create one.
      // The lock is released automatically when the transaction ends.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${property.id}))`;

      const open = await tx.inspection.findFirst({
        where: { property_id: property.id, status: { in: ACTIVE_STATUSES } },
        select: { id: true, status: true },
      });

      if (open) {
        throw new ConflictException(
          `This property already has an open inspection (${open.status})`,
        );
      }

      const inspection = await tx.inspection.create({
        data: {
          property_id: property.id,
          requested_by: actor.id,
          scheduled_for: scheduledFor ?? null,
          request_notes: dto.notes ?? null,
        },
        select: { id: true },
      });

      await tx.inspectionStatusHistory.create({
        data: {
          inspection_id: inspection.id,
          from_status: null,
          to_status: 'requested',
          changed_by: actor.id,
          note: 'Inspection requested',
        },
      });

      return inspection;
    });

    return this.getReport(actor, created.id);
  }

  // ─────────────────────────────────────────────────────────
  // LIST
  // ─────────────────────────────────────────────────────────

  async list(
    actor: Actor,
    query: ListInspectionsQueryDto,
  ): Promise<InspectionListResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const isAdmin = actor.role === 'admin';

    const filters: Prisma.InspectionWhereInput[] = [];

    // Non-admins only ever see inspections they are connected to.
    if (!isAdmin) {
      filters.push({
        OR: [
          { inspector_id: actor.id },
          {
            property: {
              OR: [{ user_id: actor.id }, { landlord_id: actor.id }],
            },
          },
        ],
      });
    }

    if (query.status) filters.push({ status: query.status });
    if (query.property_id) filters.push({ property_id: query.property_id });
    if (query.inspector_id) filters.push({ inspector_id: query.inspector_id });
    if (query.scheduled_from) {
      filters.push({ scheduled_for: { gte: new Date(query.scheduled_from) } });
    }
    if (query.scheduled_to) {
      filters.push({ scheduled_for: { lte: new Date(query.scheduled_to) } });
    }

    const where: Prisma.InspectionWhereInput = filters.length
      ? { AND: filters }
      : {};

    const [rows, total] = await Promise.all([
      this.prisma.inspection.findMany({
        where,
        orderBy:
          query.sort_by === 'scheduled_for'
            ? { scheduled_for: query.order ?? 'desc' }
            : { created_at: query.order ?? 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          status: true,
          inspector_id: true,
          scheduled_for: true,
          condition_rating: true,
          revision_count: true,
          created_at: true,
          updated_at: true,
          property: { select: PROPERTY_SELECT },
          inspector: { select: PERSON_SELECT },
          _count: { select: { media: true } },
        },
      }),
      this.prisma.inspection.count({ where }),
    ]);

    const items = rows.map((row: any) => {
      const relation = relationOf(actor, row);
      const visible = canSeeReport(relation, row.status);

      return {
        id: row.id,
        status: row.status,
        property: this.toPropertyDto(row.property),
        inspector: row.inspector ?? null,
        scheduled_for: this.iso(row.scheduled_for),
        media_count: visible ? row._count.media : null,
        condition_rating: visible ? row.condition_rating : null,
        revision_count: row.revision_count,
        created_at: row.created_at.toISOString(),
        updated_at: row.updated_at.toISOString(),
      };
    });

    return {
      items,
      meta: { page, limit, total, total_pages: Math.ceil(total / limit) },
    };
  }

  // ─────────────────────────────────────────────────────────
  // READ ONE (the report)
  // ─────────────────────────────────────────────────────────

  async getReport(actor: Actor, id: string): Promise<InspectionReportDto> {
    const row: any = await this.prisma.inspection.findUnique({
      where: { id },
      include: {
        property: { select: PROPERTY_SELECT },
        inspector: { select: PERSON_SELECT },
        requester: { select: PERSON_SELECT },
        media: { orderBy: { captured_at: 'asc' } },
        history: { orderBy: { created_at: 'asc' } },
      },
    });

    if (!row) {
      throw new NotFoundException(NOT_FOUND_MESSAGE);
    }

    const relation = relationOf(actor, row);

    if (!hasAnyRelation(relation)) {
      throw new NotFoundException(NOT_FOUND_MESSAGE);
    }

    const visible = canSeeReport(relation, row.status);

    return {
      id: row.id,
      status: row.status,
      viewer_roles: [
        ...(relation.isAdmin ? (['admin'] as const) : []),
        ...(relation.isOwner ? (['owner'] as const) : []),
        ...(relation.isInspector ? (['inspector'] as const) : []),
      ],
      allowed_actions: allowedActions(relation, row.status),
      report_visible: visible,
      property: this.toPropertyDto(row.property),
      requested_by: row.requester ?? null,
      inspector: row.inspector ?? null,
      scheduled_for: this.iso(row.scheduled_for),
      request_notes: row.request_notes,

      checked_in_at: visible ? this.iso(row.checked_in_at) : null,
      check_in_latitude: visible ? row.check_in_latitude : null,
      check_in_longitude: visible ? row.check_in_longitude : null,
      check_in_distance_m: visible ? row.check_in_distance_m : null,
      check_in_location_ok: visible ? row.check_in_location_ok : null,

      summary: visible ? row.summary : null,
      condition_rating: visible ? row.condition_rating : null,
      started_at: visible ? this.iso(row.started_at) : null,
      submitted_at: visible ? this.iso(row.submitted_at) : null,

      reviewed_at: visible ? this.iso(row.reviewed_at) : null,
      review_note: visible ? row.review_note : null,
      revision_count: row.revision_count,

      media: visible
        ? (row.media as MediaRow[]).map((item) => this.media.toResponse(item))
        : [],
      history: row.history.map((entry: any) => ({
        id: entry.id,
        from_status: entry.from_status,
        to_status: entry.to_status,
        changed_by: entry.changed_by,
        note: entry.note,
        created_at: entry.created_at.toISOString(),
      })),

      created_at: row.created_at.toISOString(),
      updated_at: row.updated_at.toISOString(),
    };
  }

  // ─────────────────────────────────────────────────────────
  // ASSIGN (admin)
  // ─────────────────────────────────────────────────────────

  async assign(
    actor: Actor,
    id: string,
    dto: AssignInspectorDto,
  ): Promise<InspectionReportDto> {
    const { inspection, relation } = await loadInspectionWithAccess(
      this.prisma,
      id,
      actor,
    );

    if (!relation.isAdmin) {
      throw new ForbiddenException('Only an admin can assign an inspector');
    }

    // requested -> assigned, or assigned -> assigned (reassign).
    this.assertTransition(inspection.status, 'assigned');

    const inspector = await this.prisma.user.findUnique({
      where: { id: dto.inspector_id },
      select: { id: true, role: true, status: true, is_deleted: true },
    });

    if (!inspector || inspector.is_deleted) {
      throw new NotFoundException('Inspector not found');
    }

    if (inspector.role !== 'agent' && inspector.role !== 'admin') {
      throw new UnprocessableEntityException(
        'The selected user cannot be an inspector. They need the role "agent" or "admin".',
      );
    }

    if (inspector.status !== 'active') {
      throw new UnprocessableEntityException('The selected user is not active');
    }

    const scheduledFor = this.parseSchedule(dto.scheduled_for);
    const isReassign = inspection.status === 'assigned';

    await this.applyTransition(
      inspection,
      'assigned',
      actor.id,
      isReassign ? 'Inspector reassigned' : 'Inspector assigned',
      {
        inspector_id: inspector.id,
        ...(scheduledFor ? { scheduled_for: scheduledFor } : {}),
      },
    );

    return this.getReport(actor, id);
  }

  // ─────────────────────────────────────────────────────────
  // CHECK IN (assigned inspector)
  // ─────────────────────────────────────────────────────────

  async checkIn(
    actor: Actor,
    id: string,
    dto: CheckInDto,
  ): Promise<InspectionReportDto> {
    const { inspection, relation } = await loadInspectionWithAccess(
      this.prisma,
      id,
      actor,
    );

    if (!relation.isInspector) {
      throw new ForbiddenException(
        'Only the inspector assigned to this inspection can check in',
      );
    }

    this.assertTransition(inspection.status, 'in_progress');

    // The server measures the distance. The phone only says where it is.
    let distance: number | null = null;
    let locationOk: boolean | null = null;

    if (
      inspection.property.latitude !== null &&
      inspection.property.longitude !== null
    ) {
      const meters =
        GeocodingService.distanceKm(
          inspection.property.latitude,
          inspection.property.longitude,
          dto.latitude,
          dto.longitude,
        ) * 1000;

      distance = Math.round(meters * 10) / 10;
      locationOk = meters <= this.maxDistanceMeters();
    }

    const now = new Date();
    const firstVisit = inspection.status === 'assigned';

    const note =
      locationOk === true
        ? 'Checked in on site'
        : locationOk === false
          ? `Checked in ${Math.round(distance ?? 0)} m from the property`
          : 'Checked in (the property has no coordinates to compare with)';

    await this.applyTransition(inspection, 'in_progress', actor.id, note, {
      checked_in_at: now,
      check_in_latitude: dto.latitude,
      check_in_longitude: dto.longitude,
      check_in_distance_m: distance,
      check_in_location_ok: locationOk,
      ...(firstVisit ? { started_at: now } : {}),
    });

    return this.getReport(actor, id);
  }

  // ─────────────────────────────────────────────────────────
  // SUBMIT (assigned inspector)
  // ─────────────────────────────────────────────────────────

  async submit(
    actor: Actor,
    id: string,
    dto: SubmitInspectionDto,
  ): Promise<InspectionReportDto> {
    const { inspection, relation } = await loadInspectionWithAccess(
      this.prisma,
      id,
      actor,
    );

    if (!relation.isInspector) {
      throw new ForbiddenException(
        'Only the inspector assigned to this inspection can submit it',
      );
    }

    this.assertTransition(inspection.status, 'submitted');

    const mediaCount = await this.prisma.inspectionMedia.count({
      where: { inspection_id: id },
    });

    if (mediaCount < INSPECTION_LIMITS.min_media_to_submit) {
      throw new UnprocessableEntityException(
        `Upload at least ${INSPECTION_LIMITS.min_media_to_submit} photo or video before submitting`,
      );
    }

    await this.applyTransition(inspection, 'submitted', actor.id, 'Report submitted', {
      summary: dto.summary,
      condition_rating: dto.condition_rating,
      submitted_at: new Date(),
    });

    return this.getReport(actor, id);
  }

  // ─────────────────────────────────────────────────────────
  // REVIEW (admin)
  // ─────────────────────────────────────────────────────────

  async review(
    actor: Actor,
    id: string,
    dto: ReviewInspectionDto,
  ): Promise<InspectionReportDto> {
    const { inspection, relation } = await loadInspectionWithAccess(
      this.prisma,
      id,
      actor,
    );

    if (!relation.isAdmin) {
      throw new ForbiddenException('Only an admin can review an inspection');
    }

    const note = dto.note?.trim() || null;
    const approving = dto.decision === 'approve';
    const target: InspectionStatus = approving ? 'approved' : 'revision_requested';

    this.assertTransition(inspection.status, target);

    if (!approving && (!note || note.length < 5)) {
      throw new BadRequestException(
        'Add a note (at least 5 characters) explaining what must be changed',
      );
    }

    await this.applyTransition(
      inspection,
      target,
      actor.id,
      note ?? (approving ? 'Report approved' : null),
      {
        reviewed_by: actor.id,
        reviewed_at: new Date(),
        review_note: note,
        ...(approving ? {} : { revision_count: { increment: 1 } }),
      },
    );

    return this.getReport(actor, id);
  }

  // ─────────────────────────────────────────────────────────
  // CANCEL
  // ─────────────────────────────────────────────────────────

  async cancel(
    actor: Actor,
    id: string,
    dto: CancelInspectionDto,
  ): Promise<InspectionReportDto> {
    const { inspection, relation } = await loadInspectionWithAccess(
      this.prisma,
      id,
      actor,
    );

    // Nobody can cancel from here (submitted, approved or already cancelled).
    const anyoneCan = [
      ...ADMIN_CANCELLABLE_STATUSES,
      ...OWNER_CANCELLABLE_STATUSES,
    ].includes(inspection.status);

    if (!anyoneCan) {
      throw new ConflictException(
        `An inspection that is "${inspection.status}" cannot be cancelled`,
      );
    }

    // Someone could, but not this caller (for example an owner after work began).
    if (!canCancel(relation, inspection.status)) {
      throw new ForbiddenException(
        'You cannot cancel this inspection at its current stage',
      );
    }

    this.assertTransition(inspection.status, 'cancelled');

    await this.applyTransition(
      inspection,
      'cancelled',
      actor.id,
      `Cancelled: ${dto.reason.trim()}`,
    );

    return this.getReport(actor, id);
  }

  // ─────────────────────────────────────────────────────────
  // HELPERS
  // ─────────────────────────────────────────────────────────

  private assertTransition(from: InspectionStatus, to: InspectionStatus): void {
    if (!canTransition(from, to)) {
      throw new ConflictException(
        `An inspection cannot move from "${from}" to "${to}"`,
      );
    }
  }

  /**
   * Changes the status and writes the history row in ONE transaction.
   *
   * The update only succeeds if the inspection still has the status and the
   * inspector we read earlier. If two people act at the same moment, the second one
   * finds the status already changed and gets a 409 instead of silently
   * overwriting the first.
   */
  private async applyTransition(
    inspection: {
      id: string;
      status: InspectionStatus;
      inspector_id: string | null;
    },
    to: InspectionStatus,
    actorId: string,
    note: string | null,
    data: Prisma.InspectionUncheckedUpdateManyInput = {},
  ): Promise<void> {
    await this.prisma.$transaction(async (tx: Tx) => {
      const result = await tx.inspection.updateMany({
        // Both the status AND the inspector must still be what we read. A
        // simultaneous reassignment leaves the status unchanged, so the
        // inspector is checked as well.
        where: {
          id: inspection.id,
          status: inspection.status,
          inspector_id: inspection.inspector_id,
        },
        data: { ...data, status: to },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'This inspection was changed by someone else. Reload it and try again.',
        );
      }

      await tx.inspectionStatusHistory.create({
        data: {
          inspection_id: inspection.id,
          from_status: inspection.status,
          to_status: to,
          changed_by: actorId,
          note,
        },
      });
    });
  }

  private parseSchedule(value?: string): Date | undefined {
    if (!value) return undefined;

    const at = new Date(value);
    if (at.getTime() < Date.now() - 60 * 1000) {
      throw new BadRequestException('scheduled_for must not be in the past');
    }
    return at;
  }

  private maxDistanceMeters(): number {
    return Number(
      this.config.get('inspections.maxDistanceMeters') ??
        INSPECTION_LIMITS.default_max_distance_meters,
    );
  }

  private iso(value: Date | null | undefined): string | null {
    return value ? value.toISOString() : null;
  }

  private toPropertyDto(property: any) {
    return {
      id: property.id,
      title: property.property_title,
      address: property.address,
      city: property.city,
      state: property.state,
      latitude: property.latitude,
      longitude: property.longitude,
    };
  }
}