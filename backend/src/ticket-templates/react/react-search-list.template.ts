import type { TicketTemplateV2 } from '../index.js';

export const reactSearchListTemplateV2: TicketTemplateV2 = {
  key: 'react-search-list',
  version: 3,
  stack: 'react',
  category: 'data-and-state',
  concepts: ['react.data-fetching'],
  tier: 2,
  scenarioDomains: ['clinic-booking', 'school-portal', 'inventory', 'library'],
  whyItMatters: 'Searchable lists provide fast discovery while gracefully handling loading, empty, and network error states.',
  starterRequires: ['react.api-client', 'react.components', 'react.props'],
  starterMustNotContain: ['react.global-store'],
  touchedFilesHint: ['src/components/search-list.tsx', 'src/pages/items-page.tsx'],
  acceptanceCriteriaStructure: [
    'The starter has no server: put sample data behind an async function in src/features, so a real API can replace it later',
    'Debounce user search queries and fetch matching records from the API',
    'Display loading spinner during fetch, an error banner on failure, and clear empty state when no items match',
  ],
  testChecklistStructure: [
    'Verify loading indicator renders while async query resolves',
    'Verify error state displays with retry affordance on API rejection',
  ],
  estimatedMinutes: 45,
};
