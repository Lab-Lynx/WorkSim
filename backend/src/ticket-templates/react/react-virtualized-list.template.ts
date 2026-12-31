import type { TicketTemplateV2 } from '../index.js';

export const reactVirtualizedListTemplateV2: TicketTemplateV2 = {
  key: 'react-virtualized-list',
  version: 2,
  stack: 'react',
  category: 'performance',
  concepts: ['react.performance'],
  tier: 3,
  scenarioDomains: ['inventory', 'library', 'delivery-tracking', 'event-tickets'],
  whyItMatters: 'Rendering only the rows in view keeps a list of thousands smooth instead of mounting every row at once.',
  starterRequires: ['react.components', 'react.vitest', 'react.testing-library'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/components/virtual-list.tsx', 'src/hooks/use-visible-range.ts'],
  acceptanceCriteriaStructure: [
    'Render only the rows inside the viewport plus a small overscan, positioned at their real offsets',
    'Keep the scrollbar size and position correct by sizing the scroll area to the full item count',
  ],
  testChecklistStructure: [
    'A list of thousands of items mounts only a small, bounded number of row nodes',
    'Scrolling to the middle and the end shows the correct rows with no gaps or overlap',
  ],
  estimatedMinutes: 60,
};
