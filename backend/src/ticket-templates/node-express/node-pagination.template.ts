import type { TicketTemplateV2 } from '../index.js';

export const nodePaginationTemplateV2: TicketTemplateV2 = {
  key: 'node-pagination',
  version: 2,
  stack: 'node-express',
  category: 'api-design',
  concepts: ['node.pagination', 'node.service-layer'],
  tier: 2,
  scenarioDomains: ['library', 'inventory', 'event-tickets', 'food-ordering'],
  whyItMatters: 'Pagination and limits prevent memory exhaustion and database overload on large collections.',
  starterRequires: ['node.express', 'node.prisma', 'node.service-layer'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/services/catalog.service.ts', 'src/controllers/catalog.controller.ts'],
  acceptanceCriteriaStructure: [
    'Support page/limit query parameters with maximum limit clamped to 50',
    'Return collection payload alongside metadata (page, limit, total, totalPages)',
  ],
  testChecklistStructure: [
    'Request with page and limit returns correct page slice and pagination metadata',
    'Request with limit above maximum is automatically clamped to allowed maximum',
  ],
  estimatedMinutes: 45,
};
