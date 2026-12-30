import * as crypto from 'crypto';

/**
 * The rules of governance, written as plain functions with no database.
 * Keeping them separate means every rule the boss asked for can be tested on its own:
 *
 *  - voting power  = the voter's shares in the proposal's property
 *  - quorum        = enough of the property's total power must take part
 *  - approval      = enough of the approve/reject votes must be "approve"
 *  - the SYSTEM decides approved or rejected the moment the deadline passes
 */

export type ProposalStatusValue = 'scheduled' | 'active' | 'approved' | 'rejected' | 'cancelled';
export type VoteChoiceValue = 'approve' | 'reject' | 'abstain';

export const STATUS_LABELS: Record<ProposalStatusValue, string> = {
  scheduled: 'Voting not started',
  active: 'Voting open',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

const round2 = (n: number) => Math.round(n * 100) / 100;

// ── What mode is a proposal in RIGHT NOW? ───────────────────

export type ProposalMode = ProposalStatusValue | 'due';

/**
 * Works out the live mode from the stored status and the clock.
 * "due" means the deadline has passed but the system has not recorded the
 * outcome yet; whoever sees it should finalize it.
 */
export function deriveMode(
  proposal: { status: ProposalStatusValue; starts_at: Date; ends_at: Date },
  now: Date,
): ProposalMode {
  if (proposal.status === 'approved' || proposal.status === 'rejected' || proposal.status === 'cancelled') {
    return proposal.status;
  }
  if (now >= proposal.ends_at) return 'due';
  if (now < proposal.starts_at) return 'scheduled';
  return 'active';
}

// ── Live results (what the Stitch "Live Results" card shows) ─

export interface RawTally {
  approve: number;
  reject: number;
  abstain: number;
}

export interface ResultsView {
  approve: { power: number; percent: number };
  reject: { power: number; percent: number };
  abstain: { power: number; percent: number };
  total_voted_power: number;
  total_voting_power: number;
  voters_count: number;
}

/** Percentages are shares of the power that has VOTED (so Approve + Oppose + Abstain = 100). */
export function buildResults(tally: RawTally, totalVotingPower: number, votersCount: number): ResultsView {
  const voted = tally.approve + tally.reject + tally.abstain;
  const pct = (value: number) => (voted === 0 ? 0 : round2((value / voted) * 100));
  return {
    approve: { power: tally.approve, percent: pct(tally.approve) },
    reject: { power: tally.reject, percent: pct(tally.reject) },
    abstain: { power: tally.abstain, percent: pct(tally.abstain) },
    total_voted_power: voted,
    total_voting_power: totalVotingPower,
    voters_count: votersCount,
  };
}

/** How much of the property's total power has taken part so far (the "41% Quorum Reached" line). */
export function participationPercent(votedPower: number, totalVotingPower: number): number {
  if (totalVotingPower <= 0) return 0;
  return round2((votedPower / totalVotingPower) * 100);
}

// ── The automatic decision ──────────────────────────────────

export interface Decision {
  status: 'approved' | 'rejected';
  participation_percent: number;
  approval_percent: number;
  reason: string;
}

/**
 * The system's verdict, applied when the deadline passes.
 *
 *  1. QUORUM: votes cast (approve + reject + abstain) must reach `quorumPercent`
 *     of the total voting power, otherwise the proposal is rejected.
 *  2. APPROVAL: of the approve + reject power, the approve share must reach
 *     `thresholdPercent`. Abstentions count towards quorum but not for or against.
 *
 * The comparisons use whole numbers (percent x 100) so rounding can never flip a result.
 */
export function decideOutcome(input: {
  tally: RawTally;
  totalVotingPower: number;
  quorumPercent: number;
  thresholdPercent: number;
}): Decision {
  const { tally, totalVotingPower } = input;
  const voted = tally.approve + tally.reject + tally.abstain;
  const decisive = tally.approve + tally.reject;

  const participation = participationPercent(voted, totalVotingPower);
  const approval = decisive === 0 ? 0 : round2((tally.approve / decisive) * 100);

  const quorumBasisPoints = Math.round(input.quorumPercent * 100);
  const thresholdBasisPoints = Math.round(input.thresholdPercent * 100);

  const quorumMet = totalVotingPower > 0 && voted * 10000 >= quorumBasisPoints * totalVotingPower;
  if (!quorumMet) {
    return {
      status: 'rejected',
      participation_percent: participation,
      approval_percent: approval,
      reason: `Rejected: quorum not met (${participation}% voted, ${input.quorumPercent}% required).`,
    };
  }

  const passed = decisive > 0 && tally.approve * 10000 >= thresholdBasisPoints * decisive;
  return passed
    ? {
        status: 'approved',
        participation_percent: participation,
        approval_percent: approval,
        reason: `Approved: ${approval}% of decisive votes were in favour (${input.thresholdPercent}% required), with ${participation}% participation.`,
      }
    : {
        status: 'rejected',
        participation_percent: participation,
        approval_percent: approval,
        reason: `Rejected: only ${approval}% of decisive votes were in favour (${input.thresholdPercent}% required).`,
      };
}

// ── Countdown ("Ends in: 14h 22m") ──────────────────────────

export interface TimeRemaining {
  total_seconds: number;
  days: number;
  hours: number;
  minutes: number;
  label: string;
}

export function timeRemaining(endsAt: Date, now: Date): TimeRemaining | null {
  const seconds = Math.floor((endsAt.getTime() - now.getTime()) / 1000);
  if (seconds <= 0) return null;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const label = days > 0 ? `Ends in: ${days}d ${hours}h` : `Ends in: ${hours}h ${minutes}m`;
  return { total_seconds: seconds, days, hours, minutes, label };
}

// ── Vote receipt ────────────────────────────────────────────

/** A fingerprint of one vote, shown to the voter as proof it was recorded. */
export function voteReceiptHash(input: {
  proposalId: string;
  userId: string;
  choice: VoteChoiceValue;
  weight: number;
  at: Date;
}): string {
  return (
    '0x' +
    crypto
      .createHash('sha256')
      .update(`${input.proposalId}|${input.userId}|${input.choice}|${input.weight}|${input.at.toISOString()}`)
      .digest('hex')
  );
}

/** Voting power as a percentage of the property's total (the Stitch "12.45% Power" chip). */
export function powerPercent(weight: number, totalVotingPower: number): number {
  if (totalVotingPower <= 0) return 0;
  return round2((weight / totalVotingPower) * 100);
}