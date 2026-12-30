import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InspectionsService } from './inspections.service';

const ADMIN = { id: 'admin-1', role: 'admin' };
const OWNER = { id: 'owner-1', role: 'landlord' };
const INSPECTOR = { id: 'insp-1', role: 'agent' };
const OTHER_AGENT = { id: 'agent-9', role: 'agent' };
const STRANGER = { id: 'stranger-1', role: 'user' };

/** A complete inspection row, as the report query returns it. */
const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'ins-1',
  property_id: 'prop-1',
  requested_by: 'owner-1',
  inspector_id: null as string | null,
  status: 'requested',
  scheduled_for: null,
  request_notes: null,
  revision_count: 0,
  checked_in_at: null,
  check_in_latitude: null,
  check_in_longitude: null,
  check_in_distance_m: null,
  check_in_location_ok: null,
  summary: null,
  condition_rating: null,
  started_at: null,
  submitted_at: null,
  reviewed_by: null,
  reviewed_at: null,
  review_note: null,
  created_at: new Date('2026-10-30T12:00:00Z'),
  updated_at: new Date('2026-10-30T12:00:00Z'),
  property: {
    id: 'prop-1',
    property_title: 'Cozy Bungalow',
    address: '12 Lekki Close',
    city: 'Lagos',
    state: 'Lagos',
    latitude: 6.4474,
    longitude: 3.4736,
    user_id: 'owner-1',
    landlord_id: null,
  },
  inspector: null,
  requester: { id: 'owner-1', first_name: 'Ola', last_name: 'Owner' },
  media: [] as any[],
  history: [] as any[],
  ...overrides,
});

