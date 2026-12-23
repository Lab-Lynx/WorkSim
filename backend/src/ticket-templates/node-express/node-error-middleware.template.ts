import type { TicketTemplateV2 } from '../index.js';

export const nodeErrorMiddlewareTemplateV2: TicketTemplateV2 = {
  key: 'node-error-middleware',
  version: 3,
  stack: 'node-express',
  category: 'api-design',
  concepts: ['node.error-handling', 'node.service-layer'],
  tier: 2,
  scenarioDomains: ['clinic-booking', 'delivery-tracking', 'wallet-payments', 'inventory'],
  whyItMatters: 'Centralized error handling guarantees uniform error responses and protects internal stack traces from leaking.',
  starterRequires: ['node.express', 'node.service-layer', 'node.error-middleware', 'node.prisma'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/middleware/error-handler.ts', 'src/utils/http-error.ts'],
  acceptanceCriteriaStructure: [
    'Extend the existing error handler so known database errors get the right status: 409 for a duplicate value and 404 for a missing record',
    'Add a machine-readable code to every error response, and never send stack traces or database details',
  ],
  testChecklistStructure: [
    'A duplicate value returns 409 and a missing record returns 404, each with its own code',
    'Unexpected runtime exceptions return 500 Internal Server Error without leaking internal details',
  ],
  estimatedMinutes: 40,
};
