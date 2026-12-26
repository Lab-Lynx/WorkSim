import type { TicketTemplateV2 } from '../index.js';

export const djangoSerializerValidationTemplateV2: TicketTemplateV2 = {
  key: 'django-serializer-validation',
  version: 3,
  stack: 'django',
  category: 'forms',
  concepts: ['django.serializers'],
  tier: 2,
  scenarioDomains: ['wallet-payments', 'school-portal', 'clinic-booking', 'ride-sharing'],
  whyItMatters: 'Serializer validation centralizes business rule enforcement before models are instantiated or updated.',
  starterRequires: ['django.rest-framework', 'django.serializers', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: ['core/serializers.py', 'core/tests/test_serializers.py'],
  acceptanceCriteriaStructure: [
    'Add custom validate_<field> and validate() methods on ModelSerializer',
    'Raise serializers.ValidationError with user-friendly messages for invalid constraints',
  ],
  testChecklistStructure: [
    'Serializer fails validation when constraints are violated with field-keyed error',
    'Valid data deserializes cleanly into validated_data object',
  ],
  estimatedMinutes: 40,
};
