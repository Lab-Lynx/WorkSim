import type {
  ManualPaymentVerifier,
  VerifyInput,
  VerifyResult,
} from '../../src/integrations/payments/manual-verifier.js';

/**
 * Fake ManualPaymentVerifier that returns scripted results for CBE and Telebirr tests.
 * Meets Doc 14 §14.10 and Doc 17 §17.1.
 */
export class FakeManualPaymentVerifier implements ManualPaymentVerifier {
  public records: VerifyInput[] = [];
  private defaultResult: VerifyResult = {
    outcome: 'verified',
    amount: '450.00',
    paidAt: new Date(),
    payerName: 'Test Student',
  };
  private queue: VerifyResult[] = [];
  private simulatedDelayMs = 0;

  public async verify(input: VerifyInput): Promise<VerifyResult> {
    this.records.push(input);

    if (this.simulatedDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.simulatedDelayMs));
    }

    if (this.queue.length > 0) {
      return this.queue.shift()!;
    }

    return this.defaultResult;
  }

  public setResult(result: VerifyResult): void {
    this.defaultResult = result;
  }

  public setResultsQueue(results: VerifyResult[]): void {
    this.queue = [...results];
  }

  public simulateDelayMs(ms: number): void {
    this.simulatedDelayMs = ms;
  }

  public scriptVerified(
    amount = '450.00',
    paidAt = new Date(),
    payerName = 'Test Student',
  ): void {
    this.defaultResult = {
      outcome: 'verified',
      amount,
      paidAt,
      payerName,
    };
  }

  public scriptNotFound(): void {
    this.defaultResult = { outcome: 'not_found' };
  }

  public scriptAmountTooLow(foundAmount = '300.00'): void {
    this.defaultResult = { outcome: 'amount_too_low', foundAmount };
  }

  public scriptWrongReceiver(): void {
    this.defaultResult = { outcome: 'wrong_receiver' };
  }

  public scriptTooEarly(paidAt = new Date(Date.now() - 3600000)): void {
    this.defaultResult = { outcome: 'too_early', paidAt };
  }

  public scriptUnavailable(): void {
    this.defaultResult = { outcome: 'provider_unavailable' };
  }

  public scriptSlow(delayMs: number, result?: VerifyResult): void {
    this.simulatedDelayMs = delayMs;
    if (result) {
      this.defaultResult = result;
    }
  }

  public clear(): void {
    this.records = [];
    this.queue = [];
    this.simulatedDelayMs = 0;
    this.scriptVerified();
  }
}
