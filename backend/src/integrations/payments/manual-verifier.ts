/**
 * The only thing the rest of the code knows about checking a CBE or Telebirr transfer
 * (Doc 14 §14.10, D-P01). No provider details belong in this file.
 */
export type ManualMethod = 'cbe' | 'telebirr';

/**
 * Old CBE references: FT, year and day, then letters or digits. The case has no meaning. New CBE
 * receipts have a Receipt ID instead, where `aB1` and `Ab1` are different receipts.
 */
export const isLegacyCbeReference = (reference: string): boolean => /^FT\d{5}/i.test(reference);

export interface VerifyInput {
  method: ManualMethod;
  /** Already cleaned by normalizeReference. Do not change the case: CBE Receipt IDs need it. */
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
  | { outcome: 'provider_unavailable' };

export interface ManualPaymentVerifier {
  verify(input: VerifyInput): Promise<VerifyResult>;
}
