import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { recordEmailLog, getEmailCountsToday } from '../../src/services/email-log.service.js';
import { prisma } from '../../src/config/db.js';
import logger from '../../src/utils/logger.js';

describe('email-log.service (PB-014, TC-13, TC-23, FR-59)', () => {
  let loggerWarnSpy: ReturnType<typeof vi.spyOn>;
  let loggerErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    loggerWarnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);
    loggerErrorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
  });

  afterEach(() => {
    loggerWarnSpy.mockRestore();
    loggerErrorSpy.mockRestore();
  });

  describe('recordEmailLog', () => {
    it('creates an EmailLog row with type, provider, status, providerMessageId and errorCode', async () => {
      const createSpy = vi.fn().mockResolvedValue({ id: 'log-1' });
      (prisma as any).emailLog = { create: createSpy };

      await recordEmailLog({
        userId: 'user-123',
        type: 'verification',
        provider: 'mailjet',
        status: 'sent',
        providerMessageId: 'msg-999',
      });

      expect(createSpy).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-123',
          type: 'verification',
          provider: 'mailjet',
          status: 'sent',
          providerMessageId: 'msg-999',
        }),
      });
    });

    it('creates an EmailLog row on failure with errorCode without throwing', async () => {
      const createSpy = vi.fn().mockResolvedValue({ id: 'log-2' });
      (prisma as any).emailLog = { create: createSpy };

      await recordEmailLog({
        userId: 'user-123',
        type: 'password_reset',
        provider: 'mailjet',
        status: 'failed',
        errorCode: 'mj-401',
      });

      expect(createSpy).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-123',
          type: 'password_reset',
          provider: 'mailjet',
          status: 'failed',
          errorCode: 'mj-401',
        }),
      });
    });

    it('does not throw when prisma.emailLog.create rejects', async () => {
      const createSpy = vi.fn().mockRejectedValue(new Error('DB connection closed'));
      (prisma as any).emailLog = { create: createSpy };

      await expect(
        recordEmailLog({
          type: 'verification',
          provider: 'mailjet',
          status: 'sent',
        }),
      ).resolves.not.toThrow();

      expect(loggerErrorSpy).toHaveBeenCalled();
    });

    it('never persists email body, subject or tokens in EmailLog data', async () => {
      const createSpy = vi.fn().mockResolvedValue({ id: 'log-3' });
      (prisma as any).emailLog = { create: createSpy };

      const input: any = {
        userId: 'user-456',
        type: 'verification',
        provider: 'mailjet',
        status: 'sent',
        body: 'Secret body with token=xyz',
        token: 'secret-token',
        subject: 'Secret Subject',
      };

      await recordEmailLog(input);

      const payload = createSpy.mock.calls[0][0].data;
      expect(payload).not.toHaveProperty('body');
      expect(payload).not.toHaveProperty('token');
      expect(payload).not.toHaveProperty('subject');
    });
  });

  describe('getEmailCountsToday', () => {
    it('returns counts of sent and failed emails today and softLimit', async () => {
      const countSpy = vi.fn().mockImplementation(({ where }) => {
        if (where?.status === 'sent') return Promise.resolve(42);
        if (where?.status === 'failed') return Promise.resolve(3);
        return Promise.resolve(0);
      });
      (prisma as any).emailLog = { ...(prisma as any).emailLog, count: countSpy };

      const summary = await getEmailCountsToday();

      expect(summary).toEqual({
        sent: 42,
        failed: 3,
        softLimit: 180,
      });
      expect(loggerWarnSpy).not.toHaveBeenCalled();
    });

    it('TC-23: warns in logs when sent emails reach or exceed EMAIL_DAILY_SOFT_LIMIT (180)', async () => {
      const countSpy = vi.fn().mockImplementation(({ where }) => {
        if (where?.status === 'sent') return Promise.resolve(180);
        if (where?.status === 'failed') return Promise.resolve(5);
        return Promise.resolve(0);
      });
      (prisma as any).emailLog = { ...(prisma as any).emailLog, count: countSpy };

      const summary = await getEmailCountsToday();

      expect(summary.sent).toBe(180);
      expect(loggerWarnSpy).toHaveBeenCalledWith(
        expect.objectContaining({ sent: 180, softLimit: 180 }),
        expect.stringMatching(/soft limit/i),
      );
    });

    it('returns fallback counts gracefully if database query fails', async () => {
      const countSpy = vi.fn().mockRejectedValue(new Error('DB unavailable'));
      (prisma as any).emailLog = { ...(prisma as any).emailLog, count: countSpy };

      const summary = await getEmailCountsToday();

      expect(summary).toEqual({
        sent: 0,
        failed: 0,
        softLimit: 180,
      });
      expect(loggerErrorSpy).toHaveBeenCalled();
    });
  });
});
