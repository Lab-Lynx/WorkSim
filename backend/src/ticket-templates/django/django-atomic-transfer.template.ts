import type { TicketTemplateV2 } from '../index.js';

export const djangoAtomicTransferTemplateV2: TicketTemplateV2 = {
  key: 'django-atomic-transfer',
  version: 3,
  stack: 'django',
  category: 'data-integrity',
  concepts: ['django.transactions'],
  tier: 3,
  scenarioDomains: ['wallet-payments', 'event-tickets', 'ride-sharing', 'food-ordering'],
  whyItMatters: 'Transaction atomicity ensures database updates across multiple models commit or rollback together.',
  starterRequires: ['django.models', 'django.rest-framework', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: ['core/services.py', 'core/views.py'],
  acceptanceCriteriaStructure: [
    'Wrap multi-model balance or inventory transfer in transaction.atomic() context',
    'Ensure exceptions trigger automatic database rollback preventing partial writes',
  ],
  testChecklistStructure: [
    'Valid transfer modifies both model records in single atomic commit',
    'Simulated failure inside transaction rolls back all partial database changes',
  ],
  estimatedMinutes: 50,
};
