import type { TicketTemplateV2 } from '../index.js';

export const djangoSelectForUpdateTemplateV2: TicketTemplateV2 = {
  key: 'django-select-for-update',
  version: 2,
  stack: 'django',
  category: 'data-integrity',
  concepts: ['django.transactions'],
  tier: 3,
  scenarioDomains: ['event-tickets', 'inventory', 'wallet-payments', 'ride-sharing'],
  whyItMatters: 'Locking the row with select_for_update stops two concurrent requests from both passing a stock or balance check and overselling.',
  starterRequires: ['django.models', 'django.rest-framework', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: ['core/services.py', 'core/views.py'],
  acceptanceCriteriaStructure: [
    'Read the contended row with select_for_update() inside transaction.atomic() before checking and decrementing it',
    'Reject the request when the remaining count is not enough, so the stored total can never go below zero',
  ],
  testChecklistStructure: [
    'Concurrent decrements never drive the counter negative and reject once the stock runs out',
    'The select_for_update read runs inside an atomic block so the lock is held until commit',
  ],
  estimatedMinutes: 55,
};
