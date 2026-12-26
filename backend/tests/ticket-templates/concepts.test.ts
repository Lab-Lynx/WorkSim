import { describe, it, expect } from 'vitest';
import {
  CONCEPTS,
  CROSS_STACK_TAGS,
  TOPIC_CATEGORIES,
  getConcept,
  getConceptName,
  hasConcept,
  getConceptsByStack,
  getHighestConceptLevel,
  isCrossStackTag,
  isTopicCategory,
  type ConceptId,
  type CrossStackTag,
} from '../../src/ticket-templates/concepts.js';

describe('ticket-templates/concepts.ts (PB-018, Doc 15 §15.2, FR-81, TC-94)', () => {
  it('contains exactly 30 concepts across React (11), Node/Express (11), and Django (8)', () => {
    expect(CONCEPTS.length).toBe(30);

    const reactConcepts = getConceptsByStack('react');
    const nodeConcepts = getConceptsByStack('node-express');
    const djangoConcepts = getConceptsByStack('django');

    expect(reactConcepts.length).toBe(11);
    expect(nodeConcepts.length).toBe(11);
    expect(djangoConcepts.length).toBe(8);
  });

  it('every concept has a valid id, level (1, 2, or 3), meaning, reviewFocus, and stack', () => {
    const ids = new Set<string>();

    for (const concept of CONCEPTS) {
      expect(concept.id).toBeTruthy();
      expect(ids.has(concept.id)).toBe(false); // Unique IDs
      ids.add(concept.id);

      expect([1, 2, 3]).toContain(concept.level);
      expect(typeof concept.meaning).toBe('string');
      expect(concept.meaning.length).toBeGreaterThan(0);
      expect(typeof concept.reviewFocus).toBe('string');
      expect(concept.reviewFocus.length).toBeGreaterThan(0);
      expect(['react', 'node-express', 'django']).toContain(concept.stack);
    }
  });

  describe('React concepts (Doc 15 §15.2)', () => {
    const expectedReact: Record<string, { level: 1 | 2 | 3; meaning: string; reviewFocus: string }> = {
      'react.props': {
        level: 1,
        meaning: 'Components, props, composition',
        reviewFocus: 'Props are typed and used, no copy-paste components',
      },
      'react.events': {
        level: 1,
        meaning: 'Event handlers, controlled behaviour',
        reviewFocus: 'Handlers are small and named well',
      },
      'react.conditional-lists': {
        level: 1,
        meaning: 'Conditional rendering, lists with keys',
        reviewFocus: 'Stable keys, empty states handled',
      },
      'react.forms': {
        level: 2,
        meaning: 'Controlled forms and validation',
        reviewFocus: 'Errors shown per field, submit disabled while sending',
      },
      'react.data-fetching': {
        level: 2,
        meaning: 'Effects, loading and error states, caching',
        reviewFocus: 'No fetch in a loose effect without cleanup, all three states shown',
      },
      'react.routing': {
        level: 2,
        meaning: 'Routes, URL params, search params',
        reviewFocus: 'State that belongs in the URL is in the URL',
      },
      'react.state-management': {
        level: 3,
        meaning: 'Shared and derived state, reducers or a store',
        reviewFocus: 'One source of truth, derived values are not stored twice',
      },
      'react.optimistic-updates': {
        level: 3,
        meaning: 'Optimistic UI, rollback, cache invalidation',
        reviewFocus: 'Rollback on failure, no stale data after success',
      },
      'react.custom-hooks': {
        level: 3,
        meaning: 'Extracting reusable logic',
        reviewFocus: 'Hook has one job, tested on its own',
      },
      'react.performance': {
        level: 3,
        meaning: 'Memoization, code splitting, avoiding rerenders',
        reviewFocus: 'Changes are measured or justified',
      },
      'react.accessibility': {
        level: 3,
        meaning: 'Focus, labels, keyboard use',
        reviewFocus: 'Works with keyboard only, labels present',
      },
    };

    it('defines all 11 React concepts with exact level, meaning, and reviewFocus', () => {
      for (const [id, spec] of Object.entries(expectedReact)) {
        const concept = getConcept(id);
        expect(concept, `Concept ${id} should exist`).toBeDefined();
        expect(concept!.level).toBe(spec.level);
        expect(concept!.meaning).toBe(spec.meaning);
        expect(concept!.reviewFocus).toBe(spec.reviewFocus);
        expect(concept!.stack).toBe('react');
      }
    });
  });

  describe('Node and Express concepts (Doc 15 §15.2)', () => {
    const expectedNode: Record<string, { level: 1 | 2 | 3; meaning: string; reviewFocus: string }> = {
      'node.routing': {
        level: 1,
        meaning: 'Routes, controllers, responses',
        reviewFocus: 'Thin controllers, right status codes',
      },
      'node.validation': {
        level: 1,
        meaning: 'Input validation with a schema',
        reviewFocus: 'Every input validated, clear messages',
      },
      'node.error-handling': {
        level: 1,
        meaning: 'Consistent errors',
        reviewFocus: 'One error shape, no stack traces to the client',
      },
      'node.service-layer': {
        level: 2,
        meaning: 'Business logic outside controllers',
        reviewFocus: 'No database calls in controllers',
      },
      'node.pagination': {
        level: 2,
        meaning: 'Pagination, filtering, sorting',
        reviewFocus: 'Limits enforced, stable order',
      },
      'node.authentication': {
        level: 2,
        meaning: 'Password hashing, login, tokens',
        reviewFocus: 'Hashing, generic errors, no secrets in logs',
      },
      'node.authorization': {
        level: 3,
        meaning: 'Roles and ownership checks',
        reviewFocus: 'Checked on the server for every route',
      },
      'node.sessions-security': {
        level: 3,
        meaning: 'Cookies, refresh rotation, CSRF',
        reviewFocus: 'Secure cookie flags, single-use refresh',
      },
      'node.transactions': {
        level: 3,
        meaning: 'Database transactions and data integrity',
        reviewFocus: 'All steps in one transaction, errors roll back',
      },
      'node.rate-limiting': {
        level: 3,
        meaning: 'Limits and abuse control',
        reviewFocus: 'Limits per user and per IP',
      },
      'node.idempotency': {
        level: 3,
        meaning: 'Safe retries, webhooks',
        reviewFocus: 'Same request twice gives one effect',
      },
    };

    it('defines all 11 Node and Express concepts with exact level, meaning, and reviewFocus', () => {
      for (const [id, spec] of Object.entries(expectedNode)) {
        const concept = getConcept(id);
        expect(concept, `Concept ${id} should exist`).toBeDefined();
        expect(concept!.level).toBe(spec.level);
        expect(concept!.meaning).toBe(spec.meaning);
        expect(concept!.reviewFocus).toBe(spec.reviewFocus);
        expect(concept!.stack).toBe('node-express');
      }
    });
  });

  describe('Django concepts (Doc 15 §15.2)', () => {
    const expectedDjango: Record<string, { level: 1 | 2 | 3; meaning: string; reviewFocus: string }> = {
      'django.models': {
        level: 1,
        meaning: 'Models and migrations',
        reviewFocus: 'Right field types, a migration included',
      },
      'django.views-urls': {
        level: 1,
        meaning: 'Views, URLs, responses',
        reviewFocus: 'Correct methods and status codes',
      },
      'django.serializers': {
        level: 2,
        meaning: 'Serializers and validation',
        reviewFocus: 'Validation in the serializer, not the view',
      },
      'django.filtering': {
        level: 2,
        meaning: 'Filtering, search, pagination',
        reviewFocus: 'Queryset built safely, limits enforced',
      },
      'django.custom-actions': {
        level: 2,
        meaning: 'Extra actions on resources',
        reviewFocus: 'Uses permissions, returns clear errors',
      },
      'django.permissions': {
        level: 3,
        meaning: 'Object-level permissions, auth',
        reviewFocus: 'Users cannot read or change others\' objects',
      },
      'django.query-optimization': {
        level: 3,
        meaning: 'select_related, prefetch_related, indexes',
        reviewFocus: 'Query count goes down, shown by a test',
      },
      'django.transactions': {
        level: 3,
        meaning: 'atomic, data integrity',
        reviewFocus: 'Partial writes cannot happen',
      },
    };

    it('defines all 8 Django concepts with exact level, meaning, and reviewFocus', () => {
      for (const [id, spec] of Object.entries(expectedDjango)) {
        const concept = getConcept(id);
        expect(concept, `Concept ${id} should exist`).toBeDefined();
        expect(concept!.level).toBe(spec.level);
        expect(concept!.meaning).toBe(spec.meaning);
        expect(concept!.reviewFocus).toBe(spec.reviewFocus);
        expect(concept!.stack).toBe('django');
      }
    });
  });

  describe('Cross-stack tags and Topic categories (Doc 15 §15.2)', () => {
    it('defines the 6 cross-stack tags', () => {
      const expectedTags: CrossStackTag[] = [
        'testing',
        'debugging',
        'refactoring',
        'security-fix',
        'code-review',
        'git-pr-hygiene',
      ];
      expect(CROSS_STACK_TAGS).toEqual(expectedTags);

      for (const tag of expectedTags) {
        expect(isCrossStackTag(tag)).toBe(true);
      }
      expect(isCrossStackTag('react.props')).toBe(false);
      expect(isCrossStackTag('unknown-tag')).toBe(false);
    });

    it('defines the 9 topic categories', () => {
      const expectedCategories = [
        'ui-components',
        'forms',
        'data-and-state',
        'routing',
        'api-design',
        'auth-and-security',
        'data-integrity',
        'testing-and-debugging',
        'performance',
      ];
      expect(TOPIC_CATEGORIES).toEqual(expectedCategories);

      for (const cat of expectedCategories) {
        expect(isTopicCategory(cat)).toBe(true);
      }
      expect(isTopicCategory('frontend')).toBe(false);
      expect(isTopicCategory('backend')).toBe(false);
    });
  });

  describe('getHighestConceptLevel (Doc 15 §15.2 & §15.3, TC-93)', () => {
    it('calculates highest concept level correctly', () => {
      expect(getHighestConceptLevel(['react.props' as ConceptId])).toBe(1);
      expect(getHighestConceptLevel(['react.props' as ConceptId, 'react.forms' as ConceptId])).toBe(2);
      expect(getHighestConceptLevel(['node.routing' as ConceptId, 'node.transactions' as ConceptId])).toBe(3);
    });

    it('cross-stack tags never set or affect the tier by themselves (Doc 15 §15.2)', () => {
      // Cross-stack tags combined with Level 1 concept stays Level 1
      expect(getHighestConceptLevel(['react.props', 'debugging' as CrossStackTag])).toBe(1);
      expect(getHighestConceptLevel(['node.routing', 'security-fix' as CrossStackTag, 'testing' as CrossStackTag])).toBe(1);

      // Only cross-stack tags without concepts throws
      expect(() => getHighestConceptLevel(['debugging' as CrossStackTag])).toThrow(/No valid concepts/);
    });
  });

  describe('hasConcept', () => {
    it('returns true for existing concept and false for non-existent', () => {
      expect(hasConcept('react.props')).toBe(true);
      expect(hasConcept('node.routing')).toBe(true);
      expect(hasConcept('django.models')).toBe(true);
      expect(hasConcept('invalid.concept')).toBe(false);
      expect(hasConcept('debugging')).toBe(false); // tag, not concept
    });
  });

  it('getConceptName returns the plain name for concepts, tags and unknown IDs', () => {
    expect(getConceptName('react.state-management')).toBe('state management');
    expect(getConceptName('node.routing')).toBe('routing');
    expect(getConceptName('django.views-urls')).toBe('views and URLs');
    expect(getConceptName('node.sessions-security')).toBe('sessions and security');
    expect(getConceptName('react.conditional-lists')).toBe('conditional rendering and lists');
    expect(getConceptName('security-fix')).toBe('security fix');
    expect(getConceptName('react.retired-idea')).toBe('retired idea');
  });
});
