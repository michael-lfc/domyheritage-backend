/** Every Paystack-funded wallet deposit uses this reference prefix, so the webhook can route it. */
export const WALLET_DEPOSIT_REFERENCE_PREFIX = 'DMH-WLT-';

export const DEFAULT_WALLET_CURRENCY = 'NGN';

/** Smallest amount (major units) accepted per currency. Falls back to 1. */
export const MIN_DEPOSIT: Record<string, number> = { NGN: 100, USD: 1 };
export const MIN_WITHDRAWAL: Record<string, number> = { NGN: 500 };

/** Withdrawals go through Paystack NUBAN transfer recipients, which are NGN only. */
export const WITHDRAWAL_CURRENCY = 'NGN';