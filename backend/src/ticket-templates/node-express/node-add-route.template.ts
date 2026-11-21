import type { TicketTemplate } from '../../types/domain.js';
import type { TicketTemplateV2 } from '../index.js';

export const nodeAddRouteTemplate: TicketTemplate = {
  key: 'node-add-route',
  category: 'backend',
  difficulty: 'beginner',
  touchedFiles: [
    'src/routes/index.ts',
    'src/routes/notes.routes.ts',
    'src/controllers/notes.controller.ts',
  ],
  acceptanceCriteriaStructure: [
    'Define the endpoint path in the Express router',
    'Implement the controller handler returning a structured JSON response',
  ],
  testChecklistStructure: [
    'Route returns 200 with expected response payload',
    'Route handles missing parameters with appropriate HTTP status',
  ],
};

export const nodeAddRouteTemplateV2: TicketTemplateV2 = {
  key: 'node-add-route',
  version: 2,
  stack: 'node-express',
  category: 'routing',
  concepts: ['node.routing'],
  tier: 1,
  scenarioDomains: ['clinic-booking', 'delivery-tracking', 'school-portal', 'wallet-payments'],
  whyItMatters: 'Modular routes and clean controllers ensure backend endpoints remain maintainable and predictable.',
  starterRequires: ['node.express', 'node.vitest', 'node.supertest'],
  starterMustNotContain: [],
  touchedFilesHint: [
    'src/routes/index.ts',
    'src/routes/notes.routes.ts',
    'src/controllers/notes.controller.ts',
  ],
  acceptanceCriteriaStructure: [
    'Define the endpoint path in the Express router',
    'Implement the controller handler returning a structured JSON response',
  ],
  testChecklistStructure: [
    'Route returns 200 with expected response payload',
    'Route handles missing parameters with appropriate HTTP status',
  ],
  estimatedMinutes: 30,
};
