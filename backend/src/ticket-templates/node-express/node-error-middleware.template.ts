import type { TicketTemplateV2 } from '../index.js';

export const nodeErrorMiddlewareTemplateV2: TicketTemplateV2 = {
  key: 'node-error-middleware',
  version: 2,
  stack: 'node-express',
  category: 'api-design',
  concepts: ['node.error-handling', 'node.service-layer'],
  tier: 2,
  scenarioDomains: ['clinic-booking', 'delivery-tracking', 'wallet-payments', 'inventory'],
  whyItMatters: 'Centralized error handling guarantees uniform error responses and protects internal stack traces from leaking.',
  starterRequires: ['node.express', 'node.service-layer'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/middlewares/error.middleware.ts', 'src/utils/ApiError.ts'],
  acceptanceCriteriaStructure: [
    'Intercept all synchronous and asynchronous route errors in a centralized Express error middleware',
    'Format responses into a standard JSON envelope hiding stack traces and DB details in production',
  ],
  testChecklistStructure: [
    'Known ApiError instances return their configured status code and user-facing message',
    'Unexpected runtime exceptions return 500 Internal Server Error without leaking internal details',
  ],
  estimatedMinutes: 40,
};
