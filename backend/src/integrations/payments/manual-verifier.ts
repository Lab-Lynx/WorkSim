/**
 * The only thing the rest of the code knows about checking a manual bank or wallet transfer
 * (Doc 14 §14.10, D-P01). No provider details belong in this file.
 */

/** Every bank and wallet a user can pay by hand. The list is the single source of truth. */
export const MANUAL_METHODS = [
  'cbe',
  'telebirr',
  'mpesa',
  'dashen',
  'boa',
  'cbebirr',
  'awash',
  'siinqee',
  'kaafiebirr',
] as const;

export type ManualMethod = (typeof MANUAL_METHODS)[number];

/**
 * Old CBE references: FT, year and day, then letters or digits. The case has no meaning. New CBE
 * receipts have a Receipt ID instead, where `aB1` and `Ab1` are different receipts.
 */
export const isLegacyCbeReference = (reference: string): boolean => /^FT\d{5}/i.test(reference);

/**
 * Where the money had to land. `kind` says how the receiver is addressed, so no code has to guess
 * from the method which of two optional fields is filled. Matches Prisma's `PayeeAccountKind`.
 */
export interface ExpectedReceiver {
  kind: 'account' | 'phone';
  value: string;
  name?: string;
}

export interface VerifyInput {
  method: ManualMethod;
  /** Already cleaned by normalizeReference. Do not change the case: CBE Receipt IDs need it. */
  reference: string;
  expected: {
    /** Two decimals, for example "450.00". */
    minAmount: string;
    /** Null when no receiving account is set up for this method: nothing can be checked. */
    receiver: ExpectedReceiver | null;
    /** When the intent was created. An older transfer must not count. */
    notBefore: Date;
  };
}

/** Whether the money reached one of our accounts. Matches Prisma's `ReceiverMatch`. */
export type ReceiverMatch = 'matched' | 'mismatch' | 'ambiguous' | 'not_checked';

/**
 * What the provider reported beyond the outcome itself, saved on the attempt row for admin review.
 * Only for facts the outcome cannot express: a receiver nobody could confirm, the provider's own
 * receipt number, its duplicate signal, or an amount and time we could read even though the answer
 * as a whole was unclear. Where the outcome already says it, the outcome wins.
 */
export interface VerifyEvidence {
  amountFound?: string;
  receiverMatch?: ReceiverMatch;
  paidAt?: Date;
  /** The provider's own canonical receipt or reference number for this transfer. */
  providerRef?: string;
  /** The provider says this reference was already confirmed before. */
  confirmedBefore?: boolean;
  payerName?: string;
}

export type VerifyResult = (
  | {
      outcome: 'verified';
      amount: string;
      paidAt: Date;
      payerName?: string;
      /** Every number the provider knows for this transfer, main one first. */
      references?: string[];
    }
  | { outcome: 'not_found' }
  | { outcome: 'amount_too_low'; foundAmount: string }
  | { outcome: 'wrong_receiver' }
  | { outcome: 'too_early'; paidAt: Date }
  | { outcome: 'provider_unavailable' }
) & { evidence?: VerifyEvidence };

export interface ManualPaymentVerifier {
  verify(input: VerifyInput): Promise<VerifyResult>;
}
