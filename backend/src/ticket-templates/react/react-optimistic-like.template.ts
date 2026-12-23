import type { TicketTemplateV2 } from '../index.js';

export const reactOptimisticLikeTemplateV2: TicketTemplateV2 = {
  key: 'react-optimistic-like',
  version: 2,
  stack: 'react',
  category: 'data-and-state',
  concepts: ['react.optimistic-updates'],
  tier: 3,
  scenarioDomains: ['food-ordering', 'ride-sharing', 'event-tickets', 'delivery-tracking'],
  whyItMatters: 'Optimistic updates make the UI feel instant while handling network failures safely with rollback.',
  starterRequires: ['react.api-client', 'react.components', 'react.props'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/components/like-button.tsx', 'src/services/api.ts'],
  acceptanceCriteriaStructure: [
    'Update the UI like count and active state immediately on click',
    'Roll back to previous state and display an error toast if the backend mutation rejects',
  ],
  testChecklistStructure: [
    'State updates immediately upon click before API promise resolves',
    'State reverts to original value when API returns network or server error',
  ],
  estimatedMinutes: 55,
};
