import type { TicketTemplateV2 } from '../index.js';

export const nodeLoginHashingTemplateV2: TicketTemplateV2 = {
  key: 'node-login-hashing',
  version: 2,
  stack: 'node-express',
  category: 'auth-and-security',
  concepts: ['node.authentication'],
  tier: 2,
  scenarioDomains: ['school-portal', 'wallet-payments', 'clinic-booking', 'delivery-tracking'],
  whyItMatters: 'Secure password hashing with strong salt factors prevents credential exposure during database breaches.',
  starterRequires: ['node.express', 'node.prisma', 'node.jwt', 'node.user-model'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/services/auth.service.ts', 'src/utils/passwords.ts'],
  acceptanceCriteriaStructure: [
    'Hash raw user passwords with bcrypt/argon2 with proper salt rounds before database persistence',
    'Verify credentials using timing-safe compare and return generic error message on mismatch',
  ],
  testChecklistStructure: [
    'Stored password hash differs from plain text and validates with verifyPassword',
    'Invalid password returns 401 with generic error message and does not leak user existence',
  ],
  estimatedMinutes: 45,
};
