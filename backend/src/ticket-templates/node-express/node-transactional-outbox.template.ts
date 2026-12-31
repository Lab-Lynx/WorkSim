import type { TicketTemplateV2 } from '../index.js';

export const nodeTransactionalOutboxTemplateV2: TicketTemplateV2 = {
  key: 'node-transactional-outbox',
  version: 2,
  stack: 'node-express',
  category: 'data-integrity',
  concepts: ['node.transactions', 'node.idempotency'],
  tier: 3,
  scenarioDomains: ['wallet-payments', 'food-ordering', 'delivery-tracking', 'event-tickets'],
  whyItMatters: 'Writing the domain change and its outgoing event in one transaction stops an event from being lost or sent without the change.',
  starterRequires: ['node.express', 'node.prisma', 'node.service-layer'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/services/outbox.service.ts', 'src/services/order.service.ts'],
  acceptanceCriteriaStructure: [
    'Insert the outbox event row in the same transaction that writes the domain change, so both commit or neither does',
    'Mark each event published exactly once, so a retried dispatch of the same event never sends a duplicate',
  ],
  testChecklistStructure: [
    'A failure after the domain write rolls back the outbox row too, leaving no orphan event',
    'Running the dispatcher twice over one pending event publishes it once and then marks it sent',
  ],
  estimatedMinutes: 65,
};
