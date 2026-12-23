import type { TicketTemplateV2 } from '../index.js';

export const djangoFixNPlusOneTemplateV2: TicketTemplateV2 = {
  key: 'django-fix-n-plus-one',
  version: 3,
  stack: 'django',
  category: 'performance',
  concepts: ['django.query-optimization'],
  tier: 3,
  scenarioDomains: ['library', 'inventory', 'event-tickets', 'food-ordering'],
  whyItMatters: 'Optimizing N+1 query patterns with select_related and prefetch_related drastically reduces database latency.',
  starterRequires: ['django.models', 'django.related-models', 'django.rest-framework', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: ['core/views.py', 'core/tests/test_performance.py'],
  acceptanceCriteriaStructure: [
    'Modify QuerySet evaluation using select_related / prefetch_related to eliminate redundant foreign key lookups',
    'Demonstrate query count reduction using django.test.utils.CaptureQueriesContext',
  ],
  testChecklistStructure: [
    'View executes a fixed constant number of database queries regardless of list size',
    'Endpoint response serialization remains identical to previous implementation',
  ],
  estimatedMinutes: 55,
};