describe('InspectionsService', () => {
  let service: InspectionsService;
  let prisma: any;
  let media: { toResponse: jest.Mock };
  let current: ReturnType<typeof row>;

  beforeEach(() => {
    current = row();

    prisma = {
      inspection: {
        // The same full row answers both the access check and the report.
        findUnique: jest.fn(async () => current),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'ins-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      inspectionMedia: { count: jest.fn().mockResolvedValue(3) },
      inspectionStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      property: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'prop-1',
          user_id: 'owner-1',
          landlord_id: null,
        }),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'insp-1',
          role: 'agent',
          status: 'active',
          is_deleted: false,
        }),
      },
      $transaction: jest.fn(async (fn: any) => fn(prisma)),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };

    media = {
      toResponse: jest.fn((item: any) => ({ id: item.id, url: 'https://signed' })),
    };

    const config = {
      get: jest.fn((key: string) =>
        key === 'inspections.maxDistanceMeters' ? 200 : undefined,
      ),
    };

    service = new InspectionsService(prisma, media as any, config as any);
  });

  // ───────────────────────── CREATE ─────────────────────────
  describe('create', () => {
    it('lets the owner request an inspection and records the first history row', async () => {
      const report = await service.create(OWNER, { property_id: 'prop-1' });

      expect(prisma.inspection.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            property_id: 'prop-1',
            requested_by: 'owner-1',
          }),
        }),
      );
      expect(prisma.inspectionStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          from_status: null,
          to_status: 'requested',
          changed_by: 'owner-1',
        }),
      });
      expect(report.status).toBe('requested');
    });

    it('lets an admin request one for any property', async () => {
      await expect(
        service.create(ADMIN, { property_id: 'prop-1' }),
      ).resolves.toBeDefined();
    });

    it('lets the landlord of the property request one', async () => {
      prisma.property.findUnique.mockResolvedValue({
        id: 'prop-1',
        user_id: 'someone-else',
        landlord_id: 'owner-1',
      });
      current = row({
        property: { ...row().property, user_id: 'someone-else', landlord_id: 'owner-1' },
      });

      await expect(
        service.create(OWNER, { property_id: 'prop-1' }),
      ).resolves.toBeDefined();
    });

    it('refuses a user who does not own the property', async () => {
      await expect(
        service.create(STRANGER, { property_id: 'prop-1' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.inspection.create).not.toHaveBeenCalled();
    });

    it('answers 404 when the property does not exist', async () => {
      prisma.property.findUnique.mockResolvedValue(null);

      await expect(
        service.create(OWNER, { property_id: 'nope' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('takes a per-property lock before checking for an open inspection', async () => {
      const order: string[] = [];
      prisma.$executeRaw.mockImplementation(async () => {
        order.push('lock');
        return 1;
      });
      prisma.inspection.findFirst.mockImplementation(async () => {
        order.push('check');
        return null;
      });
      prisma.inspection.create.mockImplementation(async () => {
        order.push('create');
        return { id: 'ins-1' };
      });

      await service.create(OWNER, { property_id: 'prop-1' });

      expect(order).toEqual(['lock', 'check', 'create']);
    });

    it('does the open-inspection check inside the transaction', async () => {
      prisma.inspection.findFirst.mockResolvedValue({ id: 'old', status: 'requested' });

      await expect(
        service.create(OWNER, { property_id: 'prop-1' }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.inspectionStatusHistory.create).not.toHaveBeenCalled();
    });

    it('refuses a second open inspection for the same property', async () => {
      prisma.inspection.findFirst.mockResolvedValue({ id: 'old', status: 'assigned' });

      await expect(
        service.create(OWNER, { property_id: 'prop-1' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.inspection.create).not.toHaveBeenCalled();
    });

    it('rejects a scheduled time in the past', async () => {
      await expect(
        service.create(OWNER, {
          property_id: 'prop-1',
          scheduled_for: new Date(Date.now() - 3600_000).toISOString(),
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // ───────────────────────── ASSIGN ─────────────────────────
  describe('assign', () => {
    it('assigns an inspector and writes the history in one transaction', async () => {
      await service.assign(ADMIN, 'ins-1', { inspector_id: 'insp-1' });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.inspection.updateMany).toHaveBeenCalledWith({
        where: { id: 'ins-1', status: 'requested', inspector_id: null },
        data: { inspector_id: 'insp-1', status: 'assigned' },
      });
      expect(prisma.inspectionStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          from_status: 'requested',
          to_status: 'assigned',
          changed_by: 'admin-1',
          note: 'Inspector assigned',
        }),
      });
    });

    it('allows reassigning while still assigned', async () => {
      current = row({ status: 'assigned', inspector_id: 'insp-1' });

      await service.assign(ADMIN, 'ins-1', { inspector_id: 'insp-1' });

      expect(prisma.inspectionStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ note: 'Inspector reassigned' }),
      });
    });

    it('refuses reassigning once work has started', async () => {
      current = row({ status: 'in_progress', inspector_id: 'insp-1' });

      await expect(
        service.assign(ADMIN, 'ins-1', { inspector_id: 'insp-1' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.inspection.updateMany).not.toHaveBeenCalled();
    });

    it('lets only an admin assign', async () => {
      await expect(
        service.assign(OWNER, 'ins-1', { inspector_id: 'insp-1' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('answers 404 to a stranger, as if the inspection did not exist', async () => {
      await expect(
        service.assign(STRANGER, 'ins-1', { inspector_id: 'insp-1' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects a user who is not an agent or admin', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'u', role: 'tenant', status: 'active', is_deleted: false,
      });

      await expect(
        service.assign(ADMIN, 'ins-1', { inspector_id: 'u' }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('rejects an inactive inspector', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'u', role: 'agent', status: 'suspended', is_deleted: false,
      });

      await expect(
        service.assign(ADMIN, 'ins-1', { inspector_id: 'u' }),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('answers 404 for an unknown or deleted inspector', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(
        service.assign(ADMIN, 'ins-1', { inspector_id: 'ghost' }),
      ).rejects.toBeInstanceOf(NotFoundException);

      prisma.user.findUnique.mockResolvedValue({
        id: 'u', role: 'agent', status: 'active', is_deleted: true,
      });
      await expect(
        service.assign(ADMIN, 'ins-1', { inspector_id: 'u' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  // ───────────────────────── CHECK IN ─────────────────────────
  describe('checkIn', () => {
    beforeEach(() => {
      current = row({ status: 'assigned', inspector_id: 'insp-1' });
    });

    it('starts the inspection and marks an on-site check-in as verified', async () => {
      await service.checkIn(INSPECTOR, 'ins-1', { latitude: 6.4475, longitude: 3.4737 });

      const data = prisma.inspection.updateMany.mock.calls[0][0].data;
      expect(data.status).toBe('in_progress');
      expect(data.check_in_location_ok).toBe(true);
      expect(data.check_in_distance_m).toBeLessThan(50);
      expect(data.started_at).toBeInstanceOf(Date);
    });

    it('flags (but allows) a check-in far from the property', async () => {
      await service.checkIn(INSPECTOR, 'ins-1', { latitude: 6.5244, longitude: 3.3792 });

      const data = prisma.inspection.updateMany.mock.calls[0][0].data;
      expect(data.status).toBe('in_progress');
      expect(data.check_in_location_ok).toBe(false);
      expect(data.check_in_distance_m).toBeGreaterThan(1000);
      expect(prisma.inspectionStatusHistory.create.mock.calls[0][0].data.note).toMatch(
        /m from the property/,
      );
    });

    it('records "could not check" when the property has no coordinates', async () => {
      current = row({
        status: 'assigned',
        inspector_id: 'insp-1',
        property: { ...row().property, latitude: null, longitude: null },
      });

      await service.checkIn(INSPECTOR, 'ins-1', { latitude: 6.4, longitude: 3.4 });

      const data = prisma.inspection.updateMany.mock.calls[0][0].data;
      expect(data.check_in_location_ok).toBeNull();
      expect(data.check_in_distance_m).toBeNull();
    });

    it('resumes after a revision request without resetting started_at', async () => {
      current = row({ status: 'revision_requested', inspector_id: 'insp-1' });

      await service.checkIn(INSPECTOR, 'ins-1', { latitude: 6.4475, longitude: 3.4737 });

      const data = prisma.inspection.updateMany.mock.calls[0][0].data;
      expect(data.status).toBe('in_progress');
      expect(data).not.toHaveProperty('started_at');
    });

    it('refuses an admin who is not the assigned inspector', async () => {
      await expect(
        service.checkIn(ADMIN, 'ins-1', { latitude: 6.4, longitude: 3.4 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('answers 404 to an agent who is not assigned', async () => {
      await expect(
        service.checkIn(OTHER_AGENT, 'ins-1', { latitude: 6.4, longitude: 3.4 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses to check in before an inspector is assigned', async () => {
      current = row({ status: 'requested', inspector_id: 'insp-1' });

      await expect(
        service.checkIn(INSPECTOR, 'ins-1', { latitude: 6.4, longitude: 3.4 }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  // ───────────────────────── SUBMIT ─────────────────────────
  describe('submit', () => {
    const dto = { summary: 'Good condition overall, minor damp noted.', condition_rating: 4 };

    beforeEach(() => {
      current = row({ status: 'in_progress', inspector_id: 'insp-1' });
    });

    it('saves the report and moves to submitted', async () => {
      await service.submit(INSPECTOR, 'ins-1', dto);

      const data = prisma.inspection.updateMany.mock.calls[0][0].data;
      expect(data).toEqual(
        expect.objectContaining({
          status: 'submitted',
          summary: dto.summary,
          condition_rating: 4,
        }),
      );
      expect(data.submitted_at).toBeInstanceOf(Date);
    });

    it('requires at least one media file', async () => {
      prisma.inspectionMedia.count.mockResolvedValue(0);

      await expect(service.submit(INSPECTOR, 'ins-1', dto)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(prisma.inspection.updateMany).not.toHaveBeenCalled();
    });

    it('lets only the assigned inspector submit', async () => {
      await expect(service.submit(ADMIN, 'ins-1', dto)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('refuses to submit twice', async () => {
      current = row({ status: 'submitted', inspector_id: 'insp-1' });

      await expect(service.submit(INSPECTOR, 'ins-1', dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  // ───────────────────────── REVIEW ─────────────────────────
  describe('review', () => {
    beforeEach(() => {
      current = row({ status: 'submitted', inspector_id: 'insp-1' });
    });

    it('approves a submitted report', async () => {
      await service.review(ADMIN, 'ins-1', { decision: 'approve' });

      const data = prisma.inspection.updateMany.mock.calls[0][0].data;
      expect(data.status).toBe('approved');
      expect(data.reviewed_by).toBe('admin-1');
      expect(data).not.toHaveProperty('revision_count');
    });

    it('sends it back for changes and counts the revision', async () => {
      await service.review(ADMIN, 'ins-1', {
        decision: 'request_revision',
        note: 'Please add roof photos.',
      });

      const data = prisma.inspection.updateMany.mock.calls[0][0].data;
      expect(data.status).toBe('revision_requested');
      expect(data.revision_count).toEqual({ increment: 1 });
      expect(data.review_note).toBe('Please add roof photos.');
    });

    it('requires a note when asking for changes', async () => {
      await expect(
        service.review(ADMIN, 'ins-1', { decision: 'request_revision' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.review(ADMIN, 'ins-1', { decision: 'request_revision', note: 'no' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lets only an admin review', async () => {
      await expect(
        service.review(OWNER, 'ins-1', { decision: 'approve' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('refuses to review something that is not submitted', async () => {
      current = row({ status: 'in_progress', inspector_id: 'insp-1' });

      await expect(
        service.review(ADMIN, 'ins-1', { decision: 'approve' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  // ───────────────────────── CANCEL ─────────────────────────
  describe('cancel', () => {
    const dto = { reason: 'Property was sold.' };

    it('lets the owner cancel before work starts', async () => {
      await service.cancel(OWNER, 'ins-1', dto);

      expect(prisma.inspection.updateMany.mock.calls[0][0].data.status).toBe('cancelled');
      expect(prisma.inspectionStatusHistory.create.mock.calls[0][0].data.note).toBe(
        'Cancelled: Property was sold.',
      );
    });

    it('refuses the owner once work has started', async () => {
      current = row({ status: 'in_progress', inspector_id: 'insp-1' });

      await expect(service.cancel(OWNER, 'ins-1', dto)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('lets an admin cancel work in progress', async () => {
      current = row({ status: 'in_progress', inspector_id: 'insp-1' });

      await expect(service.cancel(ADMIN, 'ins-1', dto)).resolves.toBeDefined();
    });

    it.each(['submitted', 'approved', 'cancelled'])(
      'refuses to cancel a %s inspection, even for an admin',
      async (status) => {
        current = row({ status, inspector_id: 'insp-1' });

        await expect(service.cancel(ADMIN, 'ins-1', dto)).rejects.toBeInstanceOf(
          ConflictException,
        );
      },
    );

    it('never lets the inspector cancel', async () => {
      current = row({ status: 'assigned', inspector_id: 'insp-1' });

      await expect(service.cancel(INSPECTOR, 'ins-1', dto)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  // ───────────────────── CONCURRENCY ─────────────────────
  describe('simultaneous changes', () => {
    it('guards a reassignment with the inspector it read, not just the status', async () => {
      current = row({ status: 'assigned', inspector_id: 'insp-1' });
      prisma.user.findUnique.mockResolvedValue({
        id: 'agent-9', role: 'agent', status: 'active', is_deleted: false,
      });

      await service.assign(ADMIN, 'ins-1', { inspector_id: 'agent-9' });

      expect(prisma.inspection.updateMany).toHaveBeenCalledWith({
        where: { id: 'ins-1', status: 'assigned', inspector_id: 'insp-1' },
        data: { inspector_id: 'agent-9', status: 'assigned' },
      });
    });

    it('answers 409 to the second of two simultaneous reassignments', async () => {
      current = row({ status: 'assigned', inspector_id: 'insp-1' });
      // Another admin already moved it to someone else: our guard matches nothing.
      prisma.inspection.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.assign(ADMIN, 'ins-1', { inspector_id: 'agent-9' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.inspectionStatusHistory.create).not.toHaveBeenCalled();
    });

    it('answers 409 when the status changed between reading and writing', async () => {
      prisma.inspection.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.assign(ADMIN, 'ins-1', { inspector_id: 'insp-1' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.inspectionStatusHistory.create).not.toHaveBeenCalled();
    });
  });

  // ───────────────────────── LIST ─────────────────────────
  describe('list', () => {
    const listRow = (overrides: Record<string, unknown> = {}) => ({
      id: 'ins-1',
      status: 'in_progress',
      inspector_id: 'insp-1',
      scheduled_for: null,
      condition_rating: 3,
      revision_count: 0,
      created_at: new Date('2026-10-30T12:00:00Z'),
      updated_at: new Date('2026-10-30T12:00:00Z'),
      property: row().property,
      inspector: null,
      _count: { media: 7 },
      ...overrides,
    });

    const query: any = { page: 2, limit: 10, sort_by: 'created_at', order: 'desc' };

    it('gives an admin everything, with paging details', async () => {
      prisma.inspection.findMany.mockResolvedValue([listRow()]);
      prisma.inspection.count.mockResolvedValue(25);

      const result = await service.list(ADMIN, query);

      expect(prisma.inspection.findMany.mock.calls[0][0].where).toEqual({});
      expect(prisma.inspection.findMany.mock.calls[0][0]).toEqual(
        expect.objectContaining({ skip: 10, take: 10 }),
      );
      expect(result.meta).toEqual({ page: 2, limit: 10, total: 25, total_pages: 3 });
      expect(result.items[0].media_count).toBe(7);
    });

    it('limits everyone else to their own properties and assignments', async () => {
      await service.list(OWNER, query);

      const where = prisma.inspection.findMany.mock.calls[0][0].where;
      expect(JSON.stringify(where)).toContain('owner-1');
      expect(where.AND[0].OR).toHaveLength(2);
    });

    it('applies the filters', async () => {
      await service.list(ADMIN, {
        ...query,
        status: 'submitted',
        property_id: 'prop-1',
        scheduled_from: '2026-11-01T00:00:00Z',
      });

      const and = prisma.inspection.findMany.mock.calls[0][0].where.AND;
      expect(and).toEqual(
        expect.arrayContaining([
          { status: 'submitted' },
          { property_id: 'prop-1' },
          { scheduled_for: { gte: new Date('2026-11-01T00:00:00Z') } },
        ]),
      );
    });

    it('hides media count and rating from an owner until the report is submitted', async () => {
      prisma.inspection.findMany.mockResolvedValue([listRow()]);

      const result = await service.list(OWNER, query);

      expect(result.items[0].media_count).toBeNull();
      expect(result.items[0].condition_rating).toBeNull();
    });

    it('shows them to the owner once submitted', async () => {
      prisma.inspection.findMany.mockResolvedValue([listRow({ status: 'submitted' })]);

      const result = await service.list(OWNER, query);

      expect(result.items[0].media_count).toBe(7);
      expect(result.items[0].condition_rating).toBe(3);
    });

    it('sorts by scheduled_for when asked', async () => {
      await service.list(ADMIN, { ...query, sort_by: 'scheduled_for', order: 'asc' });

      expect(prisma.inspection.findMany.mock.calls[0][0].orderBy).toEqual({
        scheduled_for: 'asc',
      });
    });
  });

  // ───────────────────────── REPORT ─────────────────────────
  describe('getReport', () => {
    const submitted = () =>
      row({
        status: 'submitted',
        inspector_id: 'insp-1',
        summary: 'Good condition.',
        condition_rating: 4,
        check_in_location_ok: true,
        media: [{ id: 'm-1' }],
      });

    it('answers 404 for a stranger', async () => {
      await expect(service.getReport(STRANGER, 'ins-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('answers 404 for an unknown id', async () => {
      prisma.inspection.findUnique.mockResolvedValue(null);

      await expect(service.getReport(ADMIN, 'nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('hides the report content from the owner before submission', async () => {
      current = row({
        status: 'in_progress',
        inspector_id: 'insp-1',
        summary: 'Draft',
        condition_rating: 2,
        media: [{ id: 'm-1' }],
      });

      const report = await service.getReport(OWNER, 'ins-1');

      expect(report.report_visible).toBe(false);
      expect(report.summary).toBeNull();
      expect(report.condition_rating).toBeNull();
      expect(report.media).toEqual([]);
      expect(media.toResponse).not.toHaveBeenCalled();
      expect(report.viewer_roles).toEqual(['owner']);
    });

    it('shows the owner everything after submission', async () => {
      current = submitted();

      const report = await service.getReport(OWNER, 'ins-1');

      expect(report.report_visible).toBe(true);
      expect(report.summary).toBe('Good condition.');
      expect(report.media).toEqual([{ id: 'm-1', url: 'https://signed' }]);
    });

    it('always shows the assigned inspector their own draft', async () => {
      current = row({
        status: 'in_progress',
        inspector_id: 'insp-1',
        summary: 'Draft',
        media: [{ id: 'm-1' }],
      });

      const report = await service.getReport(INSPECTOR, 'ins-1');

      expect(report.report_visible).toBe(true);
      expect(report.summary).toBe('Draft');
      expect(report.allowed_actions).toEqual(['upload_media', 'submit', 'delete_media']);
    });

    it('tells an admin they can review a submitted report', async () => {
      current = submitted();

      const report = await service.getReport(ADMIN, 'ins-1');

      expect(report.allowed_actions).toEqual(
        expect.arrayContaining(['approve', 'request_revision']),
      );
      expect(report.viewer_roles).toEqual(['admin']);
    });

    it('returns dates as ISO strings', async () => {
      const report = await service.getReport(ADMIN, 'ins-1');

      expect(report.created_at).toBe('2026-10-30T12:00:00.000Z');
      expect(report.scheduled_for).toBeNull();
    });
  });
});