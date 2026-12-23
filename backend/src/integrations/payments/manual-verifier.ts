/**
 * The only thing the rest of the code knows about checking a CBE or Telebirr transfer
 * (Doc 14 §14.10, D-P01). No provider details belong in this file.
 */
export type ManualMethod = 'cbe' | 'telebirr';

export interface VerifyInput {
  method: ManualMethod;
  /** Already normalized: trimmed, no spaces, upper case. */
  reference: string;
  expected: {
    /** Two decimals, for example "450.00". */
    minAmount: string;
    receiver: { account?: string; phone?: string; name?: string };
    /** When the intent was created. An older transfer must not count. */
    notBefore: Date;
  };
}

export type VerifyResult =
  | { outcome: 'verified'; amount: string; paidAt: Date; payerName?: string }
  | { outcome: 'not_found' }
  | { outcome: 'amount_too_low'; foundAmount: string }
  | { outcome: 'wrong_receiver' }
  | { outcome: 'too_early'; paidAt: Date }
  | { outcome: 'provider_unavailable' };

export interface ManualPaymentVerifier {
  verify(input: VerifyInput): Promise<VerifyResult>;
}
