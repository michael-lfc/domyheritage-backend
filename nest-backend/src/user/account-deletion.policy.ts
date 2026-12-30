import { Prisma } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

type Db = PrismaService | Prisma.TransactionClient;

// ── ACCOUNT DELETION POLICY ────────────────────────────────
// Accounts are only ever soft-deleted: the user row stays so financial,
// property, tenancy and audit records keep pointing at it, while login
// details and personal data are cleared.
//
// Kept:    transactions, escrow, wallets and wallet transactions, bookings,
//          rent payments, investments, property history, audit logs,
//          security activity, KYC check records, messages, support tickets.
// Cleared: email (moved to original_email + deleted_emails), password,
//          phone, address, date of birth, BVN/NIN, bank and Paystack
//          details (incl. branch, SWIFT, IBAN), agency details, Google
//          link, newsletter subscription.
// Moved:   BVN/NIN hashes and KYC identity hashes go to retained_identities
//          (restricted compliance storage) and are cleared from the user and
//          kyc_checks rows.
//
// Re-enrolment: a returning person signs up as a NEW account with a new id.
// Nothing is copied across. The email is free to register again (the
// deleted_emails record stays), and the identity hashes no longer collide,
// so KYC can be completed again; a match against retained_identities is
// flagged for compliance review, not blocked.

export const deletedEmailPlaceholder = (userId: string) =>
  `deleted-${userId}@domyheritage.local`;

/**
 * Soft-deletes a user inside the caller's transaction: anonymises the profile,
 * moves identity hashes to compliance storage, records the email in
 * deleted_emails and revokes every refresh token.
 *
 * Returns false (and changes nothing) if the account was already deleted,
 * which also makes two simultaneous deletions safe: only one update matches.
 */
export async function softDeleteUser(
  tx: Prisma.TransactionClient,
  user: { id: string; email: string },
  options: { deletedBy: string; reason?: string | null },
): Promise<boolean> {
  const identity = await tx.user.findUnique({
    where: { id: user.id },
    select: {
      bvn_hash: true,
      bvn_last4: true,
      nin_hash: true,
      nin_last4: true,
    },
  });

  const { count } = await tx.user.updateMany({
    where: { id: user.id, is_deleted: false },
    data: {
      status: 'suspended',
      is_deleted: true,
      deleted_at: new Date(),
      original_email: user.email,
      email: deletedEmailPlaceholder(user.id),
      password_hash: crypto.randomUUID(),
      google_id: null,
      user_otp: null,
      otp_expires: null,
      bvn: null,
      nin: null,
      bvn_hash: null,
      bvn_last4: null,
      nin_hash: null,
      nin_last4: null,
      phone: null,
      address: null,
      date_of_birth: null,
      bank_account_number: null,
      bank_account_name: null,
      bank_name: null,
      bank_code: null,
      paystack_recipient_code: null,
      paystack_subaccount_code: null,
      bank_branch: null,
      bank_address: null,
      swift_code: null,
      iban: null,
      agency_name: null,
      agency_address: null,
      license_number: null,
    },
  });
  if (count === 0) return false;

  await retainIdentities(tx, user.id, identity);

  await tx.deletedEmail.create({
    data: {
      email: user.email,
      user_id: user.id,
      deleted_by: options.deletedBy,
      reason: options.reason,
    },
  });

  // Stop marketing email to the address that was just removed.
  await tx.newsletter.deleteMany({
    where: { OR: [{ user_id: user.id }, { email: user.email }] },
  });

  // By user_id, not session: works even when session or device metadata
  // was never recorded on the token rows.
  await tx.refreshToken.deleteMany({ where: { user_id: user.id } });
  return true;
}

/**
 * Moves the account's identity fingerprints into retained_identities and
 * clears them from users / kyc_checks, where they are unique and would stop
 * the same person verifying a new account.
 */
async function retainIdentities(
  tx: Prisma.TransactionClient,
  userId: string,
  identity: {
    bvn_hash: string | null;
    bvn_last4: string | null;
    nin_hash: string | null;
    nin_last4: string | null;
  } | null,
) {
  const checks = await tx.kycCheck.findMany({
    where: { user_id: userId, identity_hash: { not: null } },
    select: { id: true, identity_hash: true },
  });

  const rows: Prisma.RetainedIdentityCreateManyInput[] = [];
  if (identity?.bvn_hash)
    rows.push({
      user_id: userId,
      kind: 'bvn',
      identity_hash: identity.bvn_hash,
      last4: identity.bvn_last4,
    });
  if (identity?.nin_hash)
    rows.push({
      user_id: userId,
      kind: 'nin',
      identity_hash: identity.nin_hash,
      last4: identity.nin_last4,
    });
  for (const check of checks) {
    rows.push({
      user_id: userId,
      kind: 'foreign_id',
      identity_hash: check.identity_hash as string,
      kyc_check_id: check.id,
    });
  }
  if (rows.length === 0) return;

  await tx.retainedIdentity.createMany({ data: rows });
  if (checks.length > 0) {
    await tx.kycCheck.updateMany({
      where: { id: { in: checks.map((c) => c.id) } },
      data: { identity_hash: null },
    });
  }
}

