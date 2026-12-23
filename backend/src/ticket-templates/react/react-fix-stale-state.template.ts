import type { TicketTemplateV2 } from '../index.js';

export const reactFixStaleStateTemplateV2: TicketTemplateV2 = {
  key: 'react-fix-stale-state',
  version: 2,
  stack: 'react',
  category: 'testing-and-debugging',
  concepts: ['react.state-management'],
  tier: 3,
  scenarioDomains: ['ride-sharing', 'clinic-booking', 'delivery-tracking', 'wallet-payments'],
  whyItMatters: 'Stale closures in callbacks cause subtle race conditions and outdated display data in asynchronous flows.',
  starterRequires: ['react.components', 'react.vitest', 'react.testing-library'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/components/timer-tracker.tsx', 'src/tests/timer-tracker.test.tsx'],
  acceptanceCriteriaStructure: [
    'Resolve stale closure bug in polling/interval callback by utilizing functional updater or ref',
    'Ensure all existing failing unit tests pass without introducing memory leaks',
  ],
  testChecklistStructure: [
    'State updates correctly across multiple tick iterations without resetting',
    'Component unmount terminates timers and avoids state updates on unmounted component',
  ],
  estimatedMinutes: 45,
};
