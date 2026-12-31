import type { TicketTemplateV2 } from '../index.js';

export const djangoPermissionInheritanceTemplateV2: TicketTemplateV2 = {
  key: 'django-permission-inheritance',
  version: 2,
  stack: 'django',
  category: 'auth-and-security',
  concepts: ['django.permissions'],
  tier: 3,
  scenarioDomains: ['school-portal', 'clinic-booking', 'delivery-tracking', 'food-ordering'],
  whyItMatters: 'Access to a nested resource must follow ownership of its parent, so a child route cannot leak another user\'s data.',
  starterRequires: ['django.auth', 'django.related-models', 'django.rest-framework', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: ['core/permissions.py', 'core/views.py'],
  acceptanceCriteriaStructure: [
    'Write a permission that walks from the child object to its parent and checks the request user owns the parent',
    'Scope the nested queryset to the parent as well, so a forged child id returns 404 rather than another user\'s row',
  ],
  testChecklistStructure: [
    'The parent owner can read and change the child, while a non-owner receives 403 or 404',
    'A child id that belongs to another user\'s parent is not reachable through the nested route',
  ],
  estimatedMinutes: 55,
};