/**
 * Everything that stops a user from deleting their own account. Each entry is
 * a user-facing message; an empty list means the account can be deleted.
 * Nothing here is waived silently: open money, tenancy or listing obligations
 * must be settled first.
 */
export async function findSelfDeletionBlockers(
  db: Db,
  userId: string,
): Promise<string[]> {
  const now = new Date();
  const ownsProperty = { property: { user_id: userId } };

  const checks: [Promise<number>, string][] = [
    [
      db.escrow.count({
        where: {
          status: {
            in: ['held', 'disputed', 'releasing', 'refunding', 'payout_failed'],
          },
          transaction: { OR: [{ user_id: userId }, ownsProperty] },
        },
      }),
      'You have funds in escrow or a disputed escrow. Wait for it to be released or refunded.',
    ],
    [
      db.transaction.count({
        where: {
          user_id: userId,
          status: { in: ['pending', 'in_escrow', 'disputed'] },
        },
      }),
      'You have pending or disputed payments. Wait for them to complete.',
    ],
    [
      db.walletTransaction.count({
        where: { user_id: userId, status: 'pending' },
      }),
      'You have a wallet transaction in progress. Wait for it to complete.',
    ],
    [
      db.digitalWallet.count({
        where: { user_id: userId, balance: { gt: 0 } },
      }),
      'Your wallet has a balance. Withdraw it first.',
    ],
    [
      db.investment.count({ where: { user_id: userId, status: 'active' } }),
      'You hold active property investments. Withdraw them or wait for them to mature.',
    ],
    [
      db.tenantProfile.count({
        where: {
          is_active: true,
          OR: [{ tenant_id: userId }, { landlord_id: userId }],
        },
      }),
      'You have an active tenancy, as tenant or landlord. End it first.',
    ],
    [
      db.rentPayment.count({
        where: {
          tenant_id: userId,
          status: { in: ['pending', 'in_escrow', 'disputed'] },
        },
      }),
      'You have unpaid or disputed rent. Settle it first.',
    ],
    [
      db.rentalApplication.count({
        where: {
          status: { in: ['pending', 'approved', 'payment_pending'] },
          OR: [{ applicant_id: userId }, { landlord_id: userId }],
        },
      }),
      'You have rental applications in progress. Cancel or complete them first.',
    ],
    [
      db.booking.count({
        where: {
          status: { in: ['pending', 'confirmed'] },
          check_out: { gt: now },
          OR: [{ user_id: userId }, ownsProperty],
        },
      }),
      'You have upcoming bookings, as guest or host. Cancel or complete them first.',
    ],
    [
      db.offer.count({
        where: {
          status: { in: ['pending', 'countered'] },
          OR: [{ user_id: userId }, ownsProperty],
        },
      }),
      'You have open offers, made or received. Withdraw or answer them first.',
    ],
    [
      db.propertyNegotiation.count({
        where: {
          status: 'open',
          OR: [{ tenant_id: userId }, { landlord_id: userId }],
        },
      }),
      'You have open rental negotiations. Close them first.',
    ],
    [
      db.property.count({
        where: {
          OR: [{ user_id: userId }, { landlord_id: userId }],
          status: { in: ['pending', 'approved'] },
          availability_status: { in: ['available', 'booked'] },
        },
      }),
      'You have live or pending property listings. Remove or close them first.',
    ],
    [
      db.subscription.count({
        where: {
          user_id: userId,
          is_active: true,
          OR: [{ expires_at: null }, { expires_at: { gt: now } }],
        },
      }),
      'You have an active subscription. Cancel it first.',
    ],
    [
      db.maintenanceTicket.count({
        where: {
          status: { in: ['open', 'in_progress'] },
          OR: [{ tenant_id: userId }, ownsProperty],
        },
      }),
      'You have open maintenance requests. Resolve them first.',
    ],
    [
      db.workOrder.count({
        where: {
          user_id: userId,
          status: { in: ['pending', 'assigned', 'in_progress'] },
        },
      }),
      'You have open work orders. Complete or cancel them first.',
    ],
  ];

  const counts = await Promise.all(checks.map(([count]) => count));
  return checks.filter((_, i) => counts[i] > 0).map(([, message]) => message);
}
