/** Defaults used when a proposal does not set its own rules. */
export const DEFAULT_QUORUM_PERCENT = 50;
export const DEFAULT_APPROVAL_THRESHOLD_PERCENT = 50;

/** A proposal must stay open for at least this long, and at most this long. */
export const MIN_VOTING_HOURS = 1;
export const MAX_VOTING_DAYS = 90;

/** Investments in these states count as ownership (and therefore as voting power). */
export const VOTING_INVESTMENT_STATUSES = ['active', 'matured'] as const;

export const PROPOSAL_REFERENCE_PREFIX = 'PROP';