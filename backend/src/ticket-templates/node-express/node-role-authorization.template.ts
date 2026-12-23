import type { TicketTemplateV2 } from '../index.js';

export const nodeRoleAuthorizationTemplateV2: TicketTemplateV2 = {
  key: 'node-role-authorization',
  version: 2,
  stack: 'node-express',
  category: 'auth-and-security',
  concepts: ['node.authorization'],
  tier: 3,
  scenarioDomains: ['school-portal', 'clinic-booking', 'wallet-payments', 'event-tickets'],
  whyItMatters: 'Server-side authorization ensures sensitive operations and resources are strictly confined to permitted roles.',
  starterRequires: ['node.express', 'node.auth-middleware', 'node.jwt', 'node.user-model'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/middlewares/auth.middleware.ts', 'src/routes/admin.routes.ts'],
  acceptanceCriteriaStructure: [
    'Create an authorization guard checking user role claims from the authenticated context',
    'Reject unauthorized roles with 403 Forbidden and unauthenticated requests with 401 Unauthorized',
  ],
  testChecklistStructure: [
    'Admin user can access protected route and receives 200 OK',
    'Standard user receives 403 Forbidden with clear error message',
  ],
  estimatedMinutes: 50,
};
