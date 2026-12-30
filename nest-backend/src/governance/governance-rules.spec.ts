import {
  buildResults,
  decideOutcome,
  deriveMode,
  participationPercent,
  powerPercent,
  timeRemaining,
  voteReceiptHash,
} from './governance-rules';

const at = (iso: string) => new Date(iso);

describe('deriveMode (the current mode of a proposal)', () => {
  const proposal = { status: 'active' as const, starts_at: at('2027-01-01T00:00:00Z'), ends_at: at('2027-01-10T00:00:00Z') };

  it('is scheduled before the start time', () => {
    expect(deriveMode({ ...proposal, status: 'scheduled' }, at('2026-12-31T00:00:00Z'))).toBe('scheduled');
  });
  it('is active between start and deadline', () => {
    expect(deriveMode(proposal, at('2027-01-05T00:00:00Z'))).toBe('active');
    expect(deriveMode({ ...proposal, status: 'scheduled' }, at('2027-01-05T00:00:00Z'))).toBe('active');
  });
  it('is due once the deadline has passed (or is reached)', () => {
    expect(deriveMode(proposal, at('2027-01-10T00:00:00Z'))).toBe('due');
    expect(deriveMode(proposal, at('2027-02-01T00:00:00Z'))).toBe('due');
  });
  it('final states never change', () => {
    for (const status of ['approved', 'rejected', 'cancelled'] as const) {
      expect(deriveMode({ ...proposal, status }, at('2027-01-05T00:00:00Z'))).toBe(status);
      expect(deriveMode({ ...proposal, status }, at('2030-01-01T00:00:00Z'))).toBe(status);
    }
  });
});

describe('buildResults', () => {
  it('reproduces the Stitch example: 68.2% approve, 24.5% oppose, 7.3% abstain', () => {
    const results = buildResults({ approve: 682, reject: 245, abstain: 73 }, 2000, 40);
    expect(results.approve.percent).toBe(68.2);
    expect(results.reject.percent).toBe(24.5);
    expect(results.abstain.percent).toBe(7.3);
    expect(results.total_voted_power).toBe(1000);
    expect(results.voters_count).toBe(40);
  });
  it('is all zeros when nobody has voted', () => {
    const results = buildResults({ approve: 0, reject: 0, abstain: 0 }, 500, 0);
    expect([results.approve.percent, results.reject.percent, results.abstain.percent]).toEqual([0, 0, 0]);
  });
});

describe('participationPercent / powerPercent', () => {
  it('measures against the property total', () => {
    expect(participationPercent(41, 100)).toBe(41);
    expect(powerPercent(1245, 10000)).toBe(12.45);
  });
  it('never divides by zero', () => {
    expect(participationPercent(5, 0)).toBe(0);
    expect(powerPercent(5, 0)).toBe(0);
  });
});

describe('decideOutcome (the system decides approved or rejected)', () => {
  const rules = { totalVotingPower: 1000, quorumPercent: 60, thresholdPercent: 75 };

  it('approves when quorum is met and the approve share reaches the threshold', () => {
    const result = decideOutcome({ ...rules, tally: { approve: 450, reject: 150, abstain: 50 } });
    expect(result.status).toBe('approved'); // 65% voted, 75% approve exactly
    expect(result.approval_percent).toBe(75);
    expect(result.reason).toContain('Approved');
  });

  it('rejects when quorum is not met, however one-sided the vote', () => {
    const result = decideOutcome({ ...rules, tally: { approve: 500, reject: 0, abstain: 0 } });
    expect(result.status).toBe('rejected'); // only 50% voted, 60% needed
    expect(result.reason).toContain('quorum not met');
  });

  it('rejects when approval falls just short of the threshold', () => {
    const result = decideOutcome({ ...rules, tally: { approve: 449, reject: 151, abstain: 0 } });
    expect(result.status).toBe('rejected');
    expect(result.reason).toContain('in favour');
  });

  it('counts abstentions towards quorum but not for or against', () => {
    const result = decideOutcome({
      totalVotingPower: 1000, quorumPercent: 50, thresholdPercent: 50,
      tally: { approve: 100, reject: 99, abstain: 301 },
    });
    expect(result.status).toBe('approved'); // quorum 50% reached thanks to abstentions; 100 of 199 >= 50%
  });

  it('approves when the approve share is exactly the threshold', () => {
    const result = decideOutcome({
      totalVotingPower: 100, quorumPercent: 10, thresholdPercent: 50,
      tally: { approve: 10, reject: 10, abstain: 0 },
    });
    expect(result.status).toBe('approved');
  });

  it('rejects when only abstentions were cast (nothing decisive)', () => {
    const result = decideOutcome({
      totalVotingPower: 100, quorumPercent: 10, thresholdPercent: 50,
      tally: { approve: 0, reject: 0, abstain: 60 },
    });
    expect(result.status).toBe('rejected');
  });

  it('rejects when nobody voted, and when the property has no voting power', () => {
    expect(decideOutcome({ ...rules, tally: { approve: 0, reject: 0, abstain: 0 } }).status).toBe('rejected');
    expect(decideOutcome({ totalVotingPower: 0, quorumPercent: 0, thresholdPercent: 50, tally: { approve: 0, reject: 0, abstain: 0 } }).status).toBe('rejected');
  });

  it('uses exact arithmetic at the boundary (quorum 33.33%)', () => {
    const result = decideOutcome({
      totalVotingPower: 3, quorumPercent: 33.33, thresholdPercent: 50,
      tally: { approve: 1, reject: 0, abstain: 0 },
    });
    expect(result.status).toBe('approved'); // 1/3 = 33.33...% >= 33.33%
  });
});

describe('timeRemaining', () => {
  const now = at('2027-01-01T00:00:00Z');
  it('formats hours and minutes under a day', () => {
    const left = timeRemaining(at('2027-01-01T14:22:30Z'), now);
    expect(left).toMatchObject({ days: 0, hours: 14, minutes: 22, label: 'Ends in: 14h 22m' });
  });
  it('formats days and hours over a day', () => {
    expect(timeRemaining(at('2027-01-04T18:10:00Z'), now)?.label).toBe('Ends in: 3d 18h');
  });
  it('is null once the deadline has passed', () => {
    expect(timeRemaining(now, now)).toBeNull();
    expect(timeRemaining(at('2026-12-31T00:00:00Z'), now)).toBeNull();
  });
});

describe('voteReceiptHash', () => {
  const base = { proposalId: 'p1', userId: 'u1', choice: 'approve' as const, weight: 10, at: at('2027-01-01T00:00:00Z') };
  it('is stable for the same vote and changes when anything changes', () => {
    expect(voteReceiptHash(base)).toBe(voteReceiptHash({ ...base }));
    expect(voteReceiptHash(base)).toMatch(/^0x[0-9a-f]{64}$/);
    expect(voteReceiptHash({ ...base, choice: 'reject' })).not.toBe(voteReceiptHash(base));
    expect(voteReceiptHash({ ...base, weight: 11 })).not.toBe(voteReceiptHash(base));
  });
});