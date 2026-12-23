import type { TicketTemplateV2 } from '../index.js';

export const djangoListDetailTemplateV2: TicketTemplateV2 = {
  key: 'django-list-detail',
  version: 3,
  stack: 'django',
  category: 'api-design',
  concepts: ['django.views-urls'],
  tier: 1,
  scenarioDomains: ['library', 'school-portal', 'event-tickets', 'food-ordering'],
  whyItMatters: 'List and detail views mapped to standard URL routes provide restful access to application resources.',
  starterRequires: ['django.models', 'django.rest-framework', 'django.pytest'],
  starterMustNotContain: [],
  touchedFilesHint: ['core/views.py', 'core/urls.py'],
  acceptanceCriteriaStructure: [
    'Define ViewSet or generic views for list and detail representation',
    'Register URL routes returning 200 OK with correct status codes',
  ],
  testChecklistStructure: [
    'GET /api/resources/ returns list of items with 200 status',
    'GET /api/resources/{id}/ returns single item or 404 if missing',
  ],
  estimatedMinutes: 35,
};
