import { Prisma } from '@prisma/client';
import * as crypto from 'crypto';

/**
 * A tiny in-memory stand-in for PrismaService, just big enough to run the real
 * wallet and payment services end to end without a database.
 *
 * It understands the query shapes those services use: equality, { in }, { not },
 * { gt / gte / lt / lte }, { increment / decrement }, upsert, groupBy (sum) and
 * $transaction. A failed $transaction ROLLS BACK, like Postgres does, so
 * "nothing is charged when the payment fails" can be asserted.
 */
type Row = Record<string, any>;

const D = (v: any) => new Prisma.Decimal(v);
const isDecimal = (v: any) => v instanceof Prisma.Decimal || (v && typeof v === 'object' && typeof v.toFixed === 'function' && 'd' in v);

function compare(actual: any, cond: any): boolean {
  if (cond === null || typeof cond !== 'object' || cond instanceof Date || isDecimal(cond)) {
    if (isDecimal(actual) || isDecimal(cond)) return D(actual).equals(D(cond));
    if (actual instanceof Date && cond instanceof Date) return actual.getTime() === cond.getTime();
    return actual === cond;
  }
  return Object.entries(cond).every(([op, value]: [string, any]) => {
    switch (op) {
      case 'in': return value.includes(actual);
      case 'not': return !compare(actual, value);
      case 'gte': return isDecimal(actual) || isDecimal(value) ? D(actual).gte(D(value)) : actual >= value;
      case 'gt': return isDecimal(actual) || isDecimal(value) ? D(actual).gt(D(value)) : actual > value;
      case 'lte': return actual <= value;
      case 'lt': return actual < value;
      case 'contains': return String(actual ?? '').toLowerCase().includes(String(value).toLowerCase());
      case 'mode': return true;
      default: return true;
    }
  });
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Row[]).some((c) => matches(row, c));
    if (key === 'AND') return (cond as Row[]).every((c) => matches(row, c));
    if (key === 'user_id_currency') return row.user_id === (cond as Row).user_id && row.currency === (cond as Row).currency;
    if (key === 'proposal_id_user_id') return row.proposal_id === (cond as Row).proposal_id && row.user_id === (cond as Row).user_id;
    return compare(row[key], cond);
  });
}

function applyData(row: Row, data: Row) {
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof value === 'object' && !(value instanceof Date) && !isDecimal(value) && ('increment' in value || 'decrement' in value)) {
      const delta = 'increment' in value ? value.increment : -value.decrement;
      // Money columns are Decimals; plain counters (change_count) stay integers, like in Postgres.
      row[key] = isDecimal(row[key]) ? D(row[key]).plus(D(delta)) : Number(row[key] ?? 0) + Number(delta);
    } else {
      row[key] = value;
    }
  }
}

