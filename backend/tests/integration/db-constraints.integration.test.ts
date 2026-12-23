import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  PaymentStatus,
  Prisma,
  PrismaClient,
  StarterTemplate,
  SubmissionStatus,
  SubscriptionStatus,
  TicketStatus,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { encryptGitHubToken } from '../../src/lib/crypto/github-token.js';

/**
 * Doc 9 §9.3.7 — proves hand-written SQL (DR-01–DR-04) and related DB rules.
 * Needs a migrated Postgres. Skips when DATABASE_URL is unset; CI provisions
 * PostgreSQL and runs migrations before the integration suite.
 */

const databaseUrl = process.env.DATABASE_URL;
let dbAvailable = false;
if (databaseUrl) {
  try {
    const probe = new Pool({ connectionString: databaseUrl });
    await probe.query('SELECT 1');
    await probe.end();
    dbAvailable = true;
  } catch {
    dbAvailable = false;
  }
}
const describeDb = dbAvailable ? describe : describe.skip;

function createPrisma(): PrismaClient {
  const pool = new Pool({ connectionString: databaseUrl });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

async function isConstraintRejection(promise: Promise<unknown>): Promise<boolean> {
  try {
    await promise;
    return false;
  } catch (err) {
    return (
      err instanceof Prisma.PrismaClientKnownRequestError ||
      (err instanceof Error &&
        (/unique|check|restrict|foreign key|invalid input value/i.test(err.message) ||
          'code' in err))
    );
  }
}

describeDb('db-constraints (Doc 9 §9.3.7)', () => {
  const prisma = createPrisma();
  let dbAvailable = false;

  beforeAll(async () => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbAvailable = true;
    } catch {
      dbAvailable = false;
    }
  });

  beforeEach(async (ctx) => {
    if (!dbAvailable) {
      ctx.skip();
      return;
    }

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
    await prisma.$disconnect();
  });

  async function createUser(email = `${randomUUID()}@example.com`) {
    return prisma.user.create({
      data: {
        email,
        passwordHash: 'hash',
      },
    });
  }

  async function createTicket(
    userId: string,
    overrides: {
      status?: TicketStatus;
      branchName?: string | null;
    } = {},
  ) {
    return prisma.ticket.create({
      data: {
        userId,
        templateKey: 'sample',
        status: overrides.status ?? TicketStatus.assigned,
        content: { title: 't' },
        branchName: overrides.branchName === undefined ? `branch-${randomUUID()}` : overrides.branchName,
      },
    });
  }

  async function createSubmission(
    ticketId: string,
    attempt: number,
    overrides: { status?: SubmissionStatus } = {},
  ) {
    return prisma.submission.create({
      data: {
        ticketId,
        attempt,
        status: overrides.status ?? SubmissionStatus.completed,
        prNumber: 1,
        headSha: 'abc123',
        diff: 'diff',
      },
    });
  }

  it('DR-01: rejects a second active ticket for the same user', async () => {
    const user = await createUser();
    await createTicket(user.id, { status: TicketStatus.in_progress });

    await expect(
      createTicket(user.id, { status: TicketStatus.assigned }),
    ).rejects.toBeTruthy();
  });

  it('DR-01: allows done and abandoned tickets alongside an active one', async () => {
    const user = await createUser();
    await createTicket(user.id, { status: TicketStatus.in_progress });

    await expect(
      createTicket(user.id, { status: TicketStatus.done }),
    ).resolves.toBeTruthy();
    await expect(
      createTicket(user.id, { status: TicketStatus.abandoned }),
    ).resolves.toBeTruthy();
  });

  it('DR-02: rejects a second active or past_due subscription for the same user', async () => {
    const user = await createUser();
    const periodEnd = new Date(Date.now() + 86_400_000);

    await prisma.subscription.create({
      data: {
        userId: user.id,
        status: SubscriptionStatus.active,
        currentPeriodEnd: periodEnd,
      },
    });

    await expect(
      prisma.subscription.create({
        data: {
          userId: user.id,
          status: SubscriptionStatus.active,
          currentPeriodEnd: periodEnd,
        },
      }),
    ).rejects.toBeTruthy();

    await expect(
      prisma.subscription.create({
        data: {
          userId: user.id,
          status: SubscriptionStatus.past_due,
          currentPeriodEnd: periodEnd,
        },
      }),
    ).rejects.toBeTruthy();
  });

  it('DR-02: allows an active subscription when existing ones are canceled', async () => {
    const user = await createUser();
    const periodEnd = new Date(Date.now() + 86_400_000);

    await prisma.subscription.create({
      data: {
        userId: user.id,
        status: SubscriptionStatus.canceled,
        currentPeriodEnd: periodEnd,
        canceledAt: new Date(),
      },
    });

    await expect(
      prisma.subscription.create({
        data: {
          userId: user.id,
          status: SubscriptionStatus.active,
          currentPeriodEnd: periodEnd,
        },
      }),
    ).resolves.toBeTruthy();
  });

  it('DR-03: rejects a duplicate attempt for the same ticket', async () => {
    const user = await createUser();
    const ticket = await createTicket(user.id, { status: TicketStatus.in_progress });
    await createSubmission(ticket.id, 1);

    await expect(createSubmission(ticket.id, 1)).rejects.toBeTruthy();
  });

  it('DR-03: rejects attempts outside 1 and 2', async () => {
    const user = await createUser();
    const ticket = await createTicket(user.id, { status: TicketStatus.in_progress });

    expect(await isConstraintRejection(createSubmission(ticket.id, 0))).toBe(true);
    expect(await isConstraintRejection(createSubmission(ticket.id, 3))).toBe(true);
  });

  it('DR-04: rejects evaluations with only some scores set', async () => {
    const user = await createUser();
    const ticket = await createTicket(user.id, { status: TicketStatus.resubmitted });
    const submission = await createSubmission(ticket.id, 2);

    expect(
      await isConstraintRejection(
        prisma.evaluation.create({
          data: {
            submissionId: submission.id,
            feedback: 'partial',
            requirementsMetScore: 80,
            correctnessTestsScore: null,
            codeQualityScore: null,
            problemSolvingScore: null,
            totalScore: null,
          },
        }),
      ),
    ).toBe(true);
  });

  async function submissionForScoring() {
    const user = await createUser();
    const ticket = await createTicket(user.id, { status: TicketStatus.resubmitted });
    const submission = await createSubmission(ticket.id, 2);
    return submission;
  }

  it('DR-04: rejects out-of-range category and total scores', async () => {
    const sub101 = await submissionForScoring();
    expect(
      await isConstraintRejection(
        prisma.evaluation.create({
          data: {
            submissionId: sub101.id,
            feedback: 'too high',
            requirementsMetScore: 101,
            correctnessTestsScore: 50,
            codeQualityScore: 50,
            problemSolvingScore: 50,
            totalScore: 50,
          },
        }),
      ),
    ).toBe(true);

    const subNeg = await submissionForScoring();
    expect(
      await isConstraintRejection(
        prisma.evaluation.create({
          data: {
            submissionId: subNeg.id,
            feedback: 'too low',
            requirementsMetScore: -1,
            correctnessTestsScore: 50,
            codeQualityScore: 50,
            problemSolvingScore: 50,
            totalScore: 50,
          },
        }),
      ),
    ).toBe(true);

    const subTotal = await submissionForScoring();
    expect(
      await isConstraintRejection(
        prisma.evaluation.create({
          data: {
            submissionId: subTotal.id,
            feedback: 'total too high',
            requirementsMetScore: 50,
            correctnessTestsScore: 50,
            codeQualityScore: 50,
            problemSolvingScore: 50,
            totalScore: new Prisma.Decimal('100.01'),
          },
        }),
      ),
    ).toBe(true);
  });

  it('DR-04: accepts all-null scores and all valid scores', async () => {
    const user = await createUser();
    const ticket1 = await createTicket(user.id, { status: TicketStatus.submitted_v1 });
    const sub1 = await createSubmission(ticket1.id, 1);

    await expect(
      prisma.evaluation.create({
        data: {
          submissionId: sub1.id,
          feedback: 'pass 1 feedback only',
        },
      }),
    ).resolves.toBeTruthy();

    await prisma.ticket.update({
      where: { id: ticket1.id },
      data: { status: TicketStatus.done, completedAt: new Date() },
    });

    const ticket2 = await createTicket(user.id, { status: TicketStatus.resubmitted });
    const sub2 = await createSubmission(ticket2.id, 2);

    await expect(
      prisma.evaluation.create({
        data: {
          submissionId: sub2.id,
          feedback: 'scored',
          requirementsMetScore: 80,
          correctnessTestsScore: 70,
          codeQualityScore: 60,
          problemSolvingScore: 90,
          totalScore: new Prisma.Decimal('74.50'),
        },
      }),
    ).resolves.toBeTruthy();
  });

  it('rejects a second evaluation for the same submission', async () => {
    const user = await createUser();
    const ticket = await createTicket(user.id, { status: TicketStatus.submitted_v1 });
    const submission = await createSubmission(ticket.id, 1);

    await prisma.evaluation.create({
      data: {
        submissionId: submission.id,
        feedback: 'first',
      },
    });

    await expect(
      prisma.evaluation.create({
        data: {
          submissionId: submission.id,
          feedback: 'second',
        },
      }),
    ).rejects.toBeTruthy();
  });

  it('rejects duplicate unique columns', async () => {
    const email = `${randomUUID()}@example.com`;
    const user = await createUser(email);

    await expect(createUser(email)).rejects.toBeTruthy();

    const txRef = `tx-${randomUUID()}`;
    await prisma.payment.create({
      data: {
        userId: user.id,
        chapaTxRef: txRef,
        amount: new Prisma.Decimal('10.00'),
        currency: 'ETB',
        status: PaymentStatus.pending,
      },
    });
    await expect(
      prisma.payment.create({
        data: {
          userId: user.id,
          chapaTxRef: txRef,
          amount: new Prisma.Decimal('10.00'),
          currency: 'ETB',
          status: PaymentStatus.pending,
        },
      }),
    ).rejects.toBeTruthy();

    await prisma.gitHubConnection.create({
      data: {
        userId: user.id,
        githubUserId: '1',
        githubLogin: 'alice',
        accessTokenEncrypted: encryptGitHubToken('enc'),
        scope: 'repo',
      },
    });
    await expect(
      prisma.gitHubConnection.create({
        data: {
          userId: user.id,
          githubUserId: '2',
          githubLogin: 'bob',
          accessTokenEncrypted: encryptGitHubToken('enc2'),
          scope: 'repo',
        },
      }),
    ).rejects.toBeTruthy();

    const repoId = `repo-${randomUUID()}`;
    await prisma.starterRepo.create({
      data: {
        userId: user.id,
        starterTemplate: StarterTemplate.react,
        githubRepoId: repoId,
        fullName: 'alice/app',
        defaultBranch: 'main',
      },
    });
    await expect(
      prisma.starterRepo.create({
        data: {
          userId: user.id,
          starterTemplate: StarterTemplate.react,
          githubRepoId: `other-${randomUUID()}`,
          fullName: 'alice/other',
          defaultBranch: 'main',
        },
      }),
    ).rejects.toBeTruthy();

    // One repository for each track, so another track is fine.
    await prisma.starterRepo.create({
      data: {
        userId: user.id,
        starterTemplate: StarterTemplate.django,
        githubRepoId: `django-${randomUUID()}`,
        fullName: 'alice/django',
        defaultBranch: 'main',
      },
    });

    const otherUser = await createUser();
    await expect(
      prisma.starterRepo.create({
        data: {
          userId: otherUser.id,
          starterTemplate: StarterTemplate.node_express,
          githubRepoId: repoId,
          fullName: 'other/app',
          defaultBranch: 'main',
        },
      }),
    ).rejects.toBeTruthy();
  });

  it('DR-09: rejects duplicate branch names but allows multiple nulls', async () => {
    const user = await createUser();
    const branch = `feature/${randomUUID()}`;

    await createTicket(user.id, { status: TicketStatus.done, branchName: branch });

    await expect(
      createTicket(user.id, { status: TicketStatus.abandoned, branchName: branch }),
    ).rejects.toBeTruthy();

    await expect(
      createTicket(user.id, { status: TicketStatus.done, branchName: null }),
    ).resolves.toBeTruthy();
    await expect(
      createTicket(user.id, { status: TicketStatus.abandoned, branchName: null }),
    ).resolves.toBeTruthy();
  });

  it('DR-08: rejects deleting a user that still has a ticket (Restrict)', async () => {
    const user = await createUser();
    await createTicket(user.id, { status: TicketStatus.assigned });

    await expect(prisma.user.delete({ where: { id: user.id } })).rejects.toBeTruthy();
  });

  it('rejects ticket status scored; TicketStatus has exactly six values', async () => {
    const user = await createUser();
    const id = randomUUID();

    expect(
      await isConstraintRejection(
        prisma.$executeRawUnsafe(
          `INSERT INTO "Ticket" ("id", "userId", "templateKey", "status", "content", "updatedAt")
           VALUES ($1, $2, 'sample', 'scored', '{}'::jsonb, NOW())`,
          id,
          user.id,
        ),
      ),
    ).toBe(true);

    const values = Object.values(TicketStatus).sort();
    expect(values).toEqual(
      ['abandoned', 'assigned', 'done', 'in_progress', 'resubmitted', 'submitted_v1'].sort(),
    );
  });

  describe('product-phase core tables (Doc 14 §14.2, §14.3)', () => {
    async function createCertificate(userId: string, publicId = randomUUID().slice(0, 32)) {
      return prisma.certificate.create({
        data: {
          userId,
          publicId,
          displayName: 'Ada Lovelace',
          taskCount: 5,
          averageScore: new Prisma.Decimal('72.40'),
          rubricAverages: { requirementsMet: 70 },
          stacks: ['react'],
          concepts: ['react.forms'],
          taskSummaries: [],
        },
      });
    }

    beforeEach(async () => {
      await prisma.$executeRawUnsafe('TRUNCATE TABLE "AuditLog", "EmailLog", "FeedbackMessage"');
    });

    it('DR-17: allows one certificate per user', async () => {
      const user = await createUser();
      await createCertificate(user.id);

      await expect(createCertificate(user.id)).rejects.toMatchObject({ code: 'P2002' });
    });

    it('DR-17: rejects a duplicate certificate publicId', async () => {
      const [first, second] = [await createUser(), await createUser()];
      await createCertificate(first.id, 'same-public-id');

      await expect(createCertificate(second.id, 'same-public-id')).rejects.toMatchObject({
        code: 'P2002',
      });
    });

    it('DR-17: rejects deleting a user that has a certificate (Restrict)', async () => {
      const user = await createUser();
      await createCertificate(user.id);

      await expect(prisma.user.delete({ where: { id: user.id } })).rejects.toBeTruthy();
      expect(await prisma.user.count({ where: { id: user.id } })).toBe(1);
    });

    it('DR-21: accepts only the user and admin roles', async () => {
      const user = await createUser();
      expect(user.role).toBe('user');

      await expect(
        prisma.user.update({ where: { id: user.id }, data: { role: 'admin' } }),
      ).resolves.toMatchObject({ role: 'admin' });
      await expect(
        prisma.user.update({ where: { id: user.id }, data: { role: 'owner' } }),
      ).rejects.toThrow(/user_role_allowed/);
    });

    it('DR-21: new users start enabled with no accepted terms', async () => {
      expect(await createUser()).toMatchObject({
        disabledAt: null,
        disabledReason: null,
        termsAcceptedAt: null,
        termsVersion: null,
      });
    });

    it('DR-18: EmailLog rejects an unknown email type', async () => {
      const insert = (type: string) =>
        prisma.$executeRawUnsafe(
          `INSERT INTO "EmailLog" ("id", "type", "provider", "status")
           VALUES ($1, '${type}', 'mailjet', 'sent')`,
          randomUUID(),
        );

      await expect(insert('verification')).resolves.toBe(1);
      expect(await isConstraintRejection(insert('newsletter'))).toBe(true);
    });

    it('DR-16, DR-18: the email log and audit services now save real rows', async () => {
      const user = await createUser();
      const { recordEmailLog } = await import('../../src/services/email-log.service.js');
      const { writeAuditLog } = await import('../../src/services/audit.service.js');

      await recordEmailLog({
        userId: user.id,
        type: 'verification',
        provider: 'mailjet',
        status: 'sent',
        providerMessageId: 'msg-1',
      });
      await writeAuditLog({
        actorId: user.id,
        action: 'admin.grant',
        targetType: 'user',
        targetId: user.id,
      });

      expect(await prisma.emailLog.findFirst({ where: { userId: user.id } })).toMatchObject({
        type: 'verification',
        status: 'sent',
        providerMessageId: 'msg-1',
      });
      expect(await prisma.auditLog.findFirst({ where: { targetId: user.id } })).toMatchObject({
        action: 'admin.grant',
      });
    });

    it('DR-16, DR-22: audit and feedback rows outlive the user they mention', async () => {
      const user = await createUser();
      await prisma.auditLog.create({
        data: { actorId: user.id, action: 'user.disable', targetType: 'user', targetId: user.id },
      });
      await prisma.feedbackMessage.create({ data: { userId: user.id, message: 'Nice app' } });

      await prisma.user.delete({ where: { id: user.id } });

      expect(await prisma.auditLog.count({ where: { targetId: user.id } })).toBe(1);
      expect(await prisma.feedbackMessage.count({ where: { userId: user.id } })).toBe(1);
    });
  });
});
