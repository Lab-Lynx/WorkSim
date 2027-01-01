import type { TicketTemplateV2 } from '../index.js';

export const reactUndoRedoTemplateV2: TicketTemplateV2 = {
  key: 'react-undo-redo',
  version: 2,
  stack: 'react',
  category: 'data-and-state',
  concepts: ['react.state-management'],
  tier: 3,
  scenarioDomains: ['event-tickets', 'school-portal', 'food-ordering', 'clinic-booking'],
  whyItMatters: 'Undo and redo let users recover from mistakes, which needs one history of state rather than scattered copies.',
  starterRequires: ['react.components', 'react.vitest', 'react.testing-library'],
  starterMustNotContain: [],
  touchedFilesHint: ['src/hooks/use-undo-redo.ts', 'src/components/editor-toolbar.tsx'],
  acceptanceCriteriaStructure: [
    'Model edits as past, present, and future in one reducer so undo and redo move the present between the stacks',
    'Discard the future stack when a new edit follows an undo, and disable each button when its stack is empty',
  ],
  testChecklistStructure: [
    'Undo then redo returns to the exact state that preceded the undo',
    'A new edit after an undo clears the redo history so redo is disabled',
  ],
  estimatedMinutes: 55,
};
