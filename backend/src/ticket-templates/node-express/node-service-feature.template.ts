import type { TicketTemplate } from '../../types/domain.js';
import type { TicketTemplateV2 } from '../index.js';

export const nodeServiceFeatureTemplate: TicketTemplate = {
  key: 'node-service-feature',
  category: 'backend',
  difficulty: 'advanced',
  touchedFiles: [
    'src/services/notes.service.ts',
    'src/controllers/notes.controller.ts',
    'src/routes/notes.routes.ts',
    'tests/notes.test.ts',
  ],
  acceptanceCriteriaStructure: [
    'Implement business logic and data querying methods in notes service',
    'Connect service logic to controller and expose via REST endpoint',
  ],
  testChecklistStructure: [
    'Unit and integration tests verify service logic produces correct output',
    'Edge cases such as empty records and errors are handled and tested',
  ],
};

export const nodeServiceFeatureTemplateV2: TicketTemplateV2 = {
  key: 'node-service-feature',
  version: 2,
  stack: 'node-express',
  category: 'api-design',
  concepts: ['node.routing', 'node.service-layer'],
  tier: 2,
  scenarioDomains: ['clinic-booking', 'inventory', 'ride-sharing', 'school-portal'],
  whyItMatters: 'Decoupling domain logic into service functions keeps controllers thin and simplifies unit testing.',
  starterRequires: ['node.express', 'node.prisma', 'node.service-layer'],
  starterMustNotContain: [],
  touchedFilesHint: [
    'src/services/notes.service.ts',
    'src/controllers/notes.controller.ts',
    'src/routes/notes.routes.ts',
    'tests/notes.test.ts',
  ],
  acceptanceCriteriaStructure: [
    'Implement business logic and data querying methods in notes service',
    'Connect service logic to controller and expose via REST endpoint',
  ],
  testChecklistStructure: [
    'Unit and integration tests verify service logic produces correct output',
    'Edge cases such as empty records and errors are handled and tested',
  ],
  estimatedMinutes: 45,
};
