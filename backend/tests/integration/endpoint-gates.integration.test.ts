import 'dotenv/config';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SubscriptionStatus,
  StarterTemplate,
  TicketStatus,
  type PrismaClient,
} from '@prisma/client';
import type { Express } from 'express';
import { encryptGitHubToken } from '../../src/lib/crypto/github-token.js';
import { resetIpRateLimits } from '../helpers/rate-limits.js';

/**
 * Doc 9 §9.3.13 endpoint-gates.integration.test.ts
 *
 * Table-driven test covering every route (EP-01 to EP-34).
 * Expected status when the named precondition is missing (— means not applicable).
 *
 * | Endpoint                                          | No session                         | No paid access | GitHub not connected | No starter repo | Other user's resource |
 * | ------------------------------------------------- | ---------------------------------- | -------------- | -------------------- | --------------- | --------------------- |
 * | EP-01, EP-02, EP-06, EP-07, EP-08, EP-09 (public) | —                                  | —              | —                    | —               | —                     |
 * | EP-03                                             | 401 (no or invalid refresh cookie) | —              | —                    | —               | —                     |
 * | EP-04, EP-05, EP-10, EP-11, EP-12                 | 401                                | —              | —                    | —               | —                     |
 * | EP-13, EP-15, EP-16, EP-17                        | 401                                | —              | —                    | —               | —                     |
 * | EP-14, EP-33 (webhooks)                           | — (bad signature: 401)             | —              | —                    | —               | —                     |
 * | EP-18, EP-20, EP-21                               | 401                                | —              | —                    | —               | —                     |
 * | EP-19 (public, state-validated)                   | —                                  | —              | —                    | —               | —                     |
 * | EP-22                                             | 401                                | —              | 403                  | —               | —                     |
 * | EP-23                                             | 401                                | 402            | 403                  | 409             | —                     |
 * | EP-24, EP-34                                      | 401                                | —              | —                    | —               | —                     |
 * | EP-25, EP-28, EP-29, EP-31                        | 401                                | —              | —                    | —               | 404                   |
 * | EP-26, EP-32                                      | 401                                | 402            | —                    | —               | 404                   |
 * | EP-27, EP-30                                      | 401                                | 402            | 403                  | 409             | 404                   |
 */

if (process.env.DATABASE_URL) {
  process.env.ACCESS_TOKEN_SECRET ??= 'test_access_token_secret_here';
  process.env.REFRESH_TOKEN_SECRET ??= 'test_refresh_token_secret_here';
  process.env.CLIENT_URL ??= 'http://localhost:5173';
  process.env.CHAPA_SECRET_KEY ??= 'test_chapa_secret_key_here';
  process.env.CHAPA_WEBHOOK_SECRET ??= 'test_chapa_webhook_secret_here';
  process.env.CHAPA_RETURN_URL ??= 'http://localhost:5173/billing';
  process.env.GITHUB_CLIENT_ID ??= 'test_github_client_id';
  process.env.GITHUB_CLIENT_SECRET ??= 'test_github_client_secret';
  process.env.GITHUB_CALLBACK_URL ??= 'http://localhost:3000/api/v1/github/callback';
  process.env.GITHUB_TOKEN_ENCRYPTION_KEY ??= 'test_github_token_encryption_key_32b';
  process.env.GEMINI_API_KEY ??= 'test_gemini_api_key_here';
  process.env.GROQ_API_KEY ??= 'test_groq_api_key_here';
  process.env.JOB_SECRET ??= 'ci-job-secret-sentinel-test';
  process.env.NODE_ENV ??= 'test';
}

const describeDb = process.env.DATABASE_URL ? describe : describe.skip;

vi.mock('../../src/integrations/github.js', () => ({
  createBranch: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../src/integrations/gemini.js', () => ({
  generateTicketWording: vi.fn().mockResolvedValue({
    title: 'Test ticket',
    scenario: 'Test scenario',
    category: 'frontend',
    difficulty: 'beginner',
    touchedFiles: ['src/App.tsx'],
    acceptanceCriteria: ['Pass'],
    testChecklist: ['Verify'],
  }),
  generateMentorReply: vi.fn().mockResolvedValue('Mocked mentor guidance'),
}));

