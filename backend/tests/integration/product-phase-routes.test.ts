import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';

const validVerifiedUser = {
  id: 'user-uuid-1',
  email: 'verified@example.com',
  role: 'user',
  name: 'Verified User',
  emailVerifiedAt: new Date(),
  createdAt: new Date(),
  disabledAt: null,
};

const unverifiedUser = {
  id: 'user-uuid-2',
  email: 'unverified@example.com',
  role: 'user',
  name: 'Unverified User',
  emailVerifiedAt: null,
  createdAt: new Date(),
  disabledAt: null,
};

const adminUser = {
  id: 'admin-uuid-1',
  email: 'admin@example.com',
  role: 'admin',
  name: 'Admin User',
  emailVerifiedAt: new Date(),
  createdAt: new Date(),
  disabledAt: null,
};

type MockUser = typeof validVerifiedUser;

const mockUsers = new Map<string, MockUser>([
  [validVerifiedUser.id, validVerifiedUser],
  [unverifiedUser.id, unverifiedUser],
  [adminUser.id, adminUser],
]);

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn().mockImplementation(({ where }: { where: { id: string } }) => {
        return Promise.resolve(mockUsers.get(where.id) ?? null);
      }),
      update: vi.fn().mockImplementation(({ where, data }: { where: { id: string }; data: Partial<MockUser> }) => {
        const u = mockUsers.get(where.id) ?? validVerifiedUser;
        return Promise.resolve({ ...u, ...data });
      }),
    },
    certificate: { findUnique: vi.fn().mockResolvedValue(null) },
  },
}));

// This suite has no database. The jobs themselves are tested in jobs.integration.test.ts.
vi.mock('../../src/services/subscription-renewal.service.js', () => ({
  sendRenewalReminders: vi.fn().mockResolvedValue({ sent: 0, skipped: 0, failed: 0 }),
}));
vi.mock('../../src/services/admin-overview.service.js', () => ({
  getAdminOverview: vi.fn().mockResolvedValue({}),
}));
vi.mock('../../src/services/cleanup.service.js', () => ({
  runRetentionCleanup: vi.fn().mockResolvedValue({ deleted: {} }),
}));

const { default: app } = await import('../../src/app.js');
const { env } = await import('../../src/config/env.js');

const TEST_JOB_SECRET = 'test_secret_for_job_endpoints_123';
(env as unknown as Record<string, string>).JOB_SECRET = TEST_JOB_SECRET;

describe('Product Phase Route Wiring & Access Levels (Doc 14 §14.7, Sub-issue #394)', () => {
  let server: http.Server;
  let baseUrl: string;

  function createAuthCookie(user: { id: string; email: string; role: string }): string {
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      env.ACCESS_TOKEN_SECRET,
      { expiresIn: '15m' },
    );
    return `accessToken=${token}`;
  }

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          baseUrl = `http://127.0.0.1:${address.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      if (server) {
        server.close(() => resolve());
      } else {
        resolve();
      }
    });
  });

  describe('Guest routes removal (TC-01, TC-02, FR-54)', () => {
    it('GET /api/v1/auth/guest returns 404', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/guest`);
      expect(res.status).toBe(404);
    });

    it('POST /api/v1/auth/guest returns 404', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/guest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      expect(res.status).toBe(404);
    });
  });

  describe('Payment routes access levels (EP-35–EP-38)', () => {
    it('GET /api/v1/payments/info requires auth (401 without cookie)', async () => {
      const res = await fetch(`${baseUrl}/api/v1/payments/info`);
      expect(res.status).toBe(401);
    });

    it('POST /api/v1/payments/intents requires auth and verified email', async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/payments/intents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: 'cbe' }),
      });
      expect(unauth.status).toBe(401);

      const unverifiedRes = await fetch(`${baseUrl}/api/v1/payments/intents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: createAuthCookie(unverifiedUser),
        },
        body: JSON.stringify({ method: 'cbe' }),
      });
      expect(unverifiedRes.status).toBe(403);
      const body = (await unverifiedRes.json()) as { code: string };
      expect(body.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('POST /api/v1/payments/intents/:intentId/verify requires auth', async () => {
      const res = await fetch(`${baseUrl}/api/v1/payments/intents/intent-123/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: 'REF123456' }),
      });
      expect(res.status).toBe(401);
    });

    it('GET /api/v1/payments/intents/current requires auth', async () => {
      const res = await fetch(`${baseUrl}/api/v1/payments/intents/current`);
      expect(res.status).toBe(401);
    });
  });

  describe('Admin routes access levels (EP-40–EP-50, EP-57)', () => {
    it('GET /api/v1/admin/overview requires auth and admin role', async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/admin/overview`);
      expect(unauth.status).toBe(401);

      const nonAdmin = await fetch(`${baseUrl}/api/v1/admin/overview`, {
        headers: { Cookie: createAuthCookie(validVerifiedUser) },
      });
      expect(nonAdmin.status).toBe(403);

      const admin = await fetch(`${baseUrl}/api/v1/admin/overview`, {
        headers: { Cookie: createAuthCookie(adminUser) },
      });
      expect(admin.status).toBe(200);
    });

    it('admin write endpoints require admin role', async () => {
      const userCookie = createAuthCookie(validVerifiedUser);
      const approveRes = await fetch(`${baseUrl}/api/v1/admin/payments/pay-1/approve`, {
        method: 'POST',
        headers: { Cookie: userCookie, 'Content-Type': 'application/json' },
      });
      expect(approveRes.status).toBe(403);

      const disableRes = await fetch(`${baseUrl}/api/v1/admin/users/user-1/disable`, {
        method: 'POST',
        headers: { Cookie: userCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Abuse' }),
      });
      expect(disableRes.status).toBe(403);
    });
  });

  describe('Certificate routes access levels (EP-51–EP-54)', () => {
    it('GET /api/v1/certificates/eligibility requires auth', async () => {
      const res = await fetch(`${baseUrl}/api/v1/certificates/eligibility`);
      expect(res.status).toBe(401);
    });

    it('POST /api/v1/certificates requires auth and verified email', async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/certificates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: 'John Doe' }),
      });
      expect(unauth.status).toBe(401);

      const unverifiedRes = await fetch(`${baseUrl}/api/v1/certificates`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: createAuthCookie(unverifiedUser),
        },
        body: JSON.stringify({ displayName: 'John Doe' }),
      });
      expect(unverifiedRes.status).toBe(403);
      const body = (await unverifiedRes.json()) as { code: string };
      expect(body.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('GET /api/v1/certificates/me requires auth', async () => {
      const res = await fetch(`${baseUrl}/api/v1/certificates/me`);
      expect(res.status).toBe(401);
    });

    it('GET /api/v1/public/certificates/:publicId is public with no-store and noindex headers', async () => {
      const res = await fetch(`${baseUrl}/api/v1/public/certificates/sample-pub-id`);
      // The database mock has no certificates. The 200 answer is in certificates.integration.test.ts.
      expect(res.status).toBe(404);
      expect(res.headers.get('cache-control') || '').toContain('no-store');
      expect(res.headers.get('x-robots-tag') || '').toContain('noindex');
    });
  });

  describe('Feedback route access levels (EP-55)', () => {
    it('POST /api/v1/feedback requires auth', async () => {
      const res = await fetch(`${baseUrl}/api/v1/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Great job!' }),
      });
      expect(res.status).toBe(401);
    });
  });

  describe('Internal jobs route access levels (EP-56, EP-58)', () => {
    it('POST /api/v1/internal/jobs/renewal-reminders requires x-job-secret header', async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/internal/jobs/renewal-reminders`, {
        method: 'POST',
      });
      expect(unauth.status).toBe(401);

      const badSecret = await fetch(`${baseUrl}/api/v1/internal/jobs/renewal-reminders`, {
        method: 'POST',
        headers: { 'x-job-secret': 'wrong-secret' },
      });
      expect(badSecret.status).toBe(401);

      const valid = await fetch(`${baseUrl}/api/v1/internal/jobs/renewal-reminders`, {
        method: 'POST',
        headers: { 'x-job-secret': TEST_JOB_SECRET },
      });
      expect(valid.status).toBe(200);
    });

    it('POST /api/v1/internal/jobs/cleanup requires x-job-secret header', async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/internal/jobs/cleanup`, {
        method: 'POST',
      });
      expect(unauth.status).toBe(401);

      const valid = await fetch(`${baseUrl}/api/v1/internal/jobs/cleanup`, {
        method: 'POST',
        headers: { 'x-job-secret': TEST_JOB_SECRET },
      });
      expect(valid.status).toBe(200);
    });
  });

  describe('Accept terms route (EP-59, TC-11)', () => {
    it('POST /api/v1/users/me/accept-terms requires auth and valid version', async () => {
      const unauth = await fetch(`${baseUrl}/api/v1/users/me/accept-terms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: env.TERMS_VERSION }),
      });
      expect(unauth.status).toBe(401);

      const wrongVersion = await fetch(`${baseUrl}/api/v1/users/me/accept-terms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: createAuthCookie(validVerifiedUser),
        },
        body: JSON.stringify({ version: 'wrong-version' }),
      });
      expect(wrongVersion.status).toBe(400);

      const valid = await fetch(`${baseUrl}/api/v1/users/me/accept-terms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: createAuthCookie(validVerifiedUser),
        },
        body: JSON.stringify({ version: env.TERMS_VERSION }),
      });
      expect(valid.status).toBe(200);
    });
  });
});
