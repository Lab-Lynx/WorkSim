import type { Certificate } from '@prisma/client';
import { env } from '../config/env.js';
import type { RubricScores } from '../lib/scoring/rubric.js';
import type { CertificateTask, getCertificateProgress } from '../services/certificate.service.js';

/** Doc 15 §15.7 (A-103). */
export const CERTIFICATE_DISCLAIMER =
  'WorkSim certificates record completed practice work, scored by an AI evaluator against a fixed rubric. They are not a professional qualification and are not verified by any employer.';

const certificateUrl = (publicId: string): string =>
  `${env.CLIENT_URL.replace(/\/+$/, '')}/verify/${publicId}`;

const certificateStatus = (certificate: Certificate): 'valid' | 'revoked' =>
  certificate.revokedAt ? 'revoked' : 'valid';

/** EP-51 */
export const serializeCertificateProgress = ({
  eligibility,
  certificate,
}: Awaited<ReturnType<typeof getCertificateProgress>>) => ({
  eligible: eligibility.eligible,
  tasksDone: eligibility.tasks.length,
  tasksRequired: env.CERT_MIN_TASKS,
  average: eligibility.average.toFixed(2),
  averageRequired: env.CERT_MIN_AVERAGE.toFixed(2),
  missing: eligibility.missing,
  certificate: certificate && {
    publicId: certificate.publicId,
    status: certificateStatus(certificate),
  },
});

/** EP-52 */
export const serializeClaimedCertificate = (certificate: Certificate) => ({
  publicId: certificate.publicId,
  displayName: certificate.displayName,
  issuedAt: certificate.issuedAt.toISOString(),
  url: certificateUrl(certificate.publicId),
});

/**
 * EP-54: anyone can read this (FR-93). Fields are listed one by one on purpose, also inside the JSON
 * columns: the user ID, email, repository links and the revoke reason must never be here.
 */
export const serializePublicCertificate = (certificate: Certificate) => {
  const rubric = certificate.rubricAverages as RubricScores;
  const tasks = certificate.taskSummaries as CertificateTask[];
  return {
    status: certificateStatus(certificate),
    displayName: certificate.displayName,
    issuedAt: certificate.issuedAt.toISOString(),
    revokedAt: certificate.revokedAt?.toISOString() ?? null,
    taskCount: certificate.taskCount,
    averageScore: certificate.averageScore.toFixed(2),
    rubricAverages: {
      requirementsMet: rubric.requirementsMet,
      correctnessTests: rubric.correctnessTests,
      codeQuality: rubric.codeQuality,
      problemSolving: rubric.problemSolving,
    },
    stacks: certificate.stacks,
    concepts: certificate.concepts,
    tasks: tasks.map(({ title, tier, score }) => ({ title, tier, score })),
    disclaimer: CERTIFICATE_DISCLAIMER,
  };
};

/** EP-53 */
export const serializeMyCertificate = (certificate: Certificate) => ({
  ...serializePublicCertificate(certificate),
  url: certificateUrl(certificate.publicId),
});
