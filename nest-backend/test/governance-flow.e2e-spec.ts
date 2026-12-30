import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { GovernanceModule } from '../src/governance/governance.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { asUser, createTestApp } from './helpers/create-test-app';
import { createInMemoryPrisma } from './helpers/in-memory-prisma';

/**
 * A whole governance story with the REAL rules and a fake database:
 * a property with four shareholders, a proposal, votes, a changed vote,
 * the deadline passing, the system deciding, and the audit record.
 *
 *   Ada   (400 shares, 40%)   Ben (300, 30%)   Chi (200, 20%)   Dayo (100, 10%)
 *   Eve   = verified=false, holds shares       Fay = verified, holds nothing
 */
const PROPERTY_ID = '11111111-1111-4111-8111-111111111111';
const PLAIN_PROPERTY_ID = '22222222-2222-4222-8222-222222222222';

describe('Governance voting flow (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  const api = () => request(app.getHttpServer());

  const owner = asUser('owner-1', 'landlord');
  const admin = asUser('admin-1', 'admin');
  const ada = asUser('ada'), ben = asUser('ben'), chi = asUser('chi'), dayo = asUser('dayo');
  const eve = asUser('eve'), fay = asUser('fay');

  const hours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
  const proposalBody = (overrides: Record<string, unknown> = {}) => ({
    property_id: PROPERTY_ID,
    title: 'Approve Luxury Penthouse Renovation Budget',
    description: 'Proposed allocation of $1.2M from the reserve fund for the penthouse floor.',
    category: 'renovation',
    ends_at: hours(48),
    quorum_percent: 60,
    approval_threshold_percent: 60,
    ...overrides,
  });
  const create = async (overrides: Record<string, unknown> = {}) =>
    (await api().post('/api/v1/governance/proposals').set(owner).send(proposalBody(overrides)).expect(201)).body.data;
  /** Moves a proposal's deadline into the past, as if time had passed. */
  const expire = (id: string) => {
    const row = prisma.db.governanceProposal.find((p: any) => p.id === id);
    row.ends_at = new Date(Date.now() - 60_000);
    row.starts_at = new Date(Date.now() - 3_600_000 * 24);
  };
  const vote = (who: Record<string, string>, id: string, choice: string) =>
    api().post(`/api/v1/governance/proposals/${id}/vote`).set(who).send({ choice });
  const detail = async (who: Record<string, string>, id: string) =>
    (await api().get(`/api/v1/governance/proposals/${id}`).set(who).expect(200)).body.data;

  beforeAll(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    prisma = createInMemoryPrisma();
    const person = (id: string, first: string, kyc = 'verified') => ({ id, first_name: first, last_name: 'Tester', kyc_status: kyc });
    prisma.db.user.push(person('owner-1', 'Olu'), person('ada', 'Ada'), person('ben', 'Ben'), person('chi', 'Chi'), person('dayo', 'Dayo'), person('eve', 'Eve', 'pending'), person('fay', 'Fay'));
    prisma.db.property.push({
      id: PROPERTY_ID, user_id: 'owner-1', landlord_id: null, status: 'approved', is_fractional: true, total_shares: 1000,
      property_title: 'The Regent Heights', city: 'Lekki', state: 'Lagos',
    });
    const long_ago = new Date('2026-01-01T00:00:00Z');
    // Eve is not verified; she holds nothing here so the property totals exactly 1000 shares.
    for (const [user_id, shares] of [['ada', 400], ['ben', 300], ['chi', 200], ['dayo', 100]] as const) {
      prisma.db.investment.push({ id: `inv-${user_id}`, user_id, property_id: PROPERTY_ID, shares, status: 'active', created_at: long_ago });
    }

    @Global()
    @Module({ providers: [{ provide: PrismaService, useValue: prisma }], exports: [PrismaService] })
    class FakePrismaModule {}

    app = await createTestApp(
      Test.createTestingModule({
        imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => ({ CRON_SECRET: 'cron-secret' })] }), FakePrismaModule, GovernanceModule],
      }),
    );
  });
  afterAll(() => app.close());

  let p1: any;

  it('only the property owner (or an admin) can send a proposal, and only for a fractional property', async () => {
    await api().post('/api/v1/governance/proposals').set(ada).send(proposalBody()).expect(403);
    await api().post('/api/v1/governance/proposals').set(owner).send(proposalBody({ property_id: '00000000-0000-4000-8000-000000000000' })).expect(404);
    prisma.db.property.push({ id: PLAIN_PROPERTY_ID, user_id: 'owner-1', status: 'approved', is_fractional: false });
    await api().post('/api/v1/governance/proposals').set(owner).send(proposalBody({ property_id: PLAIN_PROPERTY_ID })).expect(400);
  });

  it('the owner sends a proposal; it is recorded against the property and opens for voting', async () => {
    p1 = await create();
    expect(p1).toMatchObject({
      status: 'active', status_label: 'Voting open', category: 'renovation',
      property: { id: PROPERTY_ID, property_title: 'The Regent Heights' },
      quorum: { required_percent: 60, reached_percent: 0, met: false },
      approval_threshold_percent: 60,
      results: { total_voting_power: 1000, voters_count: 0 },
    });
    expect(p1.reference).toMatch(/^PROP-\d{4}-[0-9A-F]{4}$/);
    expect(p1.time_remaining.label).toMatch(/^Ends in: /);
    expect(prisma.db.governanceProposal[0].property_id).toBe(PROPERTY_ID); // the record exists in the database
  });

  describe('who can take part', () => {
    it('an unverified user is refused everywhere', async () => {
      for (const path of ['/overview', '/proposals', `/proposals/${p1.id}`]) {
        const res = await api().get(`/api/v1/governance${path}`).set(eve).expect(403);
        expect(res.body.message).toContain('verified users');
      }
      await vote(eve, p1.id, 'approve').expect(403);
    });

    it('a verified user with no shares sees nothing and cannot vote (the proposal looks like it does not exist)', async () => {
      const list = (await api().get('/api/v1/governance/proposals').set(fay).expect(200)).body.data;
      expect(list.data).toEqual([]);
      expect(list.counts).toEqual({ live: 0, completed: 0 });
      await api().get(`/api/v1/governance/proposals/${p1.id}`).set(fay).expect(404);
      await vote(fay, p1.id, 'approve').expect(404);
    });
  });

  describe('voting is weighted by shares in the property', () => {
    it('shows each shareholder their own voting power', async () => {
      const view = await detail(ada, p1.id);
      expect(view.my).toMatchObject({ voting_power: 400, voting_power_percent: 40, vote: null, can_vote: true, can_change_vote: false });
      expect((await detail(dayo, p1.id)).my.voting_power).toBe(100);
    });

    it('Ada approves with her 400 shares and gets a receipt', async () => {
      const res = await vote(ada, p1.id, 'approve').expect(201);
      expect(res.body.data).toMatchObject({
        message: 'Vote recorded successfully.',
        vote: { choice: 'approve', weight: 400, voting_power_percent: 40, changed: false, previous_choice: null },
        results: { approve: { power: 400, percent: 100 }, total_voted_power: 400, voters_count: 1 },
        quorum: { required_percent: 60, reached_percent: 40, met: false },
      });
      expect(res.body.data.vote.receipt_hash).toMatch(/^0x[0-9a-f]{64}$/);
    });

    it('Ben rejects with 300: the live results are weighted, not one-person-one-vote', async () => {
      const res = await vote(ben, p1.id, 'reject').expect(201);
      expect(res.body.data.results).toMatchObject({
        approve: { power: 400, percent: 57.14 },
        reject: { power: 300, percent: 42.86 },
        total_voted_power: 700, voters_count: 2,
      });
      expect(res.body.data.quorum).toMatchObject({ reached_percent: 70, met: true });
    });

    it('a vote can be CHANGED before the deadline, and the totals follow', async () => {
      const res = await vote(ben, p1.id, 'approve').expect(201);
      expect(res.body.data).toMatchObject({
        message: 'Vote changed successfully.',
        vote: { choice: 'approve', changed: true, previous_choice: 'reject', change_count: 1 },
        results: { approve: { power: 700, percent: 100 }, reject: { power: 0, percent: 0 } },
      });
      expect((await detail(ben, p1.id)).my).toMatchObject({ vote: 'approve', can_change_vote: true });
    });

    it('sending the same vote again changes nothing', async () => {
      const res = await vote(ben, p1.id, 'approve').expect(201);
      expect(res.body.data.message).toBe('Your vote is unchanged.');
      expect(res.body.data.vote.change_count).toBe(1);
    });

    it('abstentions count towards quorum; Dayo abstains with 100', async () => {
      const res = await vote(dayo, p1.id, 'abstain').expect(201);
      expect(res.body.data.results).toMatchObject({ abstain: { power: 100 }, total_voted_power: 800 });
      expect(res.body.data.quorum.reached_percent).toBe(80);
    });

    it('invalid choices and client-supplied weights are rejected', async () => {
      await vote(chi, p1.id, 'maybe').expect(400);
      await api().post(`/api/v1/governance/proposals/${p1.id}/vote`).set(chi).send({ choice: 'approve', weight: 5000 }).expect(400);
    });

    it('the portal header reflects my activity', async () => {
      const overview = (await api().get('/api/v1/governance/overview').set(ada).expect(200)).body.data;
      expect(overview).toMatchObject({ live_proposals: 1, completed_proposals: 0, active_in: 1, participation_rate: 100 });
      expect(overview.holdings).toEqual([{ property_id: PROPERTY_ID, property_title: 'The Regent Heights', shares: 400, power_percent: 40 }]);
    });

    it('the list shows live results and my vote, and the Live / Completed counts', async () => {
      const res = (await api().get('/api/v1/governance/proposals?status=live').set(ada).expect(200)).body.data;
      expect(res.counts).toEqual({ live: 1, completed: 0 });
      expect(res.data[0]).toMatchObject({ id: p1.id, my: { vote: 'approve' }, results: { voters_count: 3 } });
    });
  });

  describe('the system decides when the deadline passes', () => {
    it('APPROVES: 80% voted (60% needed) and 100% of decisive votes approved (60% needed)', async () => {
      expire(p1.id);
      const view = await detail(ada, p1.id);
      expect(view).toMatchObject({ status: 'approved', status_label: 'Approved', time_remaining: null });
      expect(view.outcome).toMatchObject({ participation_percent: 80, approval_percent: 100 });
      expect(view.outcome.reason).toContain('Approved');
      expect(view.my).toMatchObject({ can_vote: false, blocked_reason: 'Voting has closed' });
      expect(prisma.db.governanceProposal[0]).toMatchObject({ status: 'approved', yes_power: 700, no_power: 0, abstain_power: 100 });
    });

    it('no more votes after the deadline', async () => {
      const res = await vote(chi, p1.id, 'reject').expect(400);
      expect(res.body.message).toBe('Voting has closed for this proposal');
    });

    it('the result is permanent: later reads do not change it', async () => {
      const again = await detail(ada, p1.id);
      expect(again.status).toBe('approved');
      expect(prisma.db.governanceProposal[0].decided_at).toBeInstanceOf(Date);
    });
  });

  describe('REJECTED by the system', () => {
    let p2: any;

    it('quorum not met: nobody voted, so the scheduler endpoint rejects it', async () => {
      p2 = await create({ title: 'Mandatory vote on selling the commercial hub' });
      expire(p2.id);

      await api().post('/api/v1/governance/proposals/finalize-expired').expect(401);
      const res = await api().post('/api/v1/governance/proposals/finalize-expired').set('x-cron-secret', 'cron-secret').expect(200);
      expect(res.body.data).toEqual({ finalized: 1 });

      const view = await detail(ada, p2.id);
      expect(view.status).toBe('rejected');
      expect(view.outcome.reason).toContain('quorum not met');
    });

    it('approval below the threshold: heavy turnout but not enough "approve"', async () => {
      const p3 = await create({ title: 'Raise the service charge', approval_threshold_percent: 75 });
      await vote(ada, p3.id, 'approve').expect(201); // 400
      await vote(ben, p3.id, 'reject').expect(201); // 300
      await vote(chi, p3.id, 'reject').expect(201); // 200  -> 900 voted, approve 44.4%
      expire(p3.id);
      const view = await detail(ada, p3.id);
      expect(view.status).toBe('rejected');
      expect(view.outcome).toMatchObject({ participation_percent: 90, approval_percent: 44.44 });
      expect(view.outcome.reason).toContain('in favour');
    });
  });

  describe('cancelling', () => {
    it('the creator can cancel before the deadline, and voting stops', async () => {
      const p = await create({ title: 'Replace the lift' });
      await api().post(`/api/v1/governance/proposals/${p.id}/cancel`).set(ada).send({}).expect(403);
      await api().post(`/api/v1/governance/proposals/${p.id}/cancel`).set(owner).send({ reason: 'Superseded' }).expect(200);

      const view = await detail(ada, p.id);
      expect(view).toMatchObject({ status: 'cancelled', status_label: 'Cancelled', cancel_reason: 'Superseded' });
      const res = await vote(ada, p.id, 'approve').expect(400);
      expect(res.body.message).toBe('This proposal was cancelled');
      await api().post(`/api/v1/governance/proposals/${p.id}/cancel`).set(owner).send({}).expect(400);
    });

    it('a decided proposal cannot be cancelled', async () => {
      await api().post(`/api/v1/governance/proposals/${p1.id}/cancel`).set(owner).send({}).expect(400);
    });
  });

  describe('scheduled proposals and the snapshot rule', () => {
    it('a proposal that opens later starts as "scheduled" and cannot be voted on yet', async () => {
      const p = await create({ title: 'Install solar panels', starts_at: hours(2), ends_at: hours(72) });
      expect(p).toMatchObject({ status: 'scheduled', status_label: 'Voting not started' });
      const res = await vote(ada, p.id, 'approve').expect(400);
      expect(res.body.message).toBe('Voting has not started yet');
      expect((await detail(ada, p.id)).my.blocked_reason).toBe('Voting has not started yet');
    });

    it('shares bought AFTER a proposal is created do not give extra power on it', async () => {
      const p = await create({ title: 'Repaint the lobby' });
      prisma.db.investment.push({ id: 'inv-chi-late', user_id: 'chi', property_id: PROPERTY_ID, shares: 900, status: 'active', created_at: new Date(Date.now() + 60_000) });
      const res = await vote(chi, p.id, 'approve').expect(201);
      expect(res.body.data.vote.weight).toBe(200); // not 1100
      expect(res.body.data.results.total_voting_power).toBe(1000);
    });
  });

  describe('records (kept for every property decision)', () => {
    it('admins can read who voted what and every change; users cannot', async () => {
      const records = (await api().get(`/api/v1/governance/proposals/${p1.id}/records`).set(admin).expect(200)).body.data;

      expect(records.proposal).toMatchObject({ reference: p1.reference, status: 'approved', property: { id: PROPERTY_ID } });
      expect(records.votes.map((v: any) => [v.name, v.choice, v.weight])).toEqual([
        ['Ada Tester', 'approve', 400],
        ['Ben Tester', 'approve', 300],
        ['Dayo Tester', 'abstain', 100],
      ]);
      expect(records.log.map((l: any) => [l.user_id, l.choice, l.previous])).toEqual([
        ['ada', 'approve', null],
        ['ben', 'reject', null],
        ['ben', 'approve', 'reject'], // the change is kept
        ['dayo', 'abstain', null],
      ]);
      expect(records.log.every((l: any) => /^0x[0-9a-f]{64}$/.test(l.receipt_hash))).toBe(true);
    });
  });
});