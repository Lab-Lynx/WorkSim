/**
 * Ticket Template Concept Catalog (Doc 15 §15.2, FR-81)
 *
 * Each concept has an ID, a level (1 foundation, 2 applied, 3 advanced),
 * and reviewFocus: two or three things the evaluator checks for that concept.
 *
 * The catalog lives in this single file in the backend so tickets,
 * evaluator prompts, and certificates all use the same names.
 */

export type Stack = 'react' | 'node-express' | 'django';
export type ConceptLevel = 1 | 2 | 3;

export type ReactConceptId =
  | 'react.props'
  | 'react.events'
  | 'react.conditional-lists'
  | 'react.forms'
  | 'react.data-fetching'
  | 'react.routing'
  | 'react.state-management'
  | 'react.optimistic-updates'
  | 'react.custom-hooks'
  | 'react.performance'
  | 'react.accessibility';

export type NodeConceptId =
  | 'node.routing'
  | 'node.validation'
  | 'node.error-handling'
  | 'node.service-layer'
  | 'node.pagination'
  | 'node.authentication'
  | 'node.authorization'
  | 'node.sessions-security'
  | 'node.transactions'
  | 'node.rate-limiting'
  | 'node.idempotency';

export type DjangoConceptId =
  | 'django.models'
  | 'django.views-urls'
  | 'django.serializers'
  | 'django.filtering'
  | 'django.custom-actions'
  | 'django.permissions'
  | 'django.query-optimization'
  | 'django.transactions';

export type ConceptId = ReactConceptId | NodeConceptId | DjangoConceptId;

export interface Concept {
  id: ConceptId;
  level: ConceptLevel;
  meaning: string;
  reviewFocus: string;
  stack: Stack;
}

export const CROSS_STACK_TAGS = [
  'testing',
  'debugging',
  'refactoring',
  'security-fix',
  'code-review',
  'git-pr-hygiene',
] as const;

export type CrossStackTag = (typeof CROSS_STACK_TAGS)[number];

export const TOPIC_CATEGORIES = [
  'ui-components',
  'forms',
  'data-and-state',
  'routing',
  'api-design',
  'auth-and-security',
  'data-integrity',
  'testing-and-debugging',
  'performance',
] as const;

export type TopicCategory = (typeof TOPIC_CATEGORIES)[number];

export const CONCEPTS: readonly Concept[] = [
  // --- React (11 concepts) ---
  {
    id: 'react.props',
    level: 1,
    meaning: 'Components, props, composition',
    reviewFocus: 'Props are typed and used, no copy-paste components',
    stack: 'react',
  },
  {
    id: 'react.events',
    level: 1,
    meaning: 'Event handlers, controlled behaviour',
    reviewFocus: 'Handlers are small and named well',
    stack: 'react',
  },
  {
    id: 'react.conditional-lists',
    level: 1,
    meaning: 'Conditional rendering, lists with keys',
    reviewFocus: 'Stable keys, empty states handled',
    stack: 'react',
  },
  {
    id: 'react.forms',
    level: 2,
    meaning: 'Controlled forms and validation',
    reviewFocus: 'Errors shown per field, submit disabled while sending',
    stack: 'react',
  },
  {
    id: 'react.data-fetching',
    level: 2,
    meaning: 'Effects, loading and error states, caching',
    reviewFocus: 'No fetch in a loose effect without cleanup, all three states shown',
    stack: 'react',
  },
  {
    id: 'react.routing',
    level: 2,
    meaning: 'Routes, URL params, search params',
    reviewFocus: 'State that belongs in the URL is in the URL',
    stack: 'react',
  },
  {
    id: 'react.state-management',
    level: 3,
    meaning: 'Shared and derived state, reducers or a store',
    reviewFocus: 'One source of truth, derived values are not stored twice',
    stack: 'react',
  },
  {
    id: 'react.optimistic-updates',
    level: 3,
    meaning: 'Optimistic UI, rollback, cache invalidation',
    reviewFocus: 'Rollback on failure, no stale data after success',
    stack: 'react',
  },
  {
    id: 'react.custom-hooks',
    level: 3,
    meaning: 'Extracting reusable logic',
    reviewFocus: 'Hook has one job, tested on its own',
    stack: 'react',
  },
  {
    id: 'react.performance',
    level: 3,
    meaning: 'Memoization, code splitting, avoiding rerenders',
    reviewFocus: 'Changes are measured or justified',
    stack: 'react',
  },
  {
    id: 'react.accessibility',
    level: 3,
    meaning: 'Focus, labels, keyboard use',
    reviewFocus: 'Works with keyboard only, labels present',
    stack: 'react',
  },

  // --- Node and Express (11 concepts) ---
  {
    id: 'node.routing',
    level: 1,
    meaning: 'Routes, controllers, responses',
    reviewFocus: 'Thin controllers, right status codes',
    stack: 'node-express',
  },
  {
    id: 'node.validation',
    level: 1,
    meaning: 'Input validation with a schema',
    reviewFocus: 'Every input validated, clear messages',
    stack: 'node-express',
  },
  {
    id: 'node.error-handling',
    level: 1,
    meaning: 'Consistent errors',
    reviewFocus: 'One error shape, no stack traces to the client',
    stack: 'node-express',
  },
  {
    id: 'node.service-layer',
    level: 2,
    meaning: 'Business logic outside controllers',
    reviewFocus: 'No database calls in controllers',
    stack: 'node-express',
  },
  {
    id: 'node.pagination',
    level: 2,
    meaning: 'Pagination, filtering, sorting',
    reviewFocus: 'Limits enforced, stable order',
    stack: 'node-express',
  },
  {
    id: 'node.authentication',
    level: 2,
    meaning: 'Password hashing, login, tokens',
    reviewFocus: 'Hashing, generic errors, no secrets in logs',
    stack: 'node-express',
  },
  {
    id: 'node.authorization',
    level: 3,
    meaning: 'Roles and ownership checks',
    reviewFocus: 'Checked on the server for every route',
    stack: 'node-express',
  },
  {
    id: 'node.sessions-security',
    level: 3,
    meaning: 'Cookies, refresh rotation, CSRF',
    reviewFocus: 'Secure cookie flags, single-use refresh',
    stack: 'node-express',
  },
  {
    id: 'node.transactions',
    level: 3,
    meaning: 'Database transactions and data integrity',
    reviewFocus: 'All steps in one transaction, errors roll back',
    stack: 'node-express',
  },
  {
    id: 'node.rate-limiting',
    level: 3,
    meaning: 'Limits and abuse control',
    reviewFocus: 'Limits per user and per IP',
    stack: 'node-express',
  },
  {
    id: 'node.idempotency',
    level: 3,
    meaning: 'Safe retries, webhooks',
    reviewFocus: 'Same request twice gives one effect',
    stack: 'node-express',
  },

  // --- Django (8 concepts) ---
  {
    id: 'django.models',
    level: 1,
    meaning: 'Models and migrations',
    reviewFocus: 'Right field types, a migration included',
    stack: 'django',
  },
  {
    id: 'django.views-urls',
    level: 1,
    meaning: 'Views, URLs, responses',
    reviewFocus: 'Correct methods and status codes',
    stack: 'django',
  },
  {
    id: 'django.serializers',
    level: 2,
    meaning: 'Serializers and validation',
    reviewFocus: 'Validation in the serializer, not the view',
    stack: 'django',
  },
  {
    id: 'django.filtering',
    level: 2,
    meaning: 'Filtering, search, pagination',
    reviewFocus: 'Queryset built safely, limits enforced',
    stack: 'django',
  },
  {
    id: 'django.custom-actions',
    level: 2,
    meaning: 'Extra actions on resources',
    reviewFocus: 'Uses permissions, returns clear errors',
    stack: 'django',
  },
  {
    id: 'django.permissions',
    level: 3,
    meaning: 'Object-level permissions, auth',
    reviewFocus: "Users cannot read or change others' objects",
    stack: 'django',
  },
  {
    id: 'django.query-optimization',
    level: 3,
    meaning: 'select_related, prefetch_related, indexes',
    reviewFocus: 'Query count goes down, shown by a test',
    stack: 'django',
  },
  {
    id: 'django.transactions',
    level: 3,
    meaning: 'atomic, data integrity',
    reviewFocus: 'Partial writes cannot happen',
    stack: 'django',
  },
];

