import type { TicketTemplateV2 } from '../index.js';

export const reactSignupFormTemplateV2: TicketTemplateV2 = {
  key: 'react-signup-form',
  version: 2,
  stack: 'react',
  category: 'forms',
  concepts: ['react.forms'],
  tier: 2,
  scenarioDomains: ['school-portal', 'wallet-payments', 'event-tickets', 'food-ordering'],
  whyItMatters: 'Controlled form validation catches errors early and provides real-time guidance before submission.',
  starterRequires: ['react.components', 'react.props', 'react.events'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/components/signup-form.tsx', 'src/pages/auth-page.tsx'],
  acceptanceCriteriaStructure: [
    'Enforce field validation rules with inline errors shown per field',
    'Disable submit button while request is in flight',
  ],
  testChecklistStructure: [
    'Shows validation errors when required fields are blank or invalid',
    'Submit button disables on submission until response returns',
  ],
  estimatedMinutes: 40,
};
