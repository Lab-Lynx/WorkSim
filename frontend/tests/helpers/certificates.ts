import type { CertificateEligibility, MyCertificate } from '@/types';

export const eligibility: CertificateEligibility = {
  eligible: false,
  tasksDone: 4,
  tasksRequired: 5,
  average: '63.50',
  averageRequired: '60.00',
  missing: ['Finish 1 more task'],
  certificate: null,
};

export const certificate: MyCertificate = {
  status: 'valid',
  displayName: 'Abeba Tesfaye',
  issuedAt: '2026-11-20T10:00:00.000Z',
  revokedAt: null,
  taskCount: 5,
  averageScore: '78.50',
  rubricAverages: {
    requirementsMet: 90,
    correctnessTests: 80,
    codeQuality: 70,
    problemSolving: 60,
  },
  stacks: ['React'],
  concepts: ['loading states', 'forms'],
  tasks: [
    { title: 'Settings page', tier: 2, score: 84 },
    { title: 'Share button', tier: null, score: 73 },
  ],
  disclaimer: 'They are not a professional qualification.',
  url: 'https://worksim.example/verify/WS-9F3K2L',
};
