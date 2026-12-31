import type { TicketTemplateV2 } from '../index.js';

export const djangoBulkOperationsTemplateV2: TicketTemplateV2 = {
  key: 'django-bulk-operations',
  version: 2,
  stack: 'django',
  category: 'performance',
  concepts: ['django.query-optimization'],
  tier: 3,
  scenarioDomains: ['inventory', 'library', 'school-portal', 'delivery-tracking'],
  whyItMatters: 'Writing many rows with bulk_create and bulk_update turns one query per row into a few batched queries.',
  starterRequires: ['django.models', 'django.rest-framework', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: ['core/services.py', 'core/tests/test_performance.py'],
  acceptanceCriteriaStructure: [
    'Replace a per-row save loop with bulk_create / bulk_update using a bounded batch_size',
    'Keep the write atomic and handle a row that clashes with a unique constraint instead of aborting the whole batch',
  ],
  testChecklistStructure: [
    'Importing N rows runs a small constant number of queries regardless of N, shown with CaptureQueriesContext',
    'A duplicate row in the input is handled as specified and does not corrupt the rest of the batch',
  ],
  ambiguity: {
    slot: 'What to do with a row that duplicates an existing unique key',
    clarification: 'Skip duplicate rows with ignore_conflicts and report how many were skipped; do not fail the whole import.',
  },
  estimatedMinutes: 55,
};
