import type { TicketTemplateV2 } from '../index.js';

export const reactSharedCartStateTemplateV2: TicketTemplateV2 = {
  key: 'react-shared-cart-state',
  version: 2,
  stack: 'react',
  category: 'data-and-state',
  concepts: ['react.props', 'react.state-management'],
  tier: 3,
  scenarioDomains: ['food-ordering', 'event-tickets', 'inventory', 'wallet-payments'],
  whyItMatters: 'Shared state keeps cart and balance indicators synchronized across unrelated components without prop drilling.',
  starterRequires: ['react.components', 'react.props', 'react.api-client'],
  starterMustNotContain: ['react.global-store'],
  touchedFilesHint: ['src/context/cart-context.tsx', 'src/components/cart-drawer.tsx', 'src/components/header.tsx'],
  acceptanceCriteriaStructure: [
    'Create a dedicated CartProvider maintaining item quantities and running totals',
    'Header badge and cart drawer stay reactive to item additions, edits, and removals',
  ],
  testChecklistStructure: [
    'Adding items updates header cart count immediately',
    'Removing all items updates state to zero and triggers empty cart view',
  ],
  ambiguity: {
    slot: 'Badge behavior on zero items',
    clarification: 'The cart badge should be hidden completely when the cart contains 0 items.',
  },
  estimatedMinutes: 60,
};
