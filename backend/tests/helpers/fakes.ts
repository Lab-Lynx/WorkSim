import type { EmailPayload, EmailProvider } from '../../src/services/email.service.js';

/**
 * Fake in-memory EmailProvider that captures sent emails and supports scripted failure.
 * Meets Doc 17 §17.1 requirements for testing transactional emails without external networks.
 */
export class FakeEmailProvider implements EmailProvider {
  public sent: EmailPayload[] = [];
  public shouldFail = false;
  public nextError: Error | null = null;

  public async send(payload: EmailPayload): Promise<void> {
    if (this.nextError) {
      const err = this.nextError;
      this.nextError = null;
      throw err;
    }
    if (this.shouldFail) {
      throw new Error('FakeEmailProvider simulated failure');
    }
    this.sent.push(payload);
  }

  public get sentEmails(): EmailPayload[] {
    return [...this.sent];
  }

  public get lastSent(): EmailPayload | undefined {
    return this.sent[this.sent.length - 1];
  }

  public setFail(fail: boolean): void {
    this.shouldFail = fail;
  }

  public failNext(err?: Error): void {
    this.nextError = err ?? new Error('FakeEmailProvider next-call failure');
  }

  public clear(): void {
    this.sent = [];
    this.shouldFail = false;
    this.nextError = null;
  }
}