function delegate(db: Record<string, Row[]>, table: string, defaults: () => Row = () => ({})) {
  const rows = () => db[table];
  // Supports the joins the services here use: property (by property_id), creator (by created_by), user (by user_id).
  const withIncludes = (row: Row | undefined, include?: Row) => {
    if (!row) return null;
    if (!include) return row;
    const joined: Row = { ...row };
    if (include.property) joined.property = db.property.find((p) => p.id === row.property_id);
    if (include.creator) joined.creator = db.user.find((u) => u.id === row.created_by);
    if (include.user) joined.user = db.user.find((u) => u.id === row.user_id);
    return joined;
  };
  const sortRows = (list: Row[], orderBy?: Row | Row[]) => {
    if (!orderBy) return list;
    const rules = Array.isArray(orderBy) ? orderBy : [orderBy];
    return [...list].sort((a, b) => {
      for (const rule of rules) {
        const [field, dir] = Object.entries(rule)[0] as [string, string];
        const av = a[field], bv = b[field];
        if (av < bv) return dir === 'desc' ? 1 : -1;
        if (av > bv) return dir === 'desc' ? -1 : 1;
      }
      return 0;
    });
  };
  const find = (where?: Row) => rows().find((r) => matches(r, where));
  const make = (data: Row): Row => {
    const row: Row = { id: crypto.randomUUID(), created_at: new Date(), updated_at: new Date(), ...defaults(), ...data };
    for (const key of ['balance', 'amount', 'fee']) if (row[key] !== undefined && row[key] !== null) row[key] = D(row[key]);
    return row;
  };
  return {
    findUnique: async ({ where, include }: any) => withIncludes(find(where), include),
    findUniqueOrThrow: async ({ where }: any) => {
      const row = find(where);
      if (!row) throw new Error(`${table} not found`);
      return row;
    },
    findFirst: async ({ where, include }: any = {}) => withIncludes(find(where), include),
    findMany: async ({ where, include, orderBy, skip, take }: any = {}) => {
      let list = sortRows(rows().filter((r) => matches(r, where)), orderBy);
      if (skip) list = list.slice(skip);
      if (take !== undefined) list = list.slice(0, take);
      return list.map((r) => withIncludes(r, include));
    },
    aggregate: async ({ where, _sum }: any) => {
      const hits = rows().filter((r) => matches(r, where));
      const out: Row = {};
      for (const field of Object.keys(_sum ?? {})) out[field] = hits.length ? hits.reduce((sum, r) => sum + Number(r[field] ?? 0), 0) : null;
      return { _sum: out };
    },
    count: async ({ where }: any = {}) => rows().filter((r) => matches(r, where)).length,
    create: async ({ data, include }: any) => {
      const row = make(data);
      const uniques = ['reference'].filter((k) => row[k] !== undefined);
      for (const k of uniques) if (rows().some((r) => r[k] === row[k])) throw new Error(`Unique constraint failed on ${table}.${k}`);
      if (table === 'proposalVote' && rows().some((r) => r.proposal_id === row.proposal_id && r.user_id === row.user_id)) {
        throw new Error('Unique constraint failed on proposalVote(proposal_id, user_id)');
      }
      rows().push(row);
      return withIncludes(row, include);
    },
    update: async ({ where, data }: any) => {
      const row = find(where);
      if (!row) throw new Error(`${table} not found`);
      applyData(row, data);
      return row;
    },
    updateMany: async ({ where, data }: any) => {
      const hits = rows().filter((r) => matches(r, where));
      hits.forEach((r) => applyData(r, data));
      return { count: hits.length };
    },
    upsert: async ({ where, create }: any) => {
      const existing = find(where);
      if (existing) return existing;
      const row = make(create);
      rows().push(row);
      return row;
    },
    groupBy: async ({ by, where, _sum, _count }: any) => {
      const hits = rows().filter((r) => matches(r, where));
      const groups = new Map<string, Row[]>();
      for (const r of hits) {
        const key = by.map((field: string) => r[field]).join('|');
        groups.set(key, [...(groups.get(key) ?? []), r]);
      }
      return Array.from(groups.values()).map((members) => {
        const result: Row = {};
        for (const field of by) result[field] = members[0][field];
        if (_sum) {
          result._sum = {};
          for (const field of Object.keys(_sum)) {
            // money columns are Decimals; counters such as weight are plain integers
            result._sum[field] = isDecimal(members[0][field])
              ? members.reduce((sum, r) => sum.plus(D(r[field])), D(0))
              : members.reduce((sum, r) => sum + Number(r[field] ?? 0), 0);
          }
        }
        if (_count) result._count = { _all: members.length };
        return result;
      });
    },
  };
}

export function createInMemoryPrisma() {
  const db: Record<string, Row[]> = {
    user: [], digitalWallet: [], walletTransaction: [], transaction: [], escrow: [],
    booking: [], property: [], rentalApplication: [], propertyNegotiation: [],
    investment: [], governanceProposal: [], proposalVote: [], proposalVoteLog: [],
  };

  const prisma: any = {
    db,
    user: delegate(db, 'user'),
    digitalWallet: delegate(db, 'digitalWallet', () => ({ balance: D(0), is_active: true })),
    walletTransaction: delegate(db, 'walletTransaction', () => ({ status: 'pending', fee: D(0), balance_after: null })),
    transaction: delegate(db, 'transaction'),
    escrow: delegate(db, 'escrow'),
    booking: delegate(db, 'booking'),
    property: delegate(db, 'property'),
    rentalApplication: delegate(db, 'rentalApplication'),
    propertyNegotiation: delegate(db, 'propertyNegotiation'),
    investment: delegate(db, 'investment'),
    governanceProposal: delegate(db, 'governanceProposal'),
    proposalVote: delegate(db, 'proposalVote', () => ({ change_count: 0 })),
    proposalVoteLog: delegate(db, 'proposalVoteLog'),
    $queryRaw: async () => [],
    $transaction: async (callback: (tx: any) => Promise<unknown>) => {
      const snapshot = Object.fromEntries(Object.entries(db).map(([t, rows]) => [t, rows.map((r) => ({ ...r }))]));
      try {
        return await callback(prisma);
      } catch (error) {
        for (const table of Object.keys(db)) db[table].splice(0, db[table].length, ...snapshot[table]);
        throw error;
      }
    },
  };
  return prisma;
}