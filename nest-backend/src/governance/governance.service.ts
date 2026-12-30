import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_APPROVAL_THRESHOLD_PERCENT,
  DEFAULT_QUORUM_PERCENT,
  MAX_VOTING_DAYS,
  MIN_VOTING_HOURS,
  PROPOSAL_REFERENCE_PREFIX,
  VOTING_INVESTMENT_STATUSES,
} from './governance.constants';
import {
  buildResults,
  decideOutcome,
  deriveMode,
  participationPercent,
  powerPercent,
  ProposalStatusValue,
  RawTally,
  STATUS_LABELS,
  timeRemaining,
  VoteChoiceValue,
  voteReceiptHash,
} from './governance-rules';
import { CreateProposalDto } from './dto/create-proposal.dto';
import { CastVoteDto } from './dto/cast-vote.dto';
import { ListProposalsDto } from './dto/list-proposals.dto';
import { CancelProposalDto } from './dto/cancel-proposal.dto';

const OPEN_STATUSES: ProposalStatusValue[] = ['scheduled', 'active'];
const CLOSED_STATUSES: ProposalStatusValue[] = ['approved', 'rejected', 'cancelled'];

const PROPOSAL_INCLUDE = {
  property: { select: { id: true, property_title: true, city: true, state: true } },
  creator: { select: { id: true, first_name: true, last_name: true } },
} satisfies Prisma.GovernanceProposalInclude;

type ProposalRow = Prisma.GovernanceProposalGetPayload<{ include: typeof PROPOSAL_INCLUDE }>;

interface Tally extends RawTally {
  voters: number;
}

interface Holding {
  property_id: string;
  shares: number;
  created_at: Date;
}

const num = (value: { toString(): string } | number | null | undefined): number =>
  value === null || value === undefined ? 0 : Number(value.toString());

/**
 * Property-level governance.
 *
 * Mental model: a fractional property is a company and every share is a vote.
 * A proposal is a motion put to the shareholders of ONE property. Your power on
 * it is the number of shares you hold in that property; the system counts the
 * votes and, when the deadline passes, decides approved or rejected by itself.
 */
@Injectable()
export class GovernanceService {
  private readonly logger = new Logger(GovernanceService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ── Access ──────────────────────────────────────────────────

  /** Only verified users take part in governance. Admins are exempt so they can administer it. */
  private async requireVerified(userId: string, role: string) {
    if (role === 'admin') return;
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { kyc_status: true } });
    if (!user) throw new NotFoundException('User not found');
    if (user.kyc_status !== 'verified') {
      throw new ForbiddenException('Only verified users can take part in governance. Complete your KYC verification first.');
    }
  }

  // ── Voting power ────────────────────────────────────────────

  /** All of a user's shares, newest data first, for the given properties. */
  private async holdingsOf(userId: string, propertyIds?: string[]): Promise<Holding[]> {
    const rows = await this.prisma.investment.findMany({
      where: {
        user_id: userId,
        status: { in: [...VOTING_INVESTMENT_STATUSES] },
        ...(propertyIds ? { property_id: { in: propertyIds } } : {}),
      },
      select: { property_id: true, shares: true, created_at: true },
    });
    return rows.filter((row): row is Holding => row.property_id !== null);
  }

  /**
   * A user's power on a proposal = shares held in that property AT THE TIME the
   * proposal was created. Buying shares after a proposal opens cannot sway it.
   */
  private weightOn(holdings: Holding[], propertyId: string, recordDate: Date): number {
    return holdings
      .filter((h) => h.property_id === propertyId && h.created_at <= recordDate)
      .reduce((sum, h) => sum + h.shares, 0);
  }

  private async totalPowerOf(propertyId: string, at: Date): Promise<number> {
    const total = await this.prisma.investment.aggregate({
      where: { property_id: propertyId, status: { in: [...VOTING_INVESTMENT_STATUSES] }, created_at: { lte: at } },
      _sum: { shares: true },
    });
    return total._sum.shares ?? 0;
  }

  // ── Tallies ─────────────────────────────────────────────────

  private async tallies(proposalIds: string[]): Promise<Map<string, Tally>> {
    const map = new Map<string, Tally>();
    for (const id of proposalIds) map.set(id, { approve: 0, reject: 0, abstain: 0, voters: 0 });
    if (proposalIds.length === 0) return map;

    const grouped = await this.prisma.proposalVote.groupBy({
      by: ['proposal_id', 'choice'],
      where: { proposal_id: { in: proposalIds } },
      _sum: { weight: true },
      _count: { _all: true },
    });
    for (const g of grouped) {
      const entry = map.get(g.proposal_id);
      if (!entry) continue;
      entry[g.choice as VoteChoiceValue] = g._sum?.weight ?? 0;
      entry.voters += g._count?._all ?? 0;
    }
    return map;
  }

  // ── Turning a database row into what the screen needs ───────

  private viewOf(
    proposal: ProposalRow,
    tally: Tally,
    holdings: Holding[],
    myVote: { choice: VoteChoiceValue; receipt_hash: string } | null,
    now: Date,
    isVerified: boolean,
  ) {
    const mode = deriveMode(proposal, now);
    // "due" = deadline passed but not yet recorded; show it as already decided-pending
    const status: ProposalStatusValue = mode === 'due' ? 'active' : mode;
    const results = buildResults(tally, proposal.total_voting_power, tally.voters);
    const quorumRequired = num(proposal.quorum_percent);
    const reached = participationPercent(results.total_voted_power, proposal.total_voting_power);

    const myPower = this.weightOn(holdings, proposal.property_id, proposal.created_at);
    let blocked: string | null = null;
    if (!isVerified) blocked = 'Complete your KYC verification to vote';
    else if (mode === 'scheduled') blocked = 'Voting has not started yet';
    else if (mode === 'due' || mode === 'approved' || mode === 'rejected') blocked = 'Voting has closed';
    else if (mode === 'cancelled') blocked = 'This proposal was cancelled';
    else if (myPower <= 0) blocked = 'You hold no shares in this property, so you have no voting power here';
    const canVote = blocked === null;

    const decided = proposal.decided_at !== null && proposal.decided_at !== undefined;
    return {
      id: proposal.id,
      reference: proposal.reference,
      title: proposal.title,
      description: proposal.description,
      category: proposal.category,
      status: mode === 'due' ? 'active' : status,
      status_label: STATUS_LABELS[mode === 'due' ? 'active' : status],
      property: proposal.property,
      created_by: { id: proposal.creator.id, name: `${proposal.creator.first_name} ${proposal.creator.last_name}`.trim() },
      starts_at: proposal.starts_at.toISOString(),
      ends_at: proposal.ends_at.toISOString(),
      time_remaining: mode === 'active' || mode === 'scheduled' ? timeRemaining(proposal.ends_at, now) : null,
      quorum: { required_percent: quorumRequired, reached_percent: reached, met: reached >= quorumRequired },
      approval_threshold_percent: num(proposal.approval_threshold_percent),
      results,
      my: {
        voting_power: myPower,
        voting_power_percent: powerPercent(myPower, proposal.total_voting_power),
        vote: myVote?.choice ?? null,
        receipt_hash: myVote?.receipt_hash ?? null,
        can_vote: canVote,
        can_change_vote: canVote && myVote !== null,
        blocked_reason: blocked,
      },
      outcome: decided
        ? {
            decided_at: proposal.decided_at!.toISOString(),
            participation_percent: num(proposal.participation_percent),
            approval_percent: num(proposal.approval_percent),
            reason: proposal.outcome_reason ?? '',
          }
        : null,
      cancel_reason: proposal.cancel_reason ?? null,
      documents: Array.isArray(proposal.documents) ? (proposal.documents as { url: string; name: string }[]) : [],
      created_at: proposal.created_at.toISOString(),
    };
  }

  private async buildViews(rows: ProposalRow[], userId: string, isVerified: boolean) {
    const now = new Date();
    const ids = rows.map((r) => r.id);
    const propertyIds = Array.from(new Set(rows.map((r) => r.property_id)));
    const [tallyMap, holdings, myVotes] = await Promise.all([
      this.tallies(ids),
      this.holdingsOf(userId, propertyIds),
      this.prisma.proposalVote.findMany({
        where: { user_id: userId, proposal_id: { in: ids } },
        select: { proposal_id: true, choice: true, receipt_hash: true },
      }),
    ]);
    const voteMap = new Map(myVotes.map((v) => [v.proposal_id, v]));
    return rows.map((row) =>
      this.viewOf(
        row,
        tallyMap.get(row.id)!,
        holdings,
        voteMap.has(row.id) ? { choice: voteMap.get(row.id)!.choice as VoteChoiceValue, receipt_hash: voteMap.get(row.id)!.receipt_hash } : null,
        now,
        isVerified,
      ),
    );
  }

  // ── The system decides ──────────────────────────────────────

  /**
   * Finds every proposal whose deadline has passed and records the system's verdict.
   * Safe to call as often as you like (it is how the cron endpoint works, and every
   * read calls it too, so a result is never stale even if the scheduler is late).
   */
  async finalizeDueProposals(now = new Date()): Promise<{ finalized: number }> {
    const due = await this.prisma.governanceProposal.findMany({
      where: { status: { in: OPEN_STATUSES }, ends_at: { lte: now } },
      select: { id: true },
    });
    let finalized = 0;
    for (const { id } of due) {
      if (await this.finalizeOne(id)) finalized += 1;
    }
    return { finalized };
  }

  private async finalizeOne(proposalId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      // Lock the proposal so a vote arriving at the deadline is either counted or refused, never half-counted.
      await tx.$queryRaw`SELECT id FROM governance_proposals WHERE id = ${proposalId}::uuid FOR UPDATE`;

      const proposal = await tx.governanceProposal.findUnique({ where: { id: proposalId } });
      if (!proposal || !OPEN_STATUSES.includes(proposal.status as ProposalStatusValue)) return false;
      const now = new Date();
      if (now < proposal.ends_at) return false;

      const grouped = await tx.proposalVote.groupBy({
        by: ['choice'],
        where: { proposal_id: proposalId },
        _sum: { weight: true },
      });
      const tally: RawTally = { approve: 0, reject: 0, abstain: 0 };
      for (const g of grouped) tally[g.choice as VoteChoiceValue] = g._sum?.weight ?? 0;

      const decision = decideOutcome({
        tally,
        totalVotingPower: proposal.total_voting_power,
        quorumPercent: num(proposal.quorum_percent),
        thresholdPercent: num(proposal.approval_threshold_percent),
      });

      await tx.governanceProposal.update({
        where: { id: proposalId },
        data: {
          status: decision.status,
          yes_power: tally.approve,
          no_power: tally.reject,
          abstain_power: tally.abstain,
          participation_percent: decision.participation_percent,
          approval_percent: decision.approval_percent,
          outcome_reason: decision.reason,
          decided_at: now,
        },
      });
      this.logger.log(`Proposal ${proposal.reference} ${decision.status}: ${decision.reason}`);
      return true;
    });
  }

  // ── CREATE ──────────────────────────────────────────────────

  async createProposal(userId: string, role: string, dto: CreateProposalDto) {
    await this.requireVerified(userId, role);

    const property = await this.prisma.property.findUnique({
      where: { id: dto.property_id },
      select: { id: true, user_id: true, landlord_id: true, status: true, is_fractional: true },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (role !== 'admin' && property.user_id !== userId && property.landlord_id !== userId) {
      throw new ForbiddenException('Only the property owner or an admin can create a proposal for this property');
    }
    if (property.status !== 'approved') {
      throw new BadRequestException('Proposals can only be created for approved properties');
    }
    if (!property.is_fractional) {
      throw new BadRequestException('Governance is only available for fractional properties');
    }

    const now = new Date();
    const endsAt = new Date(dto.ends_at);
    const startsAt = dto.starts_at ? new Date(dto.starts_at) : now;
    if (Number.isNaN(endsAt.getTime()) || Number.isNaN(startsAt.getTime())) {
      throw new BadRequestException('Invalid date');
    }
    if (startsAt.getTime() < now.getTime() - 60_000) {
      throw new BadRequestException('starts_at cannot be in the past');
    }
    const minEnd = new Date(startsAt.getTime() + MIN_VOTING_HOURS * 3_600_000);
    if (endsAt < minEnd) {
      throw new BadRequestException(`Voting must stay open for at least ${MIN_VOTING_HOURS} hour(s)`);
    }
    if (endsAt.getTime() - startsAt.getTime() > MAX_VOTING_DAYS * 86_400_000) {
      throw new BadRequestException(`Voting cannot stay open for more than ${MAX_VOTING_DAYS} days`);
    }

    const totalPower = await this.totalPowerOf(property.id, now);
    if (totalPower <= 0) {
      throw new BadRequestException('This property has no shareholders yet, so there is nobody to vote');
    }

    const data = {
      property_id: property.id,
      created_by: userId,
      title: dto.title.trim(),
      description: dto.description.trim(),
      category: dto.category ?? 'other',
      documents: dto.documents?.length ? dto.documents.map((d) => ({ url: d.url, name: d.name })) : undefined,
      status: startsAt > now ? ('scheduled' as const) : ('active' as const),
      starts_at: startsAt,
      ends_at: endsAt,
      quorum_percent: dto.quorum_percent ?? DEFAULT_QUORUM_PERCENT,
      approval_threshold_percent: dto.approval_threshold_percent ?? DEFAULT_APPROVAL_THRESHOLD_PERCENT,
      total_voting_power: totalPower,
    };

    let created: ProposalRow | null = null;
    for (let attempt = 0; attempt < 5 && !created; attempt++) {
      try {
        created = await this.prisma.governanceProposal.create({
          data: { ...data, reference: this.newReference(now) },
          include: PROPOSAL_INCLUDE,
        });
      } catch (error) {
        // Two proposals drew the same reference: try another.
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      }
    }
    if (!created) throw new BadRequestException('Could not generate a proposal reference, please try again');

    const [view] = await this.buildViews([created], userId, true);
    return { message: 'Proposal created.', proposal: view };
  }

  private newReference(now: Date): string {
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
    return `${PROPOSAL_REFERENCE_PREFIX}-${now.getUTCFullYear()}-${suffix}`;
  }

  // ── READ ────────────────────────────────────────────────────

  private async isVerified(userId: string, role: string): Promise<boolean> {
    if (role === 'admin') return true;
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { kyc_status: true } });
    return user?.kyc_status === 'verified';
  }

  /** Proposals this person is allowed to see: admins see all; everyone else sees their own properties'. */
  private async visibilityFilter(userId: string, role: string): Promise<Prisma.GovernanceProposalWhereInput> {
    if (role === 'admin') return {};
    const holdings = await this.holdingsOf(userId);
    const propertyIds = Array.from(new Set(holdings.map((h) => h.property_id)));
    return { property_id: { in: propertyIds } };
  }

  async listProposals(userId: string, role: string, query: ListProposalsDto) {
    await this.requireVerified(userId, role);
    await this.finalizeDueProposals();

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const visible = await this.visibilityFilter(userId, role);

    const statusFilter = query.status ?? 'all';
    const statusWhere: Prisma.GovernanceProposalWhereInput =
      statusFilter === 'all' ? {}
      : statusFilter === 'live' ? { status: { in: OPEN_STATUSES } }
      : statusFilter === 'completed' ? { status: { in: CLOSED_STATUSES } }
      : { status: statusFilter };

    const search = query.search?.trim();
    const where: Prisma.GovernanceProposalWhereInput = {
      AND: [
        visible,
        statusWhere,
        query.property_id ? { property_id: query.property_id } : {},
        search
          ? { OR: [{ title: { contains: search, mode: 'insensitive' } }, { reference: { contains: search, mode: 'insensitive' } }] }
          : {},
      ],
    };

    const [rows, total, live, completed] = await Promise.all([
      this.prisma.governanceProposal.findMany({
        where,
        include: PROPOSAL_INCLUDE,
        orderBy: statusFilter === 'live' ? { ends_at: 'asc' } : { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.governanceProposal.count({ where }),
      this.prisma.governanceProposal.count({ where: { AND: [visible, { status: { in: OPEN_STATUSES } }] } }),
      this.prisma.governanceProposal.count({ where: { AND: [visible, { status: { in: CLOSED_STATUSES } }] } }),
    ]);

    return {
      data: await this.buildViews(rows, userId, true),
      meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
      counts: { live, completed },
    };
  }

  private async loadVisible(userId: string, role: string, id: string): Promise<ProposalRow> {
    const proposal = await this.prisma.governanceProposal.findUnique({ where: { id }, include: PROPOSAL_INCLUDE });
    if (!proposal) throw new NotFoundException('Proposal not found');
    if (role !== 'admin') {
      const holdings = await this.holdingsOf(userId, [proposal.property_id]);
      // Same answer as "does not exist" for people with no stake in the property.
      if (holdings.length === 0) throw new NotFoundException('Proposal not found');
    }
    return proposal;
  }

  async getProposal(userId: string, role: string, id: string) {
    await this.requireVerified(userId, role);
    await this.finalizeDueProposals();
    const proposal = await this.loadVisible(userId, role, id);
    const [view] = await this.buildViews([proposal], userId, true);
    return view;
  }

  async getOverview(userId: string, role: string) {
    await this.requireVerified(userId, role);
    await this.finalizeDueProposals();

    const holdings = await this.holdingsOf(userId);
    const propertyIds = Array.from(new Set(holdings.map((h) => h.property_id)));
    const mine: Prisma.GovernanceProposalWhereInput = { property_id: { in: propertyIds } };

    const [liveRows, completed, properties, votes] = await Promise.all([
      this.prisma.governanceProposal.findMany({
        where: { AND: [mine, { status: { in: OPEN_STATUSES } }] },
        select: { id: true, property_id: true, created_at: true },
      }),
      this.prisma.governanceProposal.findMany({
        where: { AND: [mine, { status: { in: ['approved', 'rejected'] } }] },
        select: { id: true, property_id: true, created_at: true, status: true },
      }),
      this.prisma.property.findMany({
        where: { id: { in: propertyIds } },
        select: { id: true, property_title: true, total_shares: true },
      }),
      this.prisma.proposalVote.findMany({
        where: { user_id: userId },
        select: { proposal_id: true, choice: true },
      }),
    ]);

    const votedOn = new Map(votes.map((v) => [v.proposal_id, v.choice]));
    const eligible = <T extends { property_id: string; created_at: Date }>(rows: T[]): T[] =>
      rows.filter((r) => this.weightOn(holdings, r.property_id, r.created_at) > 0);

    const liveEligible = eligible(liveRows);
    const completedEligible = eligible(completed);
    const allEligible = [...liveEligible, ...completedEligible];
    const voted = allEligible.filter((r) => votedOn.has(r.id)).length;

    const decidedVoted = completedEligible.filter((r) => {
      const choice = votedOn.get(r.id);
      return choice === 'approve' || choice === 'reject';
    });
    const aligned = decidedVoted.filter((r) => {
      const choice = votedOn.get(r.id);
      return (choice === 'approve' && r.status === 'approved') || (choice === 'reject' && r.status === 'rejected');
    }).length;

    const pct = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 10000) / 100);

    return {
      live_proposals: liveRows.length,
      completed_proposals: completed.length,
      active_in: liveEligible.length,
      participation_rate: pct(voted, allEligible.length),
      consensus_alignment: pct(aligned, decidedVoted.length),
      holdings: propertyIds.map((propertyId) => {
        const property = properties.find((p) => p.id === propertyId);
        const shares = holdings.filter((h) => h.property_id === propertyId).reduce((s, h) => s + h.shares, 0);
        return {
          property_id: propertyId,
          property_title: property?.property_title ?? '',
          shares,
          power_percent: powerPercent(shares, property?.total_shares ?? 0),
        };
      }),
    };
  }

  // ── VOTE (and change a vote) ────────────────────────────────

  async castVote(userId: string, role: string, proposalId: string, dto: CastVoteDto) {
    await this.requireVerified(userId, role);
    await this.finalizeDueProposals();

    // Visibility first, so someone with no stake gets the same 404 as for a missing proposal.
    await this.loadVisible(userId, role, proposalId);

    const outcome = await this.prisma.$transaction(async (tx) => {
      // Same lock the finalizer takes: a vote at the deadline is counted or refused, never lost.
      await tx.$queryRaw`SELECT id FROM governance_proposals WHERE id = ${proposalId}::uuid FOR UPDATE`;

      const proposal = await tx.governanceProposal.findUnique({ where: { id: proposalId } });
      if (!proposal) throw new NotFoundException('Proposal not found');

      const now = new Date();
      const mode = deriveMode(proposal as { status: ProposalStatusValue; starts_at: Date; ends_at: Date }, now);
      if (mode === 'scheduled') throw new BadRequestException('Voting has not started yet');
      if (mode === 'cancelled') throw new BadRequestException('This proposal was cancelled');
      if (mode !== 'active') throw new BadRequestException('Voting has closed for this proposal');

      const holdings = await tx.investment.findMany({
        where: {
          user_id: userId,
          property_id: proposal.property_id,
          status: { in: [...VOTING_INVESTMENT_STATUSES] },
        },
        select: { property_id: true, shares: true, created_at: true },
      });
      const weight = this.weightOn(
        holdings.filter((row): row is Holding => row.property_id !== null),
        proposal.property_id,
        proposal.created_at,
      );
      if (weight <= 0) {
        throw new ForbiddenException('You hold no shares in this property, so you have no voting power on this proposal');
      }

      const existing = await tx.proposalVote.findUnique({
        where: { proposal_id_user_id: { proposal_id: proposalId, user_id: userId } },
      });

      // Sending the same vote again changes nothing (so a double click is harmless).
      if (existing && existing.choice === dto.choice && existing.weight === weight) {
        return { vote: existing, changed: false, previous: null as VoteChoiceValue | null, total: proposal.total_voting_power, unchanged: true };
      }

      // Remember the old choice BEFORE updating, so the audit log always shows what it changed from.
      const previousChoice = existing ? (existing.choice as VoteChoiceValue) : null;
      const receipt = voteReceiptHash({ proposalId, userId, choice: dto.choice, weight, at: now });
      const vote = existing
        ? await tx.proposalVote.update({
            where: { id: existing.id },
            data: { choice: dto.choice, weight, receipt_hash: receipt, change_count: { increment: 1 } },
          })
        : await tx.proposalVote.create({
            data: { proposal_id: proposalId, user_id: userId, choice: dto.choice, weight, receipt_hash: receipt },
          });

      await tx.proposalVoteLog.create({
        data: {
          proposal_id: proposalId,
          user_id: userId,
          choice: dto.choice,
          previous: previousChoice,
          weight,
          receipt_hash: receipt,
        },
      });

      return {
        vote,
        changed: !!existing,
        previous: previousChoice,
        total: proposal.total_voting_power,
        unchanged: false,
      };
    });

    const tally = (await this.tallies([proposalId])).get(proposalId)!;
    const proposal = await this.prisma.governanceProposal.findUniqueOrThrow({ where: { id: proposalId } });
    const results = buildResults(tally, outcome.total, tally.voters);
    const reached = participationPercent(results.total_voted_power, outcome.total);
    const required = num(proposal.quorum_percent);

    return {
      message: outcome.unchanged
        ? 'Your vote is unchanged.'
        : outcome.changed
          ? 'Vote changed successfully.'
          : 'Vote recorded successfully.',
      vote: {
        choice: outcome.vote.choice,
        weight: outcome.vote.weight,
        voting_power_percent: powerPercent(outcome.vote.weight, outcome.total),
        receipt_hash: outcome.vote.receipt_hash,
        changed: outcome.changed,
        previous_choice: outcome.previous,
        change_count: outcome.vote.change_count,
        updated_at: outcome.vote.updated_at.toISOString(),
      },
      results,
      quorum: { required_percent: required, reached_percent: reached, met: reached >= required },
    };
  }

  // ── CANCEL ──────────────────────────────────────────────────

  async cancelProposal(userId: string, role: string, id: string, dto: CancelProposalDto) {
    await this.requireVerified(userId, role);
    await this.finalizeDueProposals();

    const proposal = await this.prisma.governanceProposal.findUnique({ where: { id } });
    if (!proposal) throw new NotFoundException('Proposal not found');
    if (role !== 'admin' && proposal.created_by !== userId) {
      throw new ForbiddenException('Only the person who created this proposal, or an admin, can cancel it');
    }

    const result = await this.prisma.governanceProposal.updateMany({
      where: { id, status: { in: OPEN_STATUSES }, ends_at: { gt: new Date() } },
      data: { status: 'cancelled', cancelled_at: new Date(), cancel_reason: dto.reason ?? null },
    });
    if (result.count !== 1) {
      throw new BadRequestException(
        proposal.status === 'cancelled'
          ? 'This proposal is already cancelled'
          : 'Only proposals that are still open can be cancelled',
      );
    }
    return { message: 'Proposal cancelled.', status: 'cancelled' };
  }

  // ── RECORDS (admin audit trail) ─────────────────────────────

  async getRecords(id: string) {
    await this.finalizeDueProposals();
    const proposal = await this.prisma.governanceProposal.findUnique({ where: { id }, include: PROPOSAL_INCLUDE });
    if (!proposal) throw new NotFoundException('Proposal not found');

    const [votes, log, tallyMap] = await Promise.all([
      this.prisma.proposalVote.findMany({
        where: { proposal_id: id },
        include: { user: { select: { first_name: true, last_name: true } } },
        orderBy: { created_at: 'asc' },
      }),
      this.prisma.proposalVoteLog.findMany({ where: { proposal_id: id }, orderBy: { created_at: 'asc' } }),
      this.tallies([id]),
    ]);

    const view = this.viewOf(proposal, tallyMap.get(id)!, [], null, new Date(), true);
    return {
      proposal: view,
      votes: votes.map((v) => ({
        user_id: v.user_id,
        name: `${v.user.first_name} ${v.user.last_name}`.trim(),
        choice: v.choice,
        weight: v.weight,
        receipt_hash: v.receipt_hash,
        change_count: v.change_count,
        updated_at: v.updated_at.toISOString(),
      })),
      log: log.map((l) => ({
        user_id: l.user_id,
        choice: l.choice,
        previous: l.previous,
        weight: l.weight,
        receipt_hash: l.receipt_hash,
        created_at: l.created_at.toISOString(),
      })),
    };
  }
}
