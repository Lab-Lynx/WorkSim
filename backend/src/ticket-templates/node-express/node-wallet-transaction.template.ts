import type { TicketTemplateV2 } from '../index.js';

export const nodeWalletTransactionTemplateV2: TicketTemplateV2 = {
  key: 'node-wallet-transaction',
  version: 2,
  stack: 'node-express',
  category: 'data-integrity',
  concepts: ['node.transactions'],
  tier: 3,
  scenarioDomains: ['wallet-payments', 'ride-sharing', 'event-tickets', 'food-ordering'],
  whyItMatters: 'Database transactions guarantee atomicity and prevent partial balance updates or double-spend conditions.',
  starterRequires: ['node.express', 'node.prisma', 'node.service-layer'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/services/wallet.service.ts', 'src/controllers/wallet.controller.ts'],
  acceptanceCriteriaStructure: [
    'Execute debit from source account and credit to destination account within a single database transaction',
    'Roll back all changes if destination account is invalid or source balance is insufficient',
  ],
  testChecklistStructure: [
    'Successful transfer adjusts both balances and logs transaction record in single commit',
    'Mid-transaction failure reverts source debit and preserves original balances',
  ],
  estimatedMinutes: 60,
};