const CONCEPT_MAP = new Map<string, Concept>(CONCEPTS.map((c) => [c.id, c]));
const CROSS_STACK_TAG_SET = new Set<string>(CROSS_STACK_TAGS);
const TOPIC_CATEGORY_SET = new Set<string>(TOPIC_CATEGORIES);

export function getConcept(id: string): Concept | undefined {
  return CONCEPT_MAP.get(id);
}

/** Names that read badly when they are made from the ID. */
const SPECIAL_CONCEPT_NAMES: Partial<Record<string, string>> = {
  'react.conditional-lists': 'conditional rendering and lists',
  'node.sessions-security': 'sessions and security',
  'django.views-urls': 'views and URLs',
} satisfies Partial<Record<ConceptId, string>>;

/**
 * Plain name shown to users: 'react.state-management' becomes 'state management' (Doc 14 §14.8).
 * Works for cross-stack tags too, and for IDs that were later removed from the catalog.
 */
export function getConceptName(id: string): string {
  const special = SPECIAL_CONCEPT_NAMES[id];
  if (special) return special;
  return id.slice(id.indexOf('.') + 1).replace(/-/g, ' ');
}

export function hasConcept(id: string): boolean {
  return CONCEPT_MAP.has(id);
}

export function isCrossStackTag(tag: string): tag is CrossStackTag {
  return CROSS_STACK_TAG_SET.has(tag);
}

export function isTopicCategory(cat: string): cat is TopicCategory {
  return TOPIC_CATEGORY_SET.has(cat);
}

export function getConceptsByStack(stack: Stack): Concept[] {
  return CONCEPTS.filter((c) => c.stack === stack);
}

/**
 * The tier is the highest concept level on the ticket (Doc 15 §15.1, §15.2, TC-93).
 * Cross-stack tags never set or affect the tier by themselves.
 */
export function getHighestConceptLevel(conceptIds: (ConceptId | CrossStackTag | string)[]): 1 | 2 | 3 {
  const validLevels: ConceptLevel[] = [];

  for (const id of conceptIds) {
    const concept = getConcept(id);
    if (concept) {
      validLevels.push(concept.level);
    }
  }

  if (validLevels.length === 0) {
    throw new Error(`No valid concepts provided to determine tier level from: ${conceptIds.join(', ')}`);
  }

  return Math.max(...validLevels) as 1 | 2 | 3;
}
