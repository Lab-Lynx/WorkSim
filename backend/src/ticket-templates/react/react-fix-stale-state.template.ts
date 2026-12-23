import type { TicketTemplateV2 } from '../index.js';

export const reactFixStaleStateTemplateV2: TicketTemplateV2 = {
  key: 'react-fix-stale-state',
  version: 3,
  stack: 'react',
  category: 'testing-and-debugging',
  concepts: ['react.state-management'],
  tier: 3,
  scenarioDomains: ['ride-sharing', 'clinic-booking', 'delivery-tracking', 'wallet-payments'],
  whyItMatters: 'Stale closures in callbacks cause subtle race conditions and outdated display data in asynchronous flows.',
  starterRequires: ['react.components', 'react.vitest', 'react.testing-library'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/components/timer-tracker.tsx', 'src/components/timer-tracker.test.tsx'],
  acceptanceCriteriaStructure: [
    'Build a tracker that updates itself on an interval and always shows the newest value, with a functional update or a ref instead of a stale closure',
    'Stop the interval when the component unmounts or its settings change, so no timer keeps running',
  ],
  testChecklistStructure: [
    'State updates correctly across multiple tick iterations without resetting',
    'Component unmount terminates timers and avoids state updates on unmounted component',
  ],
  estimatedMinutes: 45,
};
