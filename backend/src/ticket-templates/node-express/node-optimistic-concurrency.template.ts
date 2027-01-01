import type { TicketTemplateV2 } from '../index.js';

export const nodeOptimisticConcurrencyTemplateV2: TicketTemplateV2 = {
  key: 'node-optimistic-concurrency',
  version: 2,
  stack: 'node-express',
  category: 'data-integrity',
  concepts: ['node.transactions'],
  tier: 3,
  scenarioDomains: ['inventory', 'event-tickets', 'wallet-payments', 'clinic-booking'],
  whyItMatters: 'A version check on update stops two concurrent edits from silently overwriting each other, the lost update problem.',
  starterRequires: ['node.express', 'node.prisma', 'node.service-layer'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/services/resource.service.ts', 'src/controllers/resource.controller.ts'],
  acceptanceCriteriaStructure: [
    'Require the client to send the version it read, and update the row only while the stored version still matches, inside one transaction',
    'Reject a stale write with 409 Conflict and leave the row unchanged, bumping the version on every successful write',
  ],
  testChecklistStructure: [
    'Two updates from the same starting version: the first commits, the second returns 409 and does not overwrite',
    'A successful update increments the stored version so the next request carrying the old version is rejected',
  ],
  estimatedMinutes: 55,
};
