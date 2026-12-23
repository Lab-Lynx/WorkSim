import type { TicketTemplate } from '../../types/domain.js';
import type { TicketTemplateV2 } from '../index.js';

export const djangoTaskFilteringTemplate: TicketTemplate = {
  key: 'django-task-filtering',
  category: 'backend',
  difficulty: 'intermediate',
  touchedFiles: [
    'core/views.py',
    'core/serializers.py',
    'core/tests/test_api.py',
  ],
  acceptanceCriteriaStructure: [
    'Support query parameter filtering on the task list endpoint',
    'Validate query parameters and reject invalid options with 400 Bad Request',
  ],
  testChecklistStructure: [
    'Integration tests verify filtering matches expected records',
    'Integration tests verify invalid or empty parameters are handled properly',
  ],
};

export const djangoTaskFilteringTemplateV2: TicketTemplateV2 = {
  key: 'django-task-filtering',
  version: 2,
  stack: 'django',
  category: 'api-design',
  concepts: ['django.filtering'],
  tier: 2,
  scenarioDomains: ['inventory', 'clinic-booking', 'delivery-tracking', 'library'],
  whyItMatters: 'Filter backends prevent excessive database load and allow users to narrow large result sets efficiently.',
  starterRequires: ['django.models', 'django.rest-framework', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: [
    'core/views.py',
    'core/serializers.py',
    'core/tests/test_api.py',
  ],
  acceptanceCriteriaStructure: [
    'Support query parameter filtering on the task list endpoint',
    'Validate query parameters and reject invalid options with 400 Bad Request',
  ],
  testChecklistStructure: [
    'Integration tests verify filtering matches expected records',
    'Integration tests verify invalid or empty parameters are handled properly',
  ],
  estimatedMinutes: 40,
};