export interface EndpointSpec {
  id: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string; // e.g. '/auth/login', '/tickets/:ticketId'
  getPath: (resourceId: string) => string;
  implemented: boolean;
  noSessionExpected?: number; // 401 or undefined for public
  noPaidExpected?: number; // 402 or undefined
  noGitHubExpected?: number; // 403 or undefined
  noRepoExpected?: number; // 409 or undefined
  otherUserExpected?: number; // 404 or undefined
  unverifiedExpected?: number; // 403 (EMAIL_NOT_VERIFIED)
  nonAdminExpected?: number; // 403 (ADMIN_ONLY)
  wrongJobSecretExpected?: number; // 401
  validBody?: (resourceId: string) => unknown;
}

export const ENDPOINT_TABLE: EndpointSpec[] = [
  // EP-01 to EP-10: Auth
  {
    id: 'EP-01',
    method: 'POST',
    path: '/auth/register',
    getPath: () => '/auth/register',
    implemented: true,
  },
  {
    id: 'EP-02',
    method: 'POST',
    path: '/auth/login',
    getPath: () => '/auth/login',
    implemented: true,
  },
  {
    id: 'EP-03',
    method: 'POST',
    path: '/auth/refresh',
    getPath: () => '/auth/refresh',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-04',
    method: 'POST',
    path: '/auth/logout',
    getPath: () => '/auth/logout',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-05',
    method: 'POST',
    path: '/auth/logout-all',
    getPath: () => '/auth/logout-all',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-06',
    method: 'POST',
    path: '/auth/verify-email',
    getPath: () => '/auth/verify-email',
    implemented: true,
  },
  {
    id: 'EP-07',
    method: 'POST',
    path: '/auth/resend-verification',
    getPath: () => '/auth/resend-verification',
    implemented: true,
  },
  {
    id: 'EP-08',
    method: 'POST',
    path: '/auth/forgot-password',
    getPath: () => '/auth/forgot-password',
    implemented: true,
  },
  {
    id: 'EP-09',
    method: 'POST',
    path: '/auth/reset-password',
    getPath: () => '/auth/reset-password',
    implemented: true,
  },
  {
    id: 'EP-10',
    method: 'POST',
    path: '/auth/change-password',
    getPath: () => '/auth/change-password',
    implemented: true,
    noSessionExpected: 401,
  },

  // EP-11 to EP-12: Users
  {
    id: 'EP-11',
    method: 'GET',
    path: '/users/me',
    getPath: () => '/users/me',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-12',
    method: 'PATCH',
    path: '/users/me',
    getPath: () => '/users/me',
    implemented: true,
    noSessionExpected: 401,
    validBody: () => ({ displayName: 'Ada Lovelace' }),
  },

  // EP-13 to EP-17: Subscriptions and Payments
  {
    id: 'EP-13',
    method: 'POST',
    path: '/subscriptions/checkout',
    getPath: () => '/subscriptions/checkout',
    implemented: true,
    noSessionExpected: 401,
    unverifiedExpected: 403,
  },
  {
    id: 'EP-14',
    method: 'POST',
    path: '/webhooks/chapa',
    getPath: () => '/webhooks/chapa',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-15',
    method: 'GET',
    path: '/subscriptions/me',
    getPath: () => '/subscriptions/me',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-16',
    method: 'POST',
    path: '/subscriptions/cancel',
    getPath: () => '/subscriptions/cancel',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-17',
    method: 'GET',
    path: '/payments',
    getPath: () => '/payments',
    implemented: true,
    noSessionExpected: 401,
  },

  // EP-18 to EP-22: GitHub
  {
    id: 'EP-18',
    method: 'GET',
    path: '/github/connect',
    getPath: () => '/github/connect',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    // Public: GitHub redirects the browser here, and the signed OAuth `state` identifies the user.
    id: 'EP-19',
    method: 'GET',
    path: '/github/callback',
    getPath: () => '/github/callback',
    implemented: true,
  },
  {
    id: 'EP-20',
    method: 'GET',
    path: '/github/connection',
    getPath: () => '/github/connection',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-21',
    method: 'DELETE',
    path: '/github/connection',
    getPath: () => '/github/connection',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-22',
    method: 'POST',
    path: '/github/repo',
    getPath: () => '/github/repo',
    implemented: true,
    noSessionExpected: 401,
    noGitHubExpected: 403,
    validBody: () => ({ starterTemplate: 'react' }),
  },

  // EP-23 to EP-27: Tickets
  {
    id: 'EP-23',
    method: 'POST',
    path: '/tickets',
    getPath: () => '/tickets',
    implemented: true,
    noSessionExpected: 401,
    noGitHubExpected: 403,
    noRepoExpected: 409,
    unverifiedExpected: 403,
  },
  {
    id: 'EP-24',
    method: 'GET',
    path: '/tickets/current',
    getPath: () => '/tickets/current',
    implemented: true,
    noSessionExpected: 401,
  },
  {
    id: 'EP-25',
    method: 'GET',
    path: '/tickets/:ticketId',
    getPath: (ticketId) => `/tickets/${ticketId}`,
    implemented: true,
    noSessionExpected: 401,
    otherUserExpected: 404,
  },
  {
    id: 'EP-26',
    method: 'POST',
    path: '/tickets/:ticketId/start',
    getPath: (ticketId) => `/tickets/${ticketId}/start`,
    implemented: true,
    noSessionExpected: 401,
    otherUserExpected: 404,
  },
  {
    id: 'EP-27',
    method: 'POST',
    path: '/tickets/:ticketId/abandon',
    getPath: (ticketId) => `/tickets/${ticketId}/abandon`,
    implemented: true,
    noSessionExpected: 401,
    noGitHubExpected: 403,
    noRepoExpected: 409,
    otherUserExpected: 404,
    validBody: () => ({ reason: 'Cannot reproduce issue' }),
  },

  // EP-28 to EP-29: Mentor
  {
    id: 'EP-28',
    method: 'POST',
    path: '/tickets/:ticketId/mentor/messages',
    getPath: (ticketId) => `/tickets/${ticketId}/mentor/messages`,
    implemented: true,
    noSessionExpected: 401,
    otherUserExpected: 404,
    validBody: () => ({ content: 'Need assistance with this ticket' }),
  },
  {
    id: 'EP-29',
    method: 'GET',
    path: '/tickets/:ticketId/mentor/messages',
    getPath: (ticketId) => `/tickets/${ticketId}/mentor/messages`,
    implemented: true,
    noSessionExpected: 401,
    otherUserExpected: 404,
  },

  // EP-30 to EP-32: Submissions
  {
    id: 'EP-30',
    method: 'POST',
    path: '/tickets/:ticketId/submissions',
    getPath: (ticketId) => `/tickets/${ticketId}/submissions`,
    implemented: true,
    noSessionExpected: 401,
    noGitHubExpected: 403,
    noRepoExpected: 409,
    otherUserExpected: 404,
  },
  {
    id: 'EP-31',
    method: 'GET',
    path: '/tickets/:ticketId/submissions/:attempt',
    getPath: (ticketId) => `/tickets/${ticketId}/submissions/1`,
    implemented: true,
    noSessionExpected: 401,
    otherUserExpected: 404,
  },
  {
    id: 'EP-32',
    method: 'POST',
    path: '/tickets/:ticketId/submissions/:attempt/retry',
    getPath: (ticketId) => `/tickets/${ticketId}/submissions/1/retry`,
    implemented: true,
    noSessionExpected: 401,
    otherUserExpected: 404,
  },

  // EP-33: Webhook
  {
    id: 'EP-33',
    method: 'POST',
    path: '/webhooks/github',
    getPath: () => '/webhooks/github',
    implemented: true,
    noSessionExpected: 401,
  },

  // EP-34: Profile
  {
    id: 'EP-34',
    method: 'GET',
    path: '/profile',
    getPath: () => '/profile',
    implemented: true,
    noSessionExpected: 401,
  },

  // EP-34b: Submissions list (from earlier phase)
  {
    id: 'EP-34b',
    method: 'GET',
    path: '/submissions',
    getPath: () => '/submissions',
    implemented: true,
    noSessionExpected: 401,
  },

  // =========================================================================
  // Product Phase Endpoints (Doc 14 §14.7, EP-35 to EP-59, PB-040)
  // =========================================================================

  // EP-35: payment configuration / options info
  {
    id: 'EP-35',
    method: 'GET',
    path: '/payments/info',
    getPath: () => '/payments/info',
    implemented: true,
    noSessionExpected: 401,
  },
  // EP-36: create payment intent (requires verified email)
  {
    id: 'EP-36',
    method: 'POST',
    path: '/payments/intents',
    getPath: () => '/payments/intents',
    implemented: true,
    noSessionExpected: 401,
    unverifiedExpected: 403,
    validBody: () => ({ method: 'cbe' }),
  },
  // EP-37: verify manual payment intent (requires verified email + ownership)
  {
    id: 'EP-37',
    method: 'POST',
    path: '/payments/intents/:intentId/verify',
    getPath: (intentId) => `/payments/intents/${intentId}/verify`,
    implemented: true,
    noSessionExpected: 401,
    unverifiedExpected: 403,
    otherUserExpected: 404,
    validBody: () => ({ reference: 'CBE12345678' }),
  },
  // EP-38: current open payment intent
  {
    id: 'EP-38',
    method: 'GET',
    path: '/payments/intents/current',
    getPath: () => '/payments/intents/current',
    implemented: true,
    noSessionExpected: 401,
  },
  // EP-39: receipt upload (Could - only when built)
  {
    id: 'EP-39',
    method: 'POST',
    path: '/payments/intents/:intentId/receipt',
    getPath: (intentId) => `/payments/intents/${intentId}/receipt`,
    implemented: false,
    noSessionExpected: 401,
    unverifiedExpected: 403,
  },
  // EP-40: admin overview (admin only)
  {
    id: 'EP-40',
    method: 'GET',
    path: '/admin/overview',
    getPath: () => '/admin/overview',
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
  },
  // EP-41: admin payments list (admin only)
  {
    id: 'EP-41',
    method: 'GET',
    path: '/admin/payments',
    getPath: () => '/admin/payments',
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
  },
  // EP-42: admin payment detail (admin only)
  {
    id: 'EP-42',
    method: 'GET',
    path: '/admin/payments/:paymentId',
    getPath: (id) => `/admin/payments/${id}`,
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
  },
  // EP-43: admin payment approve (admin only)
  {
    id: 'EP-43',
    method: 'POST',
    path: '/admin/payments/:paymentId/approve',
    getPath: (id) => `/admin/payments/${id}/approve`,
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
    validBody: () => ({ note: 'Approve' }),
  },
  // EP-44: admin payment reject (admin only)
  {
    id: 'EP-44',
    method: 'POST',
    path: '/admin/payments/:paymentId/reject',
    getPath: (id) => `/admin/payments/${id}/reject`,
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
    validBody: () => ({ reason: 'Not found' }),
  },
  // EP-45: admin users list (admin only)
  {
    id: 'EP-45',
    method: 'GET',
    path: '/admin/users',
    getPath: () => '/admin/users',
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
  },
  // EP-46: admin user detail (admin only)
  {
    id: 'EP-46',
    method: 'GET',
    path: '/admin/users/:userId',
    getPath: (id) => `/admin/users/${id}`,
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
  },
  // EP-47: admin disable user (admin only)
  {
    id: 'EP-47',
    method: 'POST',
    path: '/admin/users/:userId/disable',
    getPath: (id) => `/admin/users/${id}/disable`,
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
    validBody: () => ({ reason: 'Terms' }),
  },
  // EP-48: admin enable user (admin only)
  {
    id: 'EP-48',
    method: 'POST',
    path: '/admin/users/:userId/enable',
    getPath: (id) => `/admin/users/${id}/enable`,
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
  },
  // EP-49: admin revoke certificate (admin only)
  {
    id: 'EP-49',
    method: 'POST',
    path: '/admin/certificates/:certificateId/revoke',
    getPath: (id) => `/admin/certificates/${id}/revoke`,
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
    validBody: () => ({ reason: 'Revoke' }),
  },
  // EP-50: admin audit log (admin only)
  {
    id: 'EP-50',
    method: 'GET',
    path: '/admin/audit-log',
    getPath: () => '/admin/audit-log',
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
  },
  // EP-51: certificate eligibility
  {
    id: 'EP-51',
    method: 'GET',
    path: '/certificates/eligibility',
    getPath: () => '/certificates/eligibility',
    implemented: true,
    noSessionExpected: 401,
  },
  // EP-52: claim certificate (requires verified email)
  {
    id: 'EP-52',
    method: 'POST',
    path: '/certificates',
    getPath: () => '/certificates',
    implemented: true,
    noSessionExpected: 401,
    unverifiedExpected: 403,
    validBody: () => ({ displayName: 'Jane Doe' }),
  },
  // EP-53: get my certificate
  {
    id: 'EP-53',
    method: 'GET',
    path: '/certificates/me',
    getPath: () => '/certificates/me',
    implemented: true,
    noSessionExpected: 401,
  },
  // EP-54: public certificate (publicly accessible)
  {
    id: 'EP-54',
    method: 'GET',
    path: '/public/certificates/:publicId',
    getPath: (id) => `/public/certificates/${id}`,
    implemented: true,
  },
  // EP-55: submit feedback
  {
    id: 'EP-55',
    method: 'POST',
    path: '/feedback',
    getPath: () => '/feedback',
    implemented: true,
    noSessionExpected: 401,
    validBody: () => ({ message: 'Great job!' }),
  },
  // EP-56: renewal reminders internal job
  {
    id: 'EP-56',
    method: 'POST',
    path: '/internal/jobs/renewal-reminders',
    getPath: () => '/internal/jobs/renewal-reminders',
    implemented: true,
    wrongJobSecretExpected: 401,
  },
  // EP-57: admin feedback list (admin only)
  {
    id: 'EP-57',
    method: 'GET',
    path: '/admin/feedback',
    getPath: () => '/admin/feedback',
    implemented: true,
    noSessionExpected: 401,
    nonAdminExpected: 403,
  },
  // EP-58: data cleanup internal job
  {
    id: 'EP-58',
    method: 'POST',
    path: '/internal/jobs/cleanup',
    getPath: () => '/internal/jobs/cleanup',
    implemented: true,
    wrongJobSecretExpected: 401,
  },
  // EP-59: accept terms
  {
    id: 'EP-59',
    method: 'POST',
    path: '/users/me/accept-terms',
    getPath: () => '/users/me/accept-terms',
    implemented: true,
    noSessionExpected: 401,
    validBody: () => ({ version: '2026-11-01' }),
  },
];

