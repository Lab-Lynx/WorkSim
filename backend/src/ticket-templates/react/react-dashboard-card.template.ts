import type { TicketTemplate } from '../../types/domain.js';
import type { TicketTemplateV2 } from '../index.js';

export const reactDashboardCardTemplate: TicketTemplate = {
  key: 'react-dashboard-card',
  category: 'frontend',
  difficulty: 'advanced',
  touchedFiles: [
    'src/components/ui/card.tsx',
    'src/pages/home-page.tsx',
    'src/app/routes.test.tsx',
  ],
  acceptanceCriteriaStructure: [
    'Compose a structured dashboard widget utilizing CardHeader, CardTitle, and CardContent',
    'Implement responsive layout and error/empty state fallbacks within the view',
  ],
  testChecklistStructure: [
    'Integration test verifies card component renders required headings and sections',
    'Test verifies state changes update the card content appropriately',
  ],
};

export const reactDashboardCardTemplateV2: TicketTemplateV2 = {
  key: 'react-dashboard-card',
  version: 2,
  stack: 'react',
  category: 'ui-components',
  concepts: ['react.props', 'react.conditional-lists'],
  tier: 1,
  scenarioDomains: ['inventory', 'delivery-tracking', 'wallet-payments', 'clinic-booking'],
  whyItMatters: 'Card components summarize key metrics and collection items for at-a-glance dashboard views.',
  starterRequires: ['react.components', 'react.props', 'react.ui-components'],
  starterMustNotContain: [],
  touchedFilesHint: [
    'src/components/ui/card.tsx',
    'src/pages/home-page.tsx',
    'src/app/routes.test.tsx',
  ],
  acceptanceCriteriaStructure: [
    'Compose a structured dashboard widget utilizing CardHeader, CardTitle, and CardContent',
    'Implement responsive layout and error/empty state fallbacks within the view',
  ],
  testChecklistStructure: [
    'Integration test verifies card component renders required headings and sections',
    'Test verifies state changes update the card content appropriately',
  ],
  estimatedMinutes: 30,
};
