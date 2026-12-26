import type { TicketTemplate } from '../../types/domain.js';
import type { TicketTemplateV2 } from '../index.js';

export const reactAddNavigationPageTemplate: TicketTemplate = {
  key: 'react-add-navigation-page',
  category: 'frontend',
  difficulty: 'intermediate',
  touchedFiles: [
    'src/components/layout/app-layout.tsx',
    'src/app/routes.tsx',
    'src/app/routes.test.tsx',
  ],
  acceptanceCriteriaStructure: [
    'Define a new route in the router children array',
    'Add corresponding navigation link in AppLayout with active state indicator',
  ],
  testChecklistStructure: [
    'Test verifies navigation link renders with active aria-current state when at the route',
    'Test verifies navigating to the route renders the page without throwing 404',
  ],
};

export const reactAddNavigationPageTemplateV2: TicketTemplateV2 = {
  key: 'react-add-navigation-page',
  version: 2,
  stack: 'react',
  category: 'routing',
  concepts: ['react.props', 'react.conditional-lists'],
  tier: 1,
  scenarioDomains: ['clinic-booking', 'school-portal', 'library', 'event-tickets'],
  whyItMatters: 'Navigation links and pages organize applications into clear, discoverable sections.',
  starterRequires: ['react.router', 'react.components', 'react.props'],
  starterMustNotContain: [],
  touchedFilesHint: [
    'src/components/layout/app-layout.tsx',
    'src/app/routes.tsx',
    'src/app/routes.test.tsx',
  ],
  acceptanceCriteriaStructure: [
    'Define a new route in the router children array',
    'Add corresponding navigation link in AppLayout with active state indicator',
  ],
  testChecklistStructure: [
    'Test verifies navigation link renders with active aria-current state when at the route',
    'Test verifies navigating to the route renders the page without throwing 404',
  ],
  estimatedMinutes: 35,
};
