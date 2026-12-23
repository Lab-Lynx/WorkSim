import type { TicketTemplate } from '../../types/domain.js';
import type { TicketTemplateV2 } from '../index.js';

export const djangoAddModelTemplate: TicketTemplate = {
  key: 'django-add-model',
  category: 'backend',
  difficulty: 'beginner',
  touchedFiles: [
    'core/models.py',
    'core/serializers.py',
    'core/tests/test_models.py',
  ],
  acceptanceCriteriaStructure: [
    'Define the model schema with required fields and choices',
    'Expose the new field in the model serializer',
  ],
  testChecklistStructure: [
    'Model migration applies cleanly without errors',
    'Unit tests verify model field defaults and validation rules',
  ],
};

export const djangoAddModelTemplateV2: TicketTemplateV2 = {
  key: 'django-add-model',
  version: 2,
  stack: 'django',
  category: 'data-integrity',
  concepts: ['django.models'],
  tier: 1,
  scenarioDomains: ['clinic-booking', 'delivery-tracking', 'school-portal', 'inventory'],
  whyItMatters: 'Relational models and clean schema migrations establish the foundation of data storage in Django.',
  starterRequires: ['django.models', 'django.sqlite'],
  starterMustNotContain: [],
  touchedFilesHint: [
    'core/models.py',
    'core/serializers.py',
    'core/tests/test_models.py',
  ],
  acceptanceCriteriaStructure: [
    'Define the model schema with required fields and choices',
    'Expose the new field in the model serializer',
  ],
  testChecklistStructure: [
    'Model migration applies cleanly without errors',
    'Unit tests verify model field defaults and validation rules',
  ],
  estimatedMinutes: 30,
};
