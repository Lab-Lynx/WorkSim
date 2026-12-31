import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { prisma } from '../../backend/src/config/db.js';
import { encryptGitHubToken } from '../../backend/src/lib/crypto/github-token.js';

export interface SeededUser {
  id: string;
  email: string;
  name: string;
  role: string;
  password: string;
}

const DEFAULT_PASSWORD = 'Password123!';
const TERMS = { termsAcceptedAt: new Date(), termsVersion: '2026-11-01' };

/**
 * Seed an admin user for RBAC browser journeys (TC-160).
 */
export async function seedAdminUser(email = `admin-${randomUUID().slice(0, 8)}@example.com`): Promise<SeededUser> {
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  const user = await prisma.user.create({
    data: {
      email,
      name: 'Admin Tester',
      role: 'admin',
      passwordHash,
      emailVerifiedAt: new Date(),
      ...TERMS,
    },
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name ?? 'Admin Tester',
    role: user.role,
    password: DEFAULT_PASSWORD,
  };
}

/**
 * Seed a verified standard user with active subscription & github connection (TC-156, TC-157).
 */
export async function seedVerifiedUser(email = `verified-${randomUUID().slice(0, 8)}@example.com`): Promise<SeededUser> {
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  const user = await prisma.user.create({
    data: {
      email,
      name: 'Verified Tester',
      role: 'user',
      passwordHash,
      emailVerifiedAt: new Date(),
      ...TERMS,
    },
  });

  await prisma.subscription.create({
    data: {
      userId: user.id,
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.gitHubConnection.create({
    data: {
      userId: user.id,
      githubUserId: `gh-${user.id}`,
      githubLogin: 'octocat',
      accessTokenEncrypted: encryptGitHubToken('mock-gh-token'),
      scope: 'repo',
    },
  });

  await prisma.starterRepo.create({
    data: {
      userId: user.id,
      starterTemplate: 'react',
      githubRepoId: `repo-${user.id}`,
      fullName: 'octocat/starter-repo',
      defaultBranch: 'main',
    },
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name ?? 'Verified Tester',
    role: user.role,
    password: DEFAULT_PASSWORD,
  };
}

/** A user from the time before the Terms (FR-107). */
export async function seedUserWithoutTerms(): Promise<SeededUser> {
  const user = await seedVerifiedUser();
  await prisma.user.update({
    where: { id: user.id },
    data: { termsAcceptedAt: null, termsVersion: null },
  });
  return user;
}

/** An account made with Google: no password, and the Terms are not accepted yet. */
export async function seedSocialUser(): Promise<Omit<SeededUser, 'password'>> {
  const id = randomUUID();
  const user = await prisma.user.create({
    data: {
      email: `google-${id.slice(0, 8)}@example.com`,
      name: 'Google Tester',
      emailVerifiedAt: new Date(),
      socialAccounts: { create: { provider: 'google', providerUserId: id } },
    },
  });
  return { id: user.id, email: user.email, name: user.name ?? '', role: user.role };
}

/** Three finished tickets and no pass, so the next ticket needs a payment (TC-157, TC-158). */
export async function seedUserWithoutFreeTickets(): Promise<SeededUser> {
  const user = await seedVerifiedUser();
  await prisma.subscription.deleteMany({ where: { userId: user.id } });
  // Yesterday: only 3 tickets can be finished in one day.
  const yesterday = new Date(Date.now() - 26 * 60 * 60 * 1000);
  for (const templateKey of ['old/ticket-1', 'old/ticket-2', 'old/ticket-3']) {
    await prisma.ticket.create({
      data: {
        userId: user.id,
        templateKey,
        status: 'done',
        createdAt: yesterday,
        updatedAt: yesterday,
        content: {
          title: templateKey,
          scenario: 'An old ticket.',
          category: 'frontend',
          difficulty: 'beginner',
          tier: 1,
          concepts: [],
          touchedFiles: ['src/App.tsx'],
          acceptanceCriteria: ['It works'],
          testChecklist: ['Run the tests'],
        },
      },
    });
  }
  return user;
}

/**
 * Seed a user who has completed 10 unique tickets across the certificate tier floor
 * (>=2 Tier-1, >=3 Tier-2, >=3 Tier-3) with final passing evaluations (average 80).
 * Eligible for claiming a certificate (TC-159, Doc 17 §17.8, §17.10).
 */
export async function seedCertifiableUser(
  email = `graduate-${randomUUID().slice(0, 8)}@example.com`,
): Promise<SeededUser> {
  const user = await seedVerifiedUser(email);
  const repo = await prisma.starterRepo.findFirstOrThrow({ where: { userId: user.id } });

  // Ten distinct templates spread 2 Tier-1, 3 Tier-2, 5 Tier-3, so the user meets the tier floor.
  const tasks: { key: string; tier: 1 | 2 | 3; concept: string }[] = [
    { key: 'react-add-button', tier: 1, concept: 'react-state-management' },
    { key: 'react-add-navigation-page', tier: 1, concept: 'component-lifecycle' },
    { key: 'react-search-list', tier: 2, concept: 'forms-and-validation' },
    { key: 'react-signup-form', tier: 2, concept: 'forms-and-validation' },
    { key: 'react-url-filters', tier: 2, concept: 'api-integration' },
    { key: 'react-fix-stale-state', tier: 3, concept: 'react-state-management' },
    { key: 'react-shared-cart-state', tier: 3, concept: 'react-state-management' },
    { key: 'node-wallet-transaction', tier: 3, concept: 'api-integration' },
    { key: 'node-idempotent-webhook', tier: 3, concept: 'api-integration' },
    { key: 'django-atomic-transfer', tier: 3, concept: 'api-integration' },
  ];

  for (const [index, task] of tasks.entries()) {
    const i = index + 1;
    const ticket = await prisma.ticket.create({
      data: {
        userId: user.id,
        starterRepoId: repo.id,
        templateKey: task.key,
        status: 'done',
        completedAt: new Date(Date.now() - (tasks.length + 1 - i) * 24 * 60 * 60 * 1000),
        content: {
          title: `Task ${i}: Implement feature ${i}`,
          scenario: `Scenario for task ${i}`,
          category: 'frontend',
          difficulty: task.tier === 1 ? 'beginner' : task.tier === 2 ? 'intermediate' : 'advanced',
          tier: task.tier,
          concepts: [task.concept],
          touchedFiles: ['src/App.tsx'],
          acceptanceCriteria: ['Feature works as specified'],
          testChecklist: ['Unit test passes'],
        },
      },
    });

    const submission = await prisma.submission.create({
      data: {
        ticketId: ticket.id,
        attempt: 2, // Only attempt 2 has a score.
        prNumber: 100 + i,
        headSha: `sha-${randomUUID()}`,
        diff: 'diff --git a/src/App.tsx b/src/App.tsx',
        ciPassed: true,
        status: 'completed',
      },
    });

    await prisma.evaluation.create({
      data: {
        submissionId: submission.id,
        feedback: `Great work on task ${i}. Solution meets all rubric criteria.`,
        requirementsMetScore: 80,
        correctnessTestsScore: 85,
        codeQualityScore: 80,
        problemSolvingScore: 75,
        totalScore: 80.0,
      },
    });
  }

  return user;
}

/** Five finished tickets and one open ticket, so every page has something to show. */
export async function seedUserWithEverything(): Promise<SeededUser> {
  const user = await seedCertifiableUser();
  await prisma.ticket.create({
    data: {
      userId: user.id,
      templateKey: 'react-optimistic-like',
      status: 'assigned',
      content: {
        title: 'A ticket to work on',
        scenario: 'A clinic needs this feature.',
        category: 'frontend',
        difficulty: 'advanced',
        tier: 3,
        concepts: ['react-state-management'],
        touchedFiles: ['src/App.tsx'],
        acceptanceCriteria: ['It works'],
        testChecklist: ['Run the tests'],
      },
    },
  });
  return user;
}
