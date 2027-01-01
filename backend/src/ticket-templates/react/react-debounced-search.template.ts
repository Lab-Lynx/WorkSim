import type { TicketTemplateV2 } from '../index.js';

export const reactDebouncedSearchTemplateV2: TicketTemplateV2 = {
  key: 'react-debounced-search',
  version: 2,
  stack: 'react',
  category: 'data-and-state',
  concepts: ['react.data-fetching', 'react.custom-hooks'],
  tier: 3,
  scenarioDomains: ['library', 'inventory', 'food-ordering', 'ride-sharing'],
  whyItMatters: 'Debounced search must show the result for the latest query, never a slow earlier response that happens to resolve last.',
  starterRequires: ['react.components', 'react.api-client', 'react.vitest'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/hooks/use-debounced-search.ts', 'src/components/search-box.tsx'],
  acceptanceCriteriaStructure: [
    'Extract a reusable hook that debounces the query and fetches results as the user types',
    'Ignore responses from superseded queries so the newest query always wins, and cancel pending work on unmount',
  ],
  testChecklistStructure: [
    'A later query whose response arrives before an earlier slow query still shows the later results',
    'Rapid typing fires one request per settled query, not one per keystroke',
  ],
  ambiguity: {
    slot: 'Behaviour for an empty query',
    clarification: 'An empty or whitespace-only query should clear the results and make no request.',
  },
  estimatedMinutes: 55,
};
