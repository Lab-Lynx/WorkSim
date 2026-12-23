import type { TicketTemplate } from '../../types/domain.js';
import type { TicketTemplateV2 } from '../index.js';

export const reactAddButtonTemplate: TicketTemplate = {
  key: 'react-add-button',
  category: 'frontend',
  difficulty: 'beginner',
  touchedFiles: [
    'src/components/ui/button.tsx',
    'src/pages/home-page.tsx',
  ],
  acceptanceCriteriaStructure: [
    'Add a new button variant or action with accessible styling',
    'Integrate the action into the HomePage component',
  ],
  testChecklistStructure: [
    'Smoke test verifies the button renders with appropriate variant classes on HomePage',
    'Accessible focus and disabled state interactions work correctly',
  ],
};

export const reactAddButtonTemplateV2: TicketTemplateV2 = {
  key: 'react-add-button',
  version: 2,
  stack: 'react',
  category: 'ui-components',
  concepts: ['react.props', 'react.events'],
  tier: 1,
  scenarioDomains: ['clinic-booking', 'delivery-tracking', 'school-portal', 'wallet-payments'],
  whyItMatters: 'Buttons and actions form the primary interactive affordances in web applications.',
  starterRequires: ['react.components', 'react.props', 'react.events', 'react.ui-components'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/components/ui/button.tsx', 'src/pages/home-page.tsx'],
  acceptanceCriteriaStructure: [
    'Add a new button variant or action with accessible styling',
    'Integrate the action into the HomePage component',
  ],
  testChecklistStructure: [
    'Smoke test verifies the button renders with appropriate variant classes on HomePage',
    'Accessible focus and disabled state interactions work correctly',
  ],
  estimatedMinutes: 30,
};
