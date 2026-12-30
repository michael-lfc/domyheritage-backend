import { BadRequestException, ForbiddenException, INestApplication, NotFoundException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { GovernanceModule } from '../src/governance/governance.module';
import { GovernanceService } from '../src/governance/governance.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { asUser, createTestApp } from './helpers/create-test-app';

/** Routes, validation and response shape of the governance voting portal. */
describe('Governance routes (e2e)', () => {
  let app: INestApplication;
  const governance = {
    getOverview: jest.fn(),
    listProposals: jest.fn(),
    createProposal: jest.fn(),
    getProposal: jest.fn(),
    castVote: jest.fn(),
    cancelProposal: jest.fn(),
    getRecords: jest.fn(),
    finalizeDueProposals: jest.fn(),
  };
  const proposalId = '3f2b8c1d-7a64-4e0b-9c35-5d1e8f2a4b60';
  const propertyId = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';

  beforeAll(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    app = await createTestApp(
      Test.createTestingModule({
        imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => ({ CRON_SECRET: 'cron-secret' })] }), GovernanceModule],
      })
        .overrideProvider(GovernanceService).useValue(governance)
        .overrideProvider(PrismaService).useValue({}),
    );
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());
  const api = () => request(app.getHttpServer());

  it('needs a login on every user route', async () => {
    await api().get('/api/v1/governance/overview').expect(401);
    await api().get('/api/v1/governance/proposals').expect(401);
    await api().post('/api/v1/governance/proposals').send({}).expect(401);
    await api().get(`/api/v1/governance/proposals/${proposalId}`).expect(401);
    await api().post(`/api/v1/governance/proposals/${proposalId}/vote`).send({ choice: 'approve' }).expect(401);
  });

  it('GET /governance/overview returns the portal header numbers', async () => {
    const overview = { live_proposals: 3, completed_proposals: 12, active_in: 2, participation_rate: 94, consensus_alignment: 88, holdings: [] };
    governance.getOverview.mockResolvedValue(overview);
    const res = await api().get('/api/v1/governance/overview').set(asUser('u-1')).expect(200);
    expect(res.body).toEqual({ success: true, data: overview });
    expect(governance.getOverview).toHaveBeenCalledWith('u-1', 'user');
  });

  it('shows the KYC message to unverified users in the standard error envelope', async () => {
    governance.getOverview.mockRejectedValue(new ForbiddenException('Only verified users can take part in governance. Complete your KYC verification first.'));
    const res = await api().get('/api/v1/governance/overview').set(asUser()).expect(403);
    expect(res.body).toMatchObject({ success: false, statusCode: 403, message: expect.stringContaining('verified users') });
  });

  describe('GET /governance/proposals', () => {
    it('passes the Live / Completed tab, search and paging through', async () => {
      governance.listProposals.mockResolvedValue({ data: [], meta: { total: 0, page: 2, limit: 5, total_pages: 0 }, counts: { live: 3, completed: 12 } });
      const res = await api().get(`/api/v1/governance/proposals?status=live&page=2&limit=5&search=renovation&property_id=${propertyId}`).set(asUser('u-1')).expect(200);
      expect(res.body.data.counts).toEqual({ live: 3, completed: 12 });
      expect(governance.listProposals).toHaveBeenCalledWith('u-1', 'user', expect.objectContaining({ status: 'live', page: 2, limit: 5, search: 'renovation', property_id: propertyId }));
    });

    it.each([['status=archived'], ['limit=500'], ['page=0'], ['property_id=abc']])('rejects %s', async (qs) => {
      await api().get(`/api/v1/governance/proposals?${qs}`).set(asUser()).expect(400);
      expect(governance.listProposals).not.toHaveBeenCalled();
    });
  });

  describe('POST /governance/proposals (send a proposal for a property)', () => {
    const body = {
      property_id: propertyId,
      title: 'Approve Luxury Penthouse Renovation Budget',
      description: 'Proposed allocation of $1.2M from the reserve fund for the penthouse floor.',
      category: 'renovation',
      ends_at: '2027-02-01T18:00:00.000Z',
      quorum_percent: 60,
      approval_threshold_percent: 75,
      documents: [{ url: 'https://res.cloudinary.com/demo/raw/upload/budget.pdf', name: 'budget.pdf' }],
    };

    it('creates the proposal and returns it with 201 (the proposal itself, not wrapped twice)', async () => {
      governance.createProposal.mockResolvedValue({ message: 'Proposal created.', proposal: { id: proposalId, status: 'active', reference: 'PROP-2027-A7K9' } });
      const res = await api().post('/api/v1/governance/proposals').set(asUser('owner-1', 'landlord')).send(body).expect(201);
      expect(res.body).toEqual({ success: true, data: { id: proposalId, status: 'active', reference: 'PROP-2027-A7K9' } });
      expect(governance.createProposal).toHaveBeenCalledWith('owner-1', 'landlord', expect.objectContaining({ property_id: propertyId, quorum_percent: 60 }));
    });

    it.each([
      [{ ...body, property_id: undefined }, 'a proposal must be attached to a property'],
      [{ ...body, property_id: 'not-a-uuid' }, 'property id is not a uuid'],
      [{ ...body, title: 'abc' }, 'title too short'],
      [{ ...body, description: 'too short' }, 'description too short'],
      [{ ...body, ends_at: 'soon' }, 'deadline is not a date'],
      [{ ...body, ends_at: undefined }, 'a deadline is required'],
      [{ ...body, category: 'party' }, 'unknown category'],
      [{ ...body, quorum_percent: 0 }, 'quorum below 1'],
      [{ ...body, approval_threshold_percent: 101 }, 'threshold above 100'],
      [{ ...body, documents: [{ url: 'http://insecure.example.com/a.pdf', name: 'a' }] }, 'non-https document'],
      [{ ...body, status: 'approved' }, 'the client cannot set the status'],
      [{ ...body, total_voting_power: 99999 }, 'the client cannot set the voting power'],
    ])('rejects %# (%s)', async (payload) => {
      await api().post('/api/v1/governance/proposals').set(asUser('owner-1')).send(payload).expect(400);
      expect(governance.createProposal).not.toHaveBeenCalled();
    });

    it('surfaces business-rule errors', async () => {
      governance.createProposal.mockRejectedValue(new BadRequestException('Governance is only available for fractional properties'));
      const res = await api().post('/api/v1/governance/proposals').set(asUser('owner-1')).send(body).expect(400);
      expect(res.body.message).toBe('Governance is only available for fractional properties');
      governance.createProposal.mockRejectedValue(new ForbiddenException('Only the property owner or an admin can create a proposal for this property'));
      await api().post('/api/v1/governance/proposals').set(asUser('stranger')).send(body).expect(403);
    });
  });

  describe('proposal routes', () => {
    it('GET /governance/proposals/:id returns the proposal with live results', async () => {
      const view = { id: proposalId, status: 'active', status_label: 'Voting open', my: { voting_power: 250, can_vote: true } };
      governance.getProposal.mockResolvedValue(view);
      const res = await api().get(`/api/v1/governance/proposals/${proposalId}`).set(asUser('u-1')).expect(200);
      expect(res.body.data).toEqual(view);
      expect(governance.getProposal).toHaveBeenCalledWith('u-1', 'user', proposalId);
    });

    it('rejects an id that is not a uuid, and shows 404 in the standard envelope', async () => {
      await api().get('/api/v1/governance/proposals/not-a-uuid').set(asUser()).expect(400);
      governance.getProposal.mockRejectedValue(new NotFoundException('Proposal not found'));
      const res = await api().get(`/api/v1/governance/proposals/${proposalId}`).set(asUser()).expect(404);
      expect(res.body).toMatchObject({ success: false, statusCode: 404, message: 'Proposal not found' });
    });

    it('/finalize-expired is not swallowed by the :id route', async () => {
      await api().post('/api/v1/governance/proposals/finalize-expired').expect(401); // reaches the cron guard, not a 400 uuid error
    });
  });

  describe('POST /governance/proposals/:id/vote', () => {
    const vote = () => api().post(`/api/v1/governance/proposals/${proposalId}/vote`);

    it.each(['approve', 'reject', 'abstain'])('accepts "%s"', async (choice) => {
      governance.castVote.mockResolvedValue({ message: 'Vote recorded successfully.', vote: { choice }, results: {}, quorum: {} });
      const res = await vote().set(asUser('u-1')).send({ choice }).expect(201);
      expect(res.body.data.message).toBe('Vote recorded successfully.');
      expect(governance.castVote).toHaveBeenCalledWith('u-1', 'user', proposalId, { choice });
    });

    it.each([
      [{}, 'missing choice'],
      [{ choice: 'yes' }, 'unknown choice'],
      [{ choice: 'approve', weight: 1000 }, 'the client cannot choose its own weight'],
    ])('rejects %j (%s)', async (payload) => {
      await vote().set(asUser()).send(payload).expect(400);
      expect(governance.castVote).not.toHaveBeenCalled();
    });

    it('explains why a vote is refused', async () => {
      governance.castVote.mockRejectedValue(new BadRequestException('Voting has closed for this proposal'));
      const res = await vote().set(asUser()).send({ choice: 'approve' }).expect(400);
      expect(res.body.message).toBe('Voting has closed for this proposal');
      governance.castVote.mockRejectedValue(new ForbiddenException('You hold no shares in this property, so you have no voting power on this proposal'));
      await vote().set(asUser()).send({ choice: 'approve' }).expect(403);
    });
  });

  describe('POST /governance/proposals/:id/cancel', () => {
    it('cancels with an optional reason, and works with no body', async () => {
      governance.cancelProposal.mockResolvedValue({ message: 'Proposal cancelled.', status: 'cancelled' });
      await api().post(`/api/v1/governance/proposals/${proposalId}/cancel`).set(asUser('owner-1')).send({ reason: 'Superseded' }).expect(200);
      expect(governance.cancelProposal).toHaveBeenCalledWith('owner-1', 'user', proposalId, { reason: 'Superseded' });
      await api().post(`/api/v1/governance/proposals/${proposalId}/cancel`).set(asUser('owner-1')).expect(200);
    });
  });

  describe('admin and scheduler routes', () => {
    it('GET .../records returns the audit record', async () => {
      governance.getRecords.mockResolvedValue({ proposal: {}, votes: [], log: [] });
      await api().get(`/api/v1/governance/proposals/${proposalId}/records`).set(asUser('admin-1', 'admin')).expect(200);
      expect(governance.getRecords).toHaveBeenCalledWith(proposalId);
    });

    it('POST .../finalize-expired needs the cron secret (header or bearer)', async () => {
      governance.finalizeDueProposals.mockResolvedValue({ finalized: 2 });
      await api().post('/api/v1/governance/proposals/finalize-expired').set('x-cron-secret', 'wrong').expect(401);
      const res = await api().post('/api/v1/governance/proposals/finalize-expired').set('x-cron-secret', 'cron-secret').expect(200);
      expect(res.body).toEqual({ success: true, data: { finalized: 2 } });
      await api().post('/api/v1/governance/proposals/finalize-expired').set('Authorization', 'Bearer cron-secret').expect(200);
    });
  });
});