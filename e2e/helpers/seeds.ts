import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { prisma } from '../../backend/src/config/db.js';
import { encryptGitHubToken } from '../../backend/src/lib/crypto/github-token.js';

/** The version is the same as TERMS_VERSION in the backend. */
const TERMS = { termsAcceptedAt: new Date(), termsVersion: '2026-11-01' };

export interface SeededUser {
  id: string;
  email: string;
  name: string;
  role: string;
  password: string;
}

const DEFAULT_PASSWORD = 'Password123!';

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

/**
 * Seed a user who has completed 5 tickets with final passing evaluation (average >= 60.00)
 * Eligible for claiming a certificate (TC-159, Doc 17 §17.8, §17.10).
 */
export async function seedFiveCompletedTicketsUser(
  email = `graduate-${randomUUID().slice(0, 8)}@example.com`,
): Promise<SeededUser> {
  const user = await seedVerifiedUser(email);
  const repo = await prisma.starterRepo.findFirstOrThrow({ where: { userId: user.id } });

  const concepts = [
    'react-state-management',
    'component-lifecycle',
    'forms-and-validation',
    'api-integration',
    'accessibility-a11y',
  ];

  for (let i = 1; i <= 5; i++) {
    const ticket = await prisma.ticket.create({
      data: {
        userId: user.id,
        starterRepoId: repo.id,
        templateKey: `react/react-ticket-${i}`,
        status: 'done',
        content: {
          title: `Task ${i}: Implement feature ${i}`,
          scenario: `Scenario for task ${i}`,
          category: 'frontend',
          difficulty: i <= 2 ? 'beginner' : i <= 4 ? 'intermediate' : 'advanced',
          tier: i <= 2 ? 1 : i <= 4 ? 2 : 3,
          concepts: [concepts[i - 1]],
          touchedFiles: ['src/App.tsx'],
          acceptanceCriteria: ['Feature works as specified'],
          testChecklist: ['Unit test passes'],
        },
      },
    });

    const submission = await prisma.submission.create({
      data: {
        ticketId: ticket.id,
        attempt: 1,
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
