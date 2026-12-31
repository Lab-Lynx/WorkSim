import { Prisma, type Certificate } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';
import {
  serializeCertificateProgress,
  serializeClaimedCertificate,
  serializeMyCertificate,
  serializePublicCertificate,
} from '../../src/serializers/certificate.serializer.js';

/** Private values sit in every place where they could leak, also inside the JSON columns. */
const certificate: Certificate = {
  id: 'private-certificate-id',
  userId: 'private-user-id',
  publicId: 'q83vEjRWeJCrze8SNFZ4kA',
  displayName: 'Abebe Bikila',
  issuedAt: new Date('2026-11-01T08:00:00.000Z'),
  taskCount: 5,
  averageScore: new Prisma.Decimal('72.4'),
  rubricAverages: {
    requirementsMet: 70,
    correctnessTests: 75,
    codeQuality: 70.2,
    problemSolving: 74,
    evaluatorNote: 'private-note',
  },
  stacks: ['react'],
  concepts: ['state management'],
  taskSummaries: [
    {
      templateKey: 'private-key',
      title: 'Cart',
      tier: 2,
      score: 78.5,
      prUrl: 'https://github.com/private',
    },
    { templateKey: 'private-key', title: 'Old task', tier: null, score: 60 },
  ],
  policyVersion: 1,
  revokedAt: null,
  revokedReason: null,
};
const revoked: Certificate = {
  ...certificate,
  revokedAt: new Date('2026-12-01T08:00:00.000Z'),
  revokedReason: 'private-reason',
};
const publicView = {
  status: 'valid',
  displayName: 'Abebe Bikila',
  issuedAt: '2026-11-01T08:00:00.000Z',
  revokedAt: null,
  taskCount: 5,
  averageScore: '72.40',
  rubricAverages: {
    requirementsMet: 70,
    correctnessTests: 75,
    codeQuality: 70.2,
    problemSolving: 74,
  },
  stacks: ['react'],
  concepts: ['state management'],
  tasks: [
    { title: 'Cart', tier: 2, score: 78.5 },
    { title: 'Old task', tier: null, score: 60 },
  ],
  disclaimer:
    'WorkSim certificates record completed practice work, scored by an AI evaluator against a fixed rubric. They are not a professional qualification and are not verified by any employer.',
};
const url = `${env.CLIENT_URL}/verify/q83vEjRWeJCrze8SNFZ4kA`;

describe('certificate serializers', () => {
  it('EP-54: gives exactly the public fields of a valid certificate', () => {
    expect(serializePublicCertificate(certificate)).toEqual(publicView);
  });

  it('EP-54: shows a revoked certificate with the date, but not the reason', () => {
    expect(serializePublicCertificate(revoked)).toEqual({
      ...publicView,
      status: 'revoked',
      revokedAt: '2026-12-01T08:00:00.000Z',
    });
  });

  it('EP-53: gives the owner the public view plus the link', () => {
    expect(serializeMyCertificate(certificate)).toEqual({ ...publicView, url });
  });

  it('EP-52: gives the ID, name, date and link after a claim', () => {
    expect(serializeClaimedCertificate(certificate)).toEqual({
      publicId: 'q83vEjRWeJCrze8SNFZ4kA',
      displayName: 'Abebe Bikila',
      issuedAt: '2026-11-01T08:00:00.000Z',
      url,
    });
  });

  it('EP-51: gives numbers as text with two decimals, and the ID and status of the certificate', () => {
    const eligibility = {
      eligible: false,
      average: new Prisma.Decimal(0),
      missing: ['You need 5 more tasks.'],
      tasks: [],
    };
    const progress = {
      eligible: false,
      tasksDone: 0,
      tasksRequired: 10,
      average: '0.00',
      averageRequired: '70.00',
      missing: ['You need 5 more tasks.'],
    };
    expect(serializeCertificateProgress({ eligibility, certificate: null })).toEqual({
      ...progress,
      certificate: null,
    });
    expect(serializeCertificateProgress({ eligibility, certificate: revoked })).toEqual({
      ...progress,
      certificate: { publicId: 'q83vEjRWeJCrze8SNFZ4kA', status: 'revoked' },
    });
  });
});
