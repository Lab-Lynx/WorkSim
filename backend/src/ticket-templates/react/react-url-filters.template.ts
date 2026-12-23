import type { TicketTemplateV2 } from '../index.js';

export const reactUrlFiltersTemplateV2: TicketTemplateV2 = {
  key: 'react-url-filters',
  version: 3,
  stack: 'react',
  category: 'routing',
  concepts: ['react.routing', 'react.data-fetching'],
  tier: 2,
  scenarioDomains: ['inventory', 'food-ordering', 'delivery-tracking', 'library'],
  whyItMatters: 'Storing filter parameters in URLs makes filtered views shareable and bookmarkable.',
  starterRequires: ['react.router', 'react.api-client', 'react.components'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/components/filter-bar.tsx', 'src/pages/catalog.tsx'],
  acceptanceCriteriaStructure: [
    'The starter has no server: put sample data behind an async function in src/features, so a real API can replace it later',
    'Synchronize category and sort filter selections with URL query search parameters',
    'Fetch catalog items based on current search parameters and handle browser back/forward buttons',
  ],
  testChecklistStructure: [
    'Updating filter updates URL query parameters without reloading',
    'Directly loading URL with query params initializes filter inputs and data fetch',
  ],
  estimatedMinutes: 50,
};
