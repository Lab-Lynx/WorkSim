import type { TicketTemplateV2 } from '../index.js';

export const djangoObjectPermissionsTemplateV2: TicketTemplateV2 = {
  key: 'django-object-permissions',
  version: 3,
  stack: 'django',
  category: 'auth-and-security',
  concepts: ['django.permissions'],
  tier: 3,
  scenarioDomains: ['school-portal', 'wallet-payments', 'clinic-booking', 'delivery-tracking'],
  whyItMatters: 'Object-level permissions prevent IDOR vulnerabilities by verifying user ownership on every resource.',
  starterRequires: ['django.auth', 'django.related-models', 'django.rest-framework', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: ['core/permissions.py', 'core/views.py'],
  acceptanceCriteriaStructure: [
    'Implement BasePermission class with has_object_permission checking object ownership',
    'Return 403 Forbidden when a user attempts to view or update another user\'s private object',
  ],
  testChecklistStructure: [
    'Owner can retrieve and edit their own object with 200 OK',
    'Non-owner request receives 403 Forbidden',
  ],
  estimatedMinutes: 50,
};
