import type { TicketTemplateV2 } from '../index.js';

export const nodeIdempotentWebhookTemplateV2: TicketTemplateV2 = {
  key: 'node-idempotent-webhook',
  version: 2,
  stack: 'node-express',
  category: 'api-design',
  concepts: ['node.idempotency', 'node.rate-limiting'],
  tier: 3,
  scenarioDomains: ['wallet-payments', 'delivery-tracking', 'event-tickets', 'food-ordering'],
  whyItMatters: 'Idempotency safeguards systems against payment provider retries and network duplication.',
  starterRequires: ['node.express', 'node.prisma', 'node.service-layer'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/services/webhook.service.ts', 'src/controllers/webhook.controller.ts'],
  acceptanceCriteriaStructure: [
    'Check incoming event ID or idempotency key against processed webhook records before applying changes',
    'Return 200 OK immediately without repeating side effects when duplicate webhook delivery is received',
  ],
  testChecklistStructure: [
    'Initial webhook delivery processes state change and marks event processed',
    'Second identical webhook delivery returns 200 with no redundant ledger entries created',
  ],
  estimatedMinutes: 55,
};
