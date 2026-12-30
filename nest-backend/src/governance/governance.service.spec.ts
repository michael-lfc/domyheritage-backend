import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GovernanceService } from './governance.service';

const D = (n: number) => new Prisma.Decimal(n);
const NOW = new Date('2027-01-10T12:00:00.000Z');
const hoursFrom = (h: number) => new Date(NOW.getTime() + h * 3_600_000);

describe('GovernanceService', () => {
  let prisma: any;
  let service: GovernanceService;

  const proposalRow = (overrides: Record<string, unknown> = {}) => ({
    id: 'prop-1', reference: 'PROP-2027-A7K9', property_id: 'property-1', created_by: 'owner-1',
    title: 'Renovation budget', description: 'Allocate funds for renovation of the penthouse floor.',
    category: 'renovation', documents: null, status: 'active',
    starts_at: hoursFrom(-24), ends_at: hoursFrom(10),
    quorum_percent: D(60), approval_threshold_percent: D(75), total_voting_power: 1000,
    yes_power: null, no_power: null, abstain_power: null, participation_percent: null, approval_percent: null,
    outcome_reason: null, decided_at: null, cancelled_at: null, cancel_reason: null,
    created_at: hoursFrom(-48), updated_at: hoursFrom(-48),
    property: { id: 'property-1', property_title: 'The Regent Heights', city: 'Lekki', state: 'Lagos' },
    creator: { id: 'owner-1', first_name: 'Ada', last_name: 'Obi' },
    ...overrides,
  });
  // A holding bought BEFORE the proposal was created (hoursFrom(-48)).
  const holding = (shares: number, boughtHoursAgo = 100) => ({ property_id: 'property-1', shares, created_at: hoursFrom(-boughtHoursAgo) });

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
    prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ kyc_status: 'verified' }) },
      property: { findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
      investment: { findMany: jest.fn().mockResolvedValue([holding(250)]), aggregate: jest.fn().mockResolvedValue({ _sum: { shares: 1000 } }) },
      governanceProposal: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(0),
      },
      proposalVote: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      proposalVoteLog: { create: jest.fn().mockResolvedValue({}), findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn(),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb(prisma));
    service = new GovernanceService(prisma);
    jest.spyOn(service['logger'], 'log').mockImplementation(() => undefined);
  });
  afterEach(() => jest.useRealTimers());

  // ── who may take part ───────────────────────────────────────
  describe('verified users only', () => {
    it.each(['pending', 'submitted', 'rejected'])('refuses a user whose KYC is %s on every endpoint', async (kyc_status) => {
      prisma.user.findUnique.mockResolvedValue({ kyc_status });
      await expect(service.getOverview('u1', 'user')).rejects.toThrow(ForbiddenException);
      await expect(service.listProposals('u1', 'user', {})).rejects.toThrow('Only verified users');
      await expect(service.getProposal('u1', 'user', 'prop-1')).rejects.toThrow(ForbiddenException);
      await expect(service.castVote('u1', 'user', 'prop-1', { choice: 'approve' })).rejects.toThrow(ForbiddenException);
      await expect(service.createProposal('u1', 'user', {} as any)).rejects.toThrow(ForbiddenException);
    });

    it('lets admins administer without KYC', async () => {
      prisma.user.findUnique.mockResolvedValue({ kyc_status: 'pending' });
      await expect(service.listProposals('admin-1', 'admin', {})).resolves.toBeDefined();
    });
  });

  // ── creating a proposal (always for a property) ─────────────
  describe('createProposal', () => {
    const dto = (overrides: Record<string, unknown> = {}) => ({
      property_id: 'property-1', title: 'Renovation budget', description: 'Allocate funds for renovation of the penthouse floor.',
      ends_at: hoursFrom(48).toISOString(), ...overrides,
    });
    const property = (overrides: Record<string, unknown> = {}) => ({
      id: 'property-1', user_id: 'owner-1', landlord_id: null, status: 'approved', is_fractional: true, ...overrides,
    });

    beforeEach(() => {
      prisma.property.findUnique.mockResolvedValue(property());
      prisma.governanceProposal.create.mockImplementation(async ({ data }: any) => proposalRow({ ...data, id: 'new-1' }));
    });

    it('records the proposal against its property with a snapshot of the total voting power', async () => {
      const { proposal } = await service.createProposal('owner-1', 'landlord', dto() as any);

      const data = prisma.governanceProposal.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        property_id: 'property-1', created_by: 'owner-1', status: 'active',
        total_voting_power: 1000, quorum_percent: 50, approval_threshold_percent: 50,
      });
      expect(data.reference).toMatch(/^PROP-2027-[0-9A-F]{4}$/);
      expect(proposal.status).toBe('active');
      expect(proposal.property.property_title).toBe('The Regent Heights');
    });

    it('accepts custom rules and documents', async () => {
      await service.createProposal('owner-1', 'landlord', dto({
        quorum_percent: 60, approval_threshold_percent: 75, category: 'liquidation',
        documents: [{ url: 'https://docs.example.com/a.pdf', name: 'a.pdf' }],
      }) as any);
      expect(prisma.governanceProposal.create.mock.calls[0][0].data).toMatchObject({
        quorum_percent: 60, approval_threshold_percent: 75, category: 'liquidation',
        documents: [{ url: 'https://docs.example.com/a.pdf', name: 'a.pdf' }],
      });
    });

    it('starts as "scheduled" when voting opens later', async () => {
      await service.createProposal('owner-1', 'landlord', dto({ starts_at: hoursFrom(5).toISOString() }) as any);
      expect(prisma.governanceProposal.create.mock.calls[0][0].data.status).toBe('scheduled');
    });

    it('lets an admin create one for any property', async () => {
      await expect(service.createProposal('admin-1', 'admin', dto() as any)).resolves.toBeDefined();
    });

    it('only the owner or an admin may create, not another user', async () => {
      await expect(service.createProposal('someone', 'user', dto() as any)).rejects.toThrow('Only the property owner or an admin');
    });

    it('needs an existing, approved, fractional property with shareholders', async () => {
      prisma.property.findUnique.mockResolvedValue(null);
      await expect(service.createProposal('owner-1', 'landlord', dto() as any)).rejects.toThrow(NotFoundException);

      prisma.property.findUnique.mockResolvedValue(property({ status: 'pending' }));
      await expect(service.createProposal('owner-1', 'landlord', dto() as any)).rejects.toThrow('approved properties');

      prisma.property.findUnique.mockResolvedValue(property({ is_fractional: false }));
      await expect(service.createProposal('owner-1', 'landlord', dto() as any)).rejects.toThrow('fractional properties');

      prisma.property.findUnique.mockResolvedValue(property());
      prisma.investment.aggregate.mockResolvedValue({ _sum: { shares: null } });
      await expect(service.createProposal('owner-1', 'landlord', dto() as any)).rejects.toThrow('no shareholders');
    });

    it.each([
      [{ ends_at: hoursFrom(0.5).toISOString() }, 'at least 1 hour'],
      [{ ends_at: hoursFrom(24 * 91).toISOString() }, 'more than 90 days'],
      [{ starts_at: hoursFrom(-5).toISOString(), ends_at: hoursFrom(48).toISOString() }, 'cannot be in the past'],
      [{ ends_at: 'not a date' }, 'Invalid date'],
    ])('rejects bad dates %j (%s)', async (overrides, message) => {
      await expect(service.createProposal('owner-1', 'landlord', dto(overrides) as any)).rejects.toThrow(message);
      expect(prisma.governanceProposal.create).not.toHaveBeenCalled();
    });

    it('retries when the random reference collides', async () => {
      const collision = new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });
      prisma.governanceProposal.create
        .mockRejectedValueOnce(collision)
        .mockImplementationOnce(async ({ data }: any) => proposalRow({ ...data }));
      await expect(service.createProposal('owner-1', 'landlord', dto() as any)).resolves.toBeDefined();
      expect(prisma.governanceProposal.create).toHaveBeenCalledTimes(2);
    });
  });

  // ── what the screen sees ────────────────────────────────────
  describe('getProposal', () => {
    beforeEach(() => {
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow());
      prisma.proposalVote.groupBy.mockResolvedValue([
        { proposal_id: 'prop-1', choice: 'approve', _sum: { weight: 400 }, _count: { _all: 3 } },
        { proposal_id: 'prop-1', choice: 'reject', _sum: { weight: 100 }, _count: { _all: 1 } },
        { proposal_id: 'prop-1', choice: 'abstain', _sum: { weight: 100 }, _count: { _all: 1 } },
      ]);
    });

    it('shows live results, quorum and my voting power', async () => {
      const view: any = await service.getProposal('u1', 'user', 'prop-1');

      expect(view.status).toBe('active');
      expect(view.status_label).toBe('Voting open');
      expect(view.results.approve).toEqual({ power: 400, percent: 66.67 });
      expect(view.results.total_voted_power).toBe(600);
      expect(view.results.voters_count).toBe(5);
      expect(view.quorum).toEqual({ required_percent: 60, reached_percent: 60, met: true });
      expect(view.approval_threshold_percent).toBe(75);
      expect(view.my).toMatchObject({ voting_power: 250, voting_power_percent: 25, vote: null, can_vote: true, can_change_vote: false });
      expect(view.time_remaining).toMatchObject({ hours: 10, minutes: 0, label: 'Ends in: 10h 0m' });
      expect(view.outcome).toBeNull();
    });

    it('lets me change my vote once I have voted', async () => {
      prisma.proposalVote.findMany.mockResolvedValue([{ proposal_id: 'prop-1', choice: 'approve', receipt_hash: '0xabc' }]);
      const view: any = await service.getProposal('u1', 'user', 'prop-1');
      expect(view.my).toMatchObject({ vote: 'approve', receipt_hash: '0xabc', can_vote: true, can_change_vote: true });
    });

    it('hides proposals of properties I hold no shares in (same answer as "not found")', async () => {
      prisma.investment.findMany.mockResolvedValue([]);
      await expect(service.getProposal('u1', 'user', 'prop-1')).rejects.toThrow(NotFoundException);
    });

    it('lets admins see any proposal', async () => {
      prisma.investment.findMany.mockResolvedValue([]);
      const view: any = await service.getProposal('admin-1', 'admin', 'prop-1');
      expect(view.my.can_vote).toBe(false);
      expect(view.my.blocked_reason).toContain('no shares');
    });

    it('says why voting is unavailable once closed or before it opens', async () => {
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow({ status: 'approved', decided_at: NOW, outcome_reason: 'Approved: …', participation_percent: D(60), approval_percent: D(80) }));
      let view: any = await service.getProposal('u1', 'user', 'prop-1');
      expect(view).toMatchObject({ status: 'approved', status_label: 'Approved', time_remaining: null });
      expect(view.my).toMatchObject({ can_vote: false, blocked_reason: 'Voting has closed' });
      expect(view.outcome).toMatchObject({ participation_percent: 60, approval_percent: 80, reason: 'Approved: …' });

      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow({ status: 'scheduled', starts_at: hoursFrom(2) }));
      view = await service.getProposal('u1', 'user', 'prop-1');
      expect(view).toMatchObject({ status: 'scheduled', status_label: 'Voting not started' });
      expect(view.my.blocked_reason).toBe('Voting has not started yet');
    });

    it('does not count shares bought after the proposal was created', async () => {
      prisma.investment.findMany.mockResolvedValue([holding(100, 100), holding(900, 1)]); // second is newer than the proposal
      const view: any = await service.getProposal('u1', 'user', 'prop-1');
      expect(view.my.voting_power).toBe(100);
    });
  });

  describe('listProposals', () => {
    it('shows only proposals of properties I hold shares in, with the Live/Completed counts', async () => {
      prisma.investment.findMany.mockResolvedValue([holding(10)]);
      prisma.governanceProposal.count.mockResolvedValueOnce(1).mockResolvedValueOnce(3).mockResolvedValueOnce(12);
      prisma.governanceProposal.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([proposalRow()]);

      const result = await service.listProposals('u1', 'user', { status: 'live', page: 1, limit: 10 });

      const where = prisma.governanceProposal.findMany.mock.calls[1][0].where;
      expect(where.AND[0]).toEqual({ property_id: { in: ['property-1'] } });
      expect(where.AND[1]).toEqual({ status: { in: ['scheduled', 'active'] } });
      expect(prisma.governanceProposal.findMany.mock.calls[1][0].orderBy).toEqual({ ends_at: 'asc' });
      expect(result.counts).toEqual({ live: 3, completed: 12 });
      expect(result.meta).toEqual({ total: 1, page: 1, limit: 10, total_pages: 1 });
    });

    it('maps the Completed tab and exact statuses', async () => {
      prisma.investment.findMany.mockResolvedValue([holding(10)]);
      await service.listProposals('u1', 'user', { status: 'completed' });
      expect(prisma.governanceProposal.findMany.mock.calls[1][0].where.AND[1]).toEqual({ status: { in: ['approved', 'rejected', 'cancelled'] } });
      await service.listProposals('u1', 'user', { status: 'rejected' });
      expect(prisma.governanceProposal.findMany.mock.calls[3][0].where.AND[1]).toEqual({ status: 'rejected' });
    });

    it('admins are not limited to their own properties', async () => {
      await service.listProposals('admin-1', 'admin', {});
      expect(prisma.governanceProposal.findMany.mock.calls[1][0].where.AND[0]).toEqual({});
    });

    it('decides overdue proposals before listing so nothing is stale', async () => {
      prisma.governanceProposal.findMany.mockResolvedValueOnce([{ id: 'prop-1' }]);
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow({ ends_at: hoursFrom(-1) }));
      await service.listProposals('admin-1', 'admin', {});
      expect(prisma.governanceProposal.update).toHaveBeenCalled();
    });
  });

  // ── voting (and changing a vote) ────────────────────────────
  describe('castVote', () => {
    beforeEach(() => {
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow());
      prisma.governanceProposal.findUniqueOrThrow.mockResolvedValue(proposalRow());
      prisma.proposalVote.create.mockImplementation(async ({ data }: any) => ({ id: 'vote-1', change_count: 0, updated_at: NOW, ...data }));
      prisma.proposalVote.update.mockImplementation(async ({ data }: any) => ({ id: 'vote-1', updated_at: NOW, change_count: 1, ...data, change_count_inc: data.change_count }));
    });

    it('records a first vote weighted by my shares and writes the audit log', async () => {
      const result: any = await service.castVote('u1', 'user', 'prop-1', { choice: 'approve' });

      expect(prisma.$queryRaw).toHaveBeenCalled(); // proposal row locked
      expect(prisma.proposalVote.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ proposal_id: 'prop-1', user_id: 'u1', choice: 'approve', weight: 250, receipt_hash: expect.stringMatching(/^0x/) }),
      });
      expect(prisma.proposalVoteLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ choice: 'approve', previous: null, weight: 250 }),
      });
      expect(result).toMatchObject({ message: 'Vote recorded successfully.', vote: { choice: 'approve', weight: 250, voting_power_percent: 25, changed: false, previous_choice: null } });
      expect(result.results).toBeDefined();
      expect(result.quorum).toBeDefined();
    });

    it('lets me CHANGE my vote before the deadline, keeping the history', async () => {
      prisma.proposalVote.findUnique.mockResolvedValue({ id: 'vote-1', choice: 'approve', weight: 250, change_count: 0 });

      const result: any = await service.castVote('u1', 'user', 'prop-1', { choice: 'reject' });

      expect(prisma.proposalVote.create).not.toHaveBeenCalled();
      expect(prisma.proposalVote.update).toHaveBeenCalledWith({
        where: { id: 'vote-1' },
        data: expect.objectContaining({ choice: 'reject', weight: 250, change_count: { increment: 1 } }),
      });
      expect(prisma.proposalVoteLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ choice: 'reject', previous: 'approve' }) });
      expect(result).toMatchObject({ message: 'Vote changed successfully.', vote: { changed: true, previous_choice: 'approve' } });
    });

    it('treats the same vote sent twice as a harmless no-op', async () => {
      prisma.proposalVote.findUnique.mockResolvedValue({ id: 'vote-1', choice: 'approve', weight: 250, change_count: 0, receipt_hash: '0xold', updated_at: NOW });
      const result: any = await service.castVote('u1', 'user', 'prop-1', { choice: 'approve' });
      expect(result.message).toBe('Your vote is unchanged.');
      expect(prisma.proposalVote.update).not.toHaveBeenCalled();
      expect(prisma.proposalVoteLog.create).not.toHaveBeenCalled();
    });

    it('refuses voters with no shares in the property', async () => {
      prisma.investment.findMany.mockResolvedValueOnce([holding(10)]); // can see it (visibility check)
      prisma.investment.findMany.mockResolvedValueOnce([]); // but zero power inside the transaction
      await expect(service.castVote('u1', 'user', 'prop-1', { choice: 'approve' })).rejects.toThrow('no voting power');
      expect(prisma.proposalVote.create).not.toHaveBeenCalled();
    });

    it('ignores shares bought after the proposal was created', async () => {
      prisma.investment.findMany.mockResolvedValue([holding(900, 1)]);
      await expect(service.castVote('u1', 'user', 'prop-1', { choice: 'approve' })).rejects.toThrow(ForbiddenException);
    });

    it.each([
      [{ status: 'scheduled', starts_at: hoursFrom(3) }, 'has not started'],
      [{ status: 'approved' }, 'closed'],
      [{ status: 'rejected' }, 'closed'],
      [{ status: 'cancelled' }, 'cancelled'],
    ])('refuses a vote on %j', async (overrides, message) => {
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow(overrides));
      await expect(service.castVote('u1', 'user', 'prop-1', { choice: 'approve' })).rejects.toThrow(message);
      expect(prisma.proposalVote.create).not.toHaveBeenCalled();
    });

    it('refuses a vote after the deadline even if the result is not recorded yet', async () => {
      prisma.governanceProposal.findMany.mockResolvedValue([]); // sweep finds nothing, so the transaction check must catch it
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow({ ends_at: hoursFrom(-0.01) }));
      await expect(service.castVote('u1', 'user', 'prop-1', { choice: 'approve' })).rejects.toThrow('closed');
    });

    it('404s for proposals I cannot see', async () => {
      prisma.investment.findMany.mockResolvedValue([]);
      await expect(service.castVote('u1', 'user', 'prop-1', { choice: 'approve' })).rejects.toThrow(NotFoundException);
    });
  });

  // ── the system decides ──────────────────────────────────────
  describe('finalizeDueProposals', () => {
    const due = (overrides: Record<string, unknown> = {}) => {
      prisma.governanceProposal.findMany.mockResolvedValue([{ id: 'prop-1' }]);
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow({ ends_at: hoursFrom(-1), ...overrides }));
    };
    const votes = (approve: number, reject: number, abstain: number) =>
      prisma.proposalVote.groupBy.mockResolvedValue([
        { choice: 'approve', _sum: { weight: approve } },
        { choice: 'reject', _sum: { weight: reject } },
        { choice: 'abstain', _sum: { weight: abstain } },
      ]);

    it('APPROVES when quorum and the approval threshold are met, and records why', async () => {
      due();
      votes(450, 100, 50); // 60% voted (quorum 60), 81.8% approve (threshold 75)
      await expect(service.finalizeDueProposals()).resolves.toEqual({ finalized: 1 });
      expect(prisma.governanceProposal.update).toHaveBeenCalledWith({
        where: { id: 'prop-1' },
        data: expect.objectContaining({
          status: 'approved', yes_power: 450, no_power: 100, abstain_power: 50, decided_at: NOW,
          participation_percent: 60, approval_percent: 81.82, outcome_reason: expect.stringContaining('Approved'),
        }),
      });
    });

    it('REJECTS when quorum is not met', async () => {
      due();
      votes(500, 0, 0); // only 50% voted
      await service.finalizeDueProposals();
      expect(prisma.governanceProposal.update.mock.calls[0][0].data).toMatchObject({ status: 'rejected', outcome_reason: expect.stringContaining('quorum not met') });
    });

    it('REJECTS when approval is below the threshold', async () => {
      due();
      votes(400, 250, 0); // 65% voted but only 61.5% approve
      await service.finalizeDueProposals();
      expect(prisma.governanceProposal.update.mock.calls[0][0].data.status).toBe('rejected');
    });

    it('decides scheduled proposals that were never opened, too', async () => {
      due({ status: 'scheduled' });
      votes(0, 0, 0);
      await service.finalizeDueProposals();
      expect(prisma.governanceProposal.update.mock.calls[0][0].data.status).toBe('rejected');
    });

    it('does nothing for proposals that are not yet due or already decided', async () => {
      due({ ends_at: hoursFrom(5) });
      await expect(service.finalizeDueProposals()).resolves.toEqual({ finalized: 0 });
      due({ status: 'approved' });
      await expect(service.finalizeDueProposals()).resolves.toEqual({ finalized: 0 });
      expect(prisma.governanceProposal.update).not.toHaveBeenCalled();
    });

    it('locks the proposal while deciding, so a vote at the deadline cannot be lost', async () => {
      due();
      votes(0, 0, 0);
      await service.finalizeDueProposals();
      expect(prisma.$queryRaw).toHaveBeenCalled();
    });
  });

  // ── cancel ──────────────────────────────────────────────────
  describe('cancelProposal', () => {
    beforeEach(() => prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow()));

    it('lets the creator cancel an open proposal and keeps the reason', async () => {
      await expect(service.cancelProposal('owner-1', 'landlord', 'prop-1', { reason: 'Superseded' })).resolves.toEqual({ message: 'Proposal cancelled.', status: 'cancelled' });
      expect(prisma.governanceProposal.updateMany).toHaveBeenCalledWith({
        where: { id: 'prop-1', status: { in: ['scheduled', 'active'] }, ends_at: { gt: NOW } },
        data: expect.objectContaining({ status: 'cancelled', cancel_reason: 'Superseded' }),
      });
    });

    it('lets an admin cancel, but nobody else', async () => {
      await expect(service.cancelProposal('admin-1', 'admin', 'prop-1', {})).resolves.toBeDefined();
      await expect(service.cancelProposal('someone', 'user', 'prop-1', {})).rejects.toThrow(ForbiddenException);
    });

    it('cannot cancel a proposal that is already closed', async () => {
      prisma.governanceProposal.updateMany.mockResolvedValue({ count: 0 });
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow({ status: 'approved' }));
      await expect(service.cancelProposal('owner-1', 'landlord', 'prop-1', {})).rejects.toThrow('still open');
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow({ status: 'cancelled' }));
      await expect(service.cancelProposal('owner-1', 'landlord', 'prop-1', {})).rejects.toThrow('already cancelled');
    });
  });

  // ── portal header ───────────────────────────────────────────
  describe('getOverview', () => {
    it('reports live/completed counts, participation, consensus alignment and my power per property', async () => {
      prisma.investment.findMany.mockResolvedValue([holding(250)]);
      prisma.property.findMany.mockResolvedValue([{ id: 'property-1', property_title: 'The Regent Heights', total_shares: 1000 }]);
      const created = hoursFrom(-48);
      prisma.governanceProposal.findMany
        .mockResolvedValueOnce([]) // finalize sweep
        .mockResolvedValueOnce([{ id: 'live-1', property_id: 'property-1', created_at: created }]) // live
        .mockResolvedValueOnce([
          { id: 'done-1', property_id: 'property-1', created_at: created, status: 'approved' },
          { id: 'done-2', property_id: 'property-1', created_at: created, status: 'rejected' },
          { id: 'done-3', property_id: 'property-1', created_at: created, status: 'approved' },
        ]); // completed
      prisma.proposalVote.findMany.mockResolvedValue([
        { proposal_id: 'live-1', choice: 'approve' },
        { proposal_id: 'done-1', choice: 'approve' }, // matched
        { proposal_id: 'done-2', choice: 'approve' }, // did not match
        // did not vote on done-3
      ]);

      const overview = await service.getOverview('u1', 'user');

      expect(overview).toMatchObject({
        live_proposals: 1, completed_proposals: 3, active_in: 1,
        participation_rate: 75, // voted on 3 of 4
        consensus_alignment: 50, // 1 of 2 decided votes matched
      });
      expect(overview.holdings).toEqual([{ property_id: 'property-1', property_title: 'The Regent Heights', shares: 250, power_percent: 25 }]);
    });

    it('is all zeros for a verified user with no shares', async () => {
      prisma.investment.findMany.mockResolvedValue([]);
      const overview = await service.getOverview('u1', 'user');
      expect(overview).toMatchObject({ live_proposals: 0, completed_proposals: 0, active_in: 0, participation_rate: 0, consensus_alignment: 0, holdings: [] });
    });
  });

  // ── audit ───────────────────────────────────────────────────
  describe('getRecords', () => {
    it('returns who voted what and the full change history', async () => {
      prisma.governanceProposal.findUnique.mockResolvedValue(proposalRow());
      prisma.proposalVote.findMany.mockResolvedValue([
        { user_id: 'u1', choice: 'reject', weight: 250, receipt_hash: '0xb', change_count: 1, updated_at: NOW, user: { first_name: 'Ngozi', last_name: 'Eze' } },
      ]);
      prisma.proposalVoteLog.findMany.mockResolvedValue([
        { user_id: 'u1', choice: 'approve', previous: null, weight: 250, receipt_hash: '0xa', created_at: hoursFrom(-3) },
        { user_id: 'u1', choice: 'reject', previous: 'approve', weight: 250, receipt_hash: '0xb', created_at: hoursFrom(-1) },
      ]);

      const records = await service.getRecords('prop-1');

      expect(records.votes[0]).toMatchObject({ name: 'Ngozi Eze', choice: 'reject', change_count: 1 });
      expect(records.log.map((l) => [l.choice, l.previous])).toEqual([['approve', null], ['reject', 'approve']]);
      expect(records.proposal.reference).toBe('PROP-2027-A7K9');
    });

    it('404s for an unknown proposal', async () => {
      prisma.governanceProposal.findUnique.mockResolvedValue(null);
      await expect(service.getRecords('nope')).rejects.toThrow(NotFoundException);
    });
  });
});