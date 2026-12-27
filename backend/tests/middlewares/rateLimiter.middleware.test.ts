import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import express, { Express } from 'express';
import {
  paymentVerifyLimiter,
  paymentVerifyIpLimiter,
  intentCreateLimiter,
  adminLimiter,
  publicCertLimiter,
  certificateLimiter,
  feedbackLimiter,
  resendVerificationLimiter,
  contactLimiter,
} from '../../src/middlewares/rateLimiter.middleware.js';
import { HTTP_STATUS } from '../../src/constants/index.js';
import { API_ERROR_CODES } from '../../src/utils/ApiError.js';
import type { AuthRequest } from '../../src/types/index.js';

describe('rateLimiter.middleware — product-phase rate limiters (Doc 14 §14.6)', () => {
  let app: Express;
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    app = express();
    app.use(express.json());

    // Test routes
    app.get('/test-verify', paymentVerifyLimiter, (_req, res) => {
      res.json({ success: true, message: 'ok' });
    });

    app.post(
      '/test-intent',
      (req, _res, next) => {
        (req as AuthRequest).user = {
          id: (req.headers['x-user-id'] as string) || 'default-user',
          email: 'test@example.com',
          role: 'member',
        };
        next();
      },
      intentCreateLimiter,
      (_req, res) => {
        res.json({ success: true, message: 'ok' });
      },
    );

    app.get(
      '/test-admin',
      (req, _res, next) => {
        (req as AuthRequest).user = {
          id: (req.headers['x-user-id'] as string) || 'admin-user',
          email: 'admin@example.com',
          role: 'admin',
        };
        next();
      },
      adminLimiter,
      (_req, res) => {
        res.json({ success: true, message: 'ok' });
      },
    );

    app.post('/test-resend', ...resendVerificationLimiter, (_req, res) => {
      res.json({ success: true, message: 'ok' });
    });

    app.get('/test-cert', publicCertLimiter, (_req, res) => {
      res.json({ success: true, message: 'ok' });
    });

    app.post('/test-contact', contactLimiter, (_req, res) => {
      res.json({ success: true, message: 'ok' });
    });

    app.post(
      '/test-feedback',
      (req, _res, next) => {
        (req as AuthRequest).user = {
          id: (req.headers['x-user-id'] as string) || 'feedback-user',
          email: 'fb@example.com',
          role: 'member',
        };
        next();
      },
      feedbackLimiter,
      (_req, res) => {
        res.json({ success: true, message: 'ok' });
      },
    );

    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  describe('paymentVerifyLimiter & paymentVerifyIpLimiter (30 per hour per IP)', () => {
    it('exports paymentVerifyLimiter and paymentVerifyIpLimiter alias', () => {
      expect(paymentVerifyLimiter).toBeDefined();
      expect(paymentVerifyIpLimiter).toBe(paymentVerifyLimiter);
    });

    it('enforces 30 requests per window and returns 429 TOO_MANY_ATTEMPTS on 31st', async () => {
      for (let i = 0; i < 30; i++) {
        const res = await fetch(`${baseUrl}/test-verify`);
        expect(res.status).toBe(200);
      }

      const throttledRes = await fetch(`${baseUrl}/test-verify`);
      expect(throttledRes.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
      const data = (await throttledRes.json()) as { success: boolean; code?: string };
      expect(data.success).toBe(false);
      expect(data.code).toBe(API_ERROR_CODES.TOO_MANY_ATTEMPTS);
    });
  });

  describe('intentCreateLimiter (10 per hour per user)', () => {
    it('exports intentCreateLimiter and limits per user', async () => {
      expect(intentCreateLimiter).toBeDefined();

      for (let i = 0; i < 10; i++) {
        const res = await fetch(`${baseUrl}/test-intent`, {
          method: 'POST',
          headers: { 'x-user-id': 'intent-user-1' },
        });
        expect(res.status).toBe(200);
      }

      const throttled = await fetch(`${baseUrl}/test-intent`, {
        method: 'POST',
        headers: { 'x-user-id': 'intent-user-1' },
      });
      expect(throttled.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
      const data = (await throttled.json()) as { success: boolean; code?: string };
      expect(data.code).toBe(API_ERROR_CODES.TOO_MANY_ATTEMPTS);

      // A different user is unaffected
      const otherUserRes = await fetch(`${baseUrl}/test-intent`, {
        method: 'POST',
        headers: { 'x-user-id': 'intent-user-2' },
      });
      expect(otherUserRes.status).toBe(200);
    });
  });

  describe('adminLimiter (120 per minute per admin)', () => {
    it('exports adminLimiter and allows requests within limit', async () => {
      expect(adminLimiter).toBeDefined();
      const res = await fetch(`${baseUrl}/test-admin`, {
        headers: { 'x-user-id': 'admin-test-1' },
      });
      expect(res.status).toBe(200);
    });
  });

  describe('publicCertLimiter & certificateLimiter (60 per minute per IP)', () => {
    it('exports publicCertLimiter and certificateLimiter alias', async () => {
      expect(publicCertLimiter).toBeDefined();
      expect(certificateLimiter).toBe(publicCertLimiter);
      const res = await fetch(`${baseUrl}/test-cert`);
      expect(res.status).toBe(200);
    });
  });

  describe('resendVerificationLimiter (FR-58)', () => {
    const resend = (email: string) =>
      fetch(`${baseUrl}/test-resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

    it('allows one request per minute for each address and says how long to wait', async () => {
      expect((await resend('one@example.com')).status).toBe(200);
      expect((await resend('two@example.com')).status).toBe(200);

      const throttled = await resend(' ONE@example.com');
      expect(throttled.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
      expect(await throttled.json()).toMatchObject({
        code: API_ERROR_CODES.TOO_MANY_ATTEMPTS,
        message: expect.stringMatching(/^Please wait \d+ seconds/),
      });
    });
  });

  describe('IP-keyed limiters prefer CF-Connecting-IP (H2/L5)', () => {
    const contact = (cfIp: string) =>
      fetch(`${baseUrl}/test-contact`, {
        method: 'POST',
        headers: { 'CF-Connecting-IP': cfIp },
      });

    it('buckets by the CF-Connecting-IP header, not the shared socket IP', async () => {
      // contactLimiter allows 5 per hour. All requests share the same socket IP
      // (127.0.0.1), so if the key were req.ip the second client would also be
      // throttled. Keying off CF-Connecting-IP gives each client its own bucket.
      for (let i = 0; i < 5; i++) {
        expect((await contact('203.0.113.7')).status).toBe(200);
      }
      expect((await contact('203.0.113.7')).status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);

      // A different CF-Connecting-IP is unaffected despite the same socket IP.
      expect((await contact('198.51.100.42')).status).toBe(200);
    });
  });

  describe('feedbackLimiter (10 per hour per user)', () => {
    it('exports feedbackLimiter and limits per user', async () => {
      expect(feedbackLimiter).toBeDefined();

      for (let i = 0; i < 10; i++) {
        const res = await fetch(`${baseUrl}/test-feedback`, {
          method: 'POST',
          headers: { 'x-user-id': 'fb-user-1' },
        });
        expect(res.status).toBe(200);
      }

      const throttled = await fetch(`${baseUrl}/test-feedback`, {
        method: 'POST',
        headers: { 'x-user-id': 'fb-user-1' },
      });
      expect(throttled.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
      const data = (await throttled.json()) as { success: boolean; code?: string };
      expect(data.code).toBe(API_ERROR_CODES.TOO_MANY_ATTEMPTS);
    });
  });
});
