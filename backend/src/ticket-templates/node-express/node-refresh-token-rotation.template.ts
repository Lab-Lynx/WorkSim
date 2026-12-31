import type { TicketTemplateV2 } from '../index.js';

export const nodeRefreshTokenRotationTemplateV2: TicketTemplateV2 = {
  key: 'node-refresh-token-rotation',
  version: 2,
  stack: 'node-express',
  category: 'auth-and-security',
  concepts: ['node.sessions-security'],
  tier: 3,
  scenarioDomains: ['school-portal', 'wallet-payments', 'clinic-booking', 'ride-sharing'],
  whyItMatters: 'Single-use refresh tokens with reuse detection limit the damage when a refresh token is stolen.',
  starterRequires: ['node.express', 'node.prisma', 'node.auth-middleware', 'node.jwt'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/services/auth.service.ts', 'src/routes/auth.routes.ts'],
  acceptanceCriteriaStructure: [
    'On refresh, invalidate the presented token and issue a new refresh token in a secure, httpOnly cookie',
    'If an already-used refresh token is presented again, treat it as theft and revoke the whole token family',
  ],
  testChecklistStructure: [
    'A refresh rotates the token: the old token no longer works and the new one does',
    'Replaying a consumed refresh token revokes the family and rejects later refreshes with 401',
  ],
  estimatedMinutes: 60,
};
