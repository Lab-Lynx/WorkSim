import type { TicketTemplate } from '../../types/domain.js';
import type { TicketTemplateV2 } from '../index.js';

export const nodeAddValidationTemplate: TicketTemplate = {
  key: 'node-add-validation',
  category: 'backend',
  difficulty: 'intermediate',
  touchedFiles: [
    'src/validators/notes.validator.ts',
    'src/routes/notes.routes.ts',
    'tests/notes.test.ts',
  ],
  acceptanceCriteriaStructure: [
    'Define schema validation rules using Zod in notes validator',
    'Attach validate middleware to reject invalid request payloads with 400 Bad Request',
  ],
  testChecklistStructure: [
    'Integration test verifies invalid payloads return 400 with descriptive error message',
    'Integration test verifies valid request payloads pass validation successfully',
  ],
};

export const nodeAddValidationTemplateV2: TicketTemplateV2 = {
  key: 'node-add-validation',
  version: 2,
  stack: 'node-express',
  category: 'forms',
  concepts: ['node.validation', 'node.error-handling'],
  tier: 1,
  scenarioDomains: ['school-portal', 'event-tickets', 'library', 'food-ordering'],
  whyItMatters: 'Input validation guards backend services against malformed payloads and injection attacks before processing.',
  starterRequires: ['node.express', 'node.zod', 'node.vitest'],
  starterMustNotContain: [],
  touchedFilesHint: [
    'src/validators/notes.validator.ts',
    'src/routes/notes.routes.ts',
    'tests/notes.test.ts',
  ],
  acceptanceCriteriaStructure: [
    'Define schema validation rules using Zod in notes validator',
    'Attach validate middleware to reject invalid request payloads with 400 Bad Request',
  ],
  testChecklistStructure: [
    'Integration test verifies invalid payloads return 400 with descriptive error message',
    'Integration test verifies valid request payloads pass validation successfully',
  ],
  estimatedMinutes: 35,
};
