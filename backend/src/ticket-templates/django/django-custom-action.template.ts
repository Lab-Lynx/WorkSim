import type { TicketTemplate } from '../../types/domain.js';
import type { TicketTemplateV2 } from '../index.js';

export const djangoCustomActionTemplate: TicketTemplate = {
  key: 'django-custom-action',
  category: 'backend',
  difficulty: 'advanced',
  touchedFiles: [
    'core/models.py',
    'core/views.py',
    'core/serializers.py',
    'core/urls.py',
    'core/tests/test_api.py',
  ],
  acceptanceCriteriaStructure: [
    'Implement domain method on the model for state transition or custom action',
    'Add custom REST action endpoint on the viewset with appropriate HTTP status codes',
  ],
  testChecklistStructure: [
    'Test verifies valid action executes state transition and updates timestamps',
    'Test verifies invalid state transition returns 400 Bad Request with descriptive error',
  ],
};

export const djangoCustomActionTemplateV2: TicketTemplateV2 = {
  key: 'django-custom-action',
  version: 2,
  stack: 'django',
  category: 'api-design',
  concepts: ['django.custom-actions'],
  tier: 2,
  scenarioDomains: ['school-portal', 'wallet-payments', 'event-tickets', 'food-ordering'],
  whyItMatters: 'Custom endpoints on resource viewsets allow complex state transitions and business workflows.',
  starterRequires: ['django.models', 'django.rest-framework', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: [
    'core/models.py',
    'core/views.py',
    'core/serializers.py',
    'core/urls.py',
    'core/tests/test_api.py',
  ],
  acceptanceCriteriaStructure: [
    'Implement domain method on the model for state transition or custom action',
    'Add custom REST action endpoint on the viewset with appropriate HTTP status codes',
  ],
  testChecklistStructure: [
    'Test verifies valid action executes state transition and updates timestamps',
    'Test verifies invalid state transition returns 400 Bad Request with descriptive error',
  ],
  estimatedMinutes: 45,
};