describeDb('Doc 9 §9.3.13 endpoint-gates table-driven test', () => {
  let app: Express;
  let prisma: PrismaClient;
  let generateAccessToken: (payload: { id: string; role: string }) => string;
  let server: http.Server | undefined;
  let baseUrl: string;
  let dbAvailable = false;

  beforeAll(async () => {
    ({ default: app } = await import('../../src/app.js'));
    ({ prisma } = await import('../../src/config/db.js'));
    ({ generateAccessToken } = await import('../../src/utils/jwt.js'));
    // The Chapa routes answer 404 while Chapa is off, which would hide the gates under test.
    const { env } = await import('../../src/config/env.js');
    env.PAYMENT_CHAPA_ENABLED = true;

    try {
      await prisma.$queryRaw`SELECT 1`;
      dbAvailable = true;
    } catch {
      dbAvailable = false;
      return;
    }

    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;

    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        "Evaluation",
        "Submission",
        "MentorMessage",
        "Ticket",
        "Payment",
        "Subscription",
        "StarterRepo",
        "GitHubConnection",
        "EmailVerificationToken",
        "PasswordResetToken",
        "RefreshToken",
        "User"
      CASCADE
    `);
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => (err ? reject(err) : resolve()));
      });
    }
    if (prisma && dbAvailable) {
      try {
        await prisma.$executeRawUnsafe(`
          TRUNCATE TABLE
            "Evaluation",
            "Submission",
            "MentorMessage",
            "Ticket",
            "Payment",
            "Subscription",
            "StarterRepo",
            "GitHubConnection",
            "EmailVerificationToken",
            "PasswordResetToken",
            "RefreshToken",
            "User"
          CASCADE
        `);
      } catch {
        // Cleanup best effort
      }
      await prisma.$disconnect();
    }
  });

  beforeEach(async (ctx) => {
    if (!dbAvailable) {
      ctx.skip();
    }
    // Every request here comes from loopback, so IP-keyed limits would mask the gate under test.
    await resetIpRateLimits();
  });

  function authCookie(userId: string, role = 'user') {
    const token = generateAccessToken({ id: userId, role });
    return `accessToken=${token}`;
  }

  async function api(
    method: string,
    path: string,
    opts: {
      userId?: string;
      role?: string;
      body?: unknown;
      headers?: Record<string, string>;
    } = {},
  ) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...opts.headers,
    };
    if (opts.userId) {
      headers.Cookie = authCookie(opts.userId, opts.role ?? 'user');
    }
    const res = await fetch(`${baseUrl}/api/v1${path}`, {
      method,
      headers,
      redirect: 'manual',
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    let json: {
      statusCode?: number;
      success?: boolean;
      message?: string;
      data?: unknown;
      code?: string;
    } | null = null;
    try {
      json = (await res.json()) as {
        statusCode?: number;
        success?: boolean;
        message?: string;
        data?: unknown;
        code?: string;
      };
    } catch {
      // Non-JSON or empty
    }
    return { status: res.status, json, headers: res.headers };
  }

  async function createUser(
    email = `${randomUUID()}@example.com`,
    role = 'user',
    verified = true,
  ) {
    return prisma.user.create({
      data: {
        email,
        passwordHash: 'hash',
        role,
        emailVerifiedAt: verified ? new Date() : null,
      },
    });
  }

  async function createFullyProvisionedUser(role = 'user', verified = true) {
    const user = await createUser(`${randomUUID()}@example.com`, role, verified);
    await prisma.subscription.create({
      data: {
        userId: user.id,
        status: SubscriptionStatus.active,
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.gitHubConnection.create({
      data: {
        userId: user.id,
        githubUserId: `gh-${user.id}`,
        githubLogin: 'octocat',
        accessTokenEncrypted: encryptGitHubToken('enc-token'),
        scope: 'repo',
      },
    });
    await prisma.starterRepo.create({
      data: {
        userId: user.id,
        starterTemplate: StarterTemplate.react,
        githubRepoId: `repo-${user.id}`,
        fullName: 'octocat/starter',
        defaultBranch: 'main',
      },
    });
    return user;
  }

  async function createTicketForUser(userId: string, status: TicketStatus = TicketStatus.assigned) {
    return prisma.ticket.create({
      data: {
        userId,
        templateKey: 'react/react-add-button',
        status,
        content: {
          title: 'Add a button',
          scenario: 'Add a primary button',
          category: 'frontend',
          difficulty: 'beginner',
          touchedFiles: ['src/App.tsx'],
          acceptanceCriteria: ['Button renders'],
          testChecklist: ['Click works'],
        },
      },
    });
  }

  describe('Route resolution and registration under /api/v1', () => {
    const implementedEndpoints = ENDPOINT_TABLE.filter((e) => e.implemented);

    for (const ep of implementedEndpoints) {
      it(`${ep.id} (${ep.method} ${ep.path}) resolves under /api/v1 and does not throw 404 Route Not Found`, async () => {
        const dummyResourceId = randomUUID();
        const subPath = ep.getPath(dummyResourceId);
        const { status, json } = await api(ep.method, subPath, {
          body: ep.validBody ? ep.validBody(dummyResourceId) : undefined,
        });

        // If the route was unregistered or path was misspelled, Express returns 404 with message 'Route METHOD /path not found'
        if (status === 404 && json?.message?.includes('not found')) {
          expect(json.message).not.toContain(`Route ${ep.method}`);
        }
      });
    }
  });

  describe('No session gate (missing or invalid auth cookie)', () => {
    const implementedEndpoints = ENDPOINT_TABLE.filter(
      (e) => e.implemented && e.wrongJobSecretExpected !== 401,
    );

    for (const ep of implementedEndpoints) {
      if (ep.noSessionExpected === 401) {
        it(`${ep.id} (${ep.method} ${ep.path}) returns 401 without session`, async () => {
          const dummyResourceId = randomUUID();
          const { status } = await api(ep.method, ep.getPath(dummyResourceId), {
            body: ep.validBody ? ep.validBody(dummyResourceId) : undefined,
          });
          expect(status).toBe(401);
        });
      } else {
        it(`${ep.id} (${ep.method} ${ep.path}) is public and does not return 401`, async () => {
          const dummyResourceId = randomUUID();
          const { status } = await api(ep.method, ep.getPath(dummyResourceId));
          expect(status).not.toBe(401);
        });
      }
    }
  });

  const paidGated = ENDPOINT_TABLE.filter((e) => e.implemented && e.noPaidExpected === 402);

  describe.skipIf(paidGated.length === 0)('No paid access gate (authenticated user without active subscription)', () => {
    for (const ep of paidGated) {
      it(`${ep.id} (${ep.method} ${ep.path}) returns 402 when user has no paid access`, async () => {
        const user = await createUser(); // Has no subscription
        const ticket = await createTicketForUser(user.id);
        const body = ep.validBody ? ep.validBody(ticket.id) : undefined;

        const { status } = await api(ep.method, ep.getPath(ticket.id), {
          userId: user.id,
          body,
        });
        expect(status).toBe(402);
      });
    }
  });

  describe('GitHub not connected gate (authenticated + paid, but no GitHub connection)', () => {
    const githubGated = ENDPOINT_TABLE.filter((e) => e.implemented && e.noGitHubExpected === 403);

    for (const ep of githubGated) {
      it(`${ep.id} (${ep.method} ${ep.path}) returns 403 when GitHub is not connected`, async () => {
        const user = await createUser();
        await prisma.subscription.create({
          data: {
            userId: user.id,
            status: SubscriptionStatus.active,
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });
        // No GitHubConnection seeded
        const ticket = await createTicketForUser(user.id);
        const body = ep.validBody ? ep.validBody(ticket.id) : undefined;

        const { status } = await api(ep.method, ep.getPath(ticket.id), {
          userId: user.id,
          body,
        });
        expect(status).toBe(403);
      });
    }
  });

  describe('No starter repo gate (authenticated + paid + github, but no starter repo)', () => {
    const repoGated = ENDPOINT_TABLE.filter((e) => e.implemented && e.noRepoExpected === 409);

    for (const ep of repoGated) {
      it(`${ep.id} (${ep.method} ${ep.path}) returns 409 when starter repo is missing`, async () => {
        const user = await createUser();
        await prisma.subscription.create({
          data: {
            userId: user.id,
            status: SubscriptionStatus.active,
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });
        await prisma.gitHubConnection.create({
          data: {
            userId: user.id,
            githubUserId: `gh-${user.id}`,
            githubLogin: 'octocat',
            accessTokenEncrypted: encryptGitHubToken('enc-token'),
            scope: 'repo',
          },
        });
        // No StarterRepo seeded
        const ticket = await createTicketForUser(user.id);
        const body = ep.validBody ? ep.validBody(ticket.id) : undefined;

        const { status } = await api(ep.method, ep.getPath(ticket.id), {
          userId: user.id,
          body,
        });
        expect(status).toBe(409);
      });
    }
  });

  // =========================================================================
  // Product Phase Gates (PB-040, Doc 14 §14.7, TC-17, TC-65, TC-73)
  // =========================================================================

  describe('Unverified email gate (unverified user returns 403 EMAIL_NOT_VERIFIED - TC-17, TC-133, FR-57)', () => {
    const unverifiedGated = ENDPOINT_TABLE.filter(
      (e) => e.implemented && e.unverifiedExpected === 403,
    );

    for (const ep of unverifiedGated) {
      it(`${ep.id} (${ep.method} ${ep.path}) returns 403 EMAIL_NOT_VERIFIED when user email is unverified`, async () => {
        const user = await createFullyProvisionedUser('user', false); // unverified user
        const dummyId = randomUUID();
        const body = ep.validBody ? ep.validBody(dummyId) : undefined;

        const { status, json } = await api(ep.method, ep.getPath(dummyId), {
          userId: user.id,
          body,
        });

        expect(status).toBe(403);
        expect(json?.code).toBe('EMAIL_NOT_VERIFIED');
      });
    }
  });

  describe('Admin-only gate (non-admin returns 403 ADMIN_ONLY - TC-73, FR-75)', () => {
    const adminGated = ENDPOINT_TABLE.filter(
      (e) => e.implemented && e.nonAdminExpected === 403,
    );

    for (const ep of adminGated) {
      it(`${ep.id} (${ep.method} ${ep.path}) returns 403 ADMIN_ONLY when called by non-admin user`, async () => {
        const user = await createUser(`${randomUUID()}@example.com`, 'user', true);
        const dummyId = randomUUID();
        const body = ep.validBody ? ep.validBody(dummyId) : undefined;

        const { status, json } = await api(ep.method, ep.getPath(dummyId), {
          userId: user.id,
          role: 'user',
          body,
        });

        expect(status).toBe(403);
        expect(json?.code).toBe('ADMIN_ONLY');
      });

      it(`${ep.id} (${ep.method} ${ep.path}) permits admin user access (does not return 403 ADMIN_ONLY)`, async () => {
        const admin = await createUser(`${randomUUID()}@example.com`, 'admin', true);
        const dummyId = randomUUID();
        const body = ep.validBody ? ep.validBody(dummyId) : undefined;

        const { status, json } = await api(ep.method, ep.getPath(dummyId), {
          userId: admin.id,
          role: 'admin',
          body,
        });

        expect(status).not.toBe(403);
        if (json?.code) {
          expect(json.code).not.toBe('ADMIN_ONLY');
        }
      });
    }
  });

  describe('Job secret gate (wrong or missing secret returns 401 - TC-65, FR-72)', () => {
    const jobGated = ENDPOINT_TABLE.filter(
      (e) => e.implemented && e.wrongJobSecretExpected === 401,
    );

    for (const ep of jobGated) {
      it(`${ep.id} (${ep.method} ${ep.path}) returns 401 without x-job-secret header`, async () => {
        const dummyId = randomUUID();
        const { status } = await api(ep.method, ep.getPath(dummyId));
        expect(status).toBe(401);
      });

      it(`${ep.id} (${ep.method} ${ep.path}) returns 401 with wrong x-job-secret header`, async () => {
        const dummyId = randomUUID();
        const { status } = await api(ep.method, ep.getPath(dummyId), {
          headers: { 'x-job-secret': 'wrong-job-secret-sentinel' },
        });
        expect(status).toBe(401);
      });

      it(`${ep.id} (${ep.method} ${ep.path}) returns 200 with correct x-job-secret header`, async () => {
        const { env } = await import('../../src/config/env.js');
        const dummyId = randomUUID();
        const { status } = await api(ep.method, ep.getPath(dummyId), {
          headers: { 'x-job-secret': env.JOB_SECRET || 'ci-job-secret-sentinel-test' },
        });
        expect(status).toBe(200);
      });
    }
  });

  describe("Other user's resource gate (ownership 404 check)", () => {
    const ownershipGated = ENDPOINT_TABLE.filter(
      (e) => e.implemented && e.otherUserExpected === 404,
    );

    for (const ep of ownershipGated) {
      it(`${ep.id} (${ep.method} ${ep.path}) returns 404 when accessing another user's resource`, async () => {
        const userA = await createFullyProvisionedUser();
        const userB = await createFullyProvisionedUser();

        let resourceId = randomUUID();
        if (ep.id === 'EP-37') {
          const payment = await prisma.payment.create({
            data: {
              userId: userA.id,
              amount: 450.0,
              currency: 'ETB',
              status: 'pending',
              provider: 'manual_cbe',
              intentCode: `T-${randomUUID().slice(0, 8)}`,
              expiresAt: new Date(Date.now() + 60 * 60 * 1000),
            },
          });
          resourceId = payment.id;
        } else {
          const ticketOfUserA = await createTicketForUser(userA.id);
          resourceId = ticketOfUserA.id;
        }

        const body = ep.validBody ? ep.validBody(resourceId) : undefined;

        // User B tries to access User A's resource
        const { status } = await api(ep.method, ep.getPath(resourceId), {
          userId: userB.id,
          body,
        });
        expect(status).toBe(404);
      });
    }
  });
});
