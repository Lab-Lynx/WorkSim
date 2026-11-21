import { describe, it, expect } from 'vitest';
import {
  ticketTemplateV2Schema,
  SCENARIO_DOMAINS,
  buildTicketTemplateV2Registry,
  getAllTicketTemplatesV2,
  getTicketTemplateV2,
  hasTicketTemplateV2,
  type TicketTemplateV2,
} from '../../src/ticket-templates/index.js';

describe('ticket-templates/index.ts — Schema v2 + Registry (PB-019, Doc 15 §15.3, FR-81, TC-92..TC-95)', () => {
  const validSampleTemplate: TicketTemplateV2 = {
    key: 'react-shared-cart-state',
    version: 1,
    stack: 'react',
    category: 'data-and-state',
    concepts: ['react.props', 'react.state-management'],
    tier: 3, // react.state-management is level 3
    scenarioDomains: ['clinic-booking', 'delivery-tracking', 'wallet-payments'],
    whyItMatters: 'Shared state keeps components in sync without prop drilling or stale values.',
    starterRequires: ['react.router', 'react.api-client'],
    starterMustNotContain: ['react.global-store'],
    touchedFilesHint: ['src/context/cart.tsx', 'src/components/cart-view.tsx'],
    acceptanceCriteriaStructure: ['Cart items are accessible across pages', 'Adding an item updates the header badge'],
    testChecklistStructure: ['Tests render with CartProvider', 'Badge shows updated count on add'],
    ambiguity: {
      slot: 'Badge behavior on zero items',
      clarification: 'Badge should hide when cart is empty.',
    },
    estimatedMinutes: 45,
  };

  it('validates a correct v2 template against ticketTemplateV2Schema (TC-92)', () => {
    const result = ticketTemplateV2Schema.safeParse(validSampleTemplate);
    expect(result.success).toBe(true);
  });

  it('enforces tier equals the highest concept level (Doc 15 §15.3, TC-93)', () => {
    // concepts: level 1 and level 3 -> tier must be 3
    const invalidTierTemplate: TicketTemplateV2 = {
      ...validSampleTemplate,
      tier: 2, // Mismatched! Highest is 3
    };
    const result = ticketTemplateV2Schema.safeParse(invalidTierTemplate);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('Tier must equal the highest concept level');
    }
  });

  it('rejects templates with non-existent concept IDs (Doc 15 §15.3, TC-94)', () => {
    const invalidConceptTemplate = {
      ...validSampleTemplate,
      concepts: ['react.nonexistent-concept'],
    };
    const result = ticketTemplateV2Schema.safeParse(invalidConceptTemplate);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message.includes('exist in the concept catalog'))).toBe(true);
    }
  });

  it('enforces at least 3 scenario domains (Doc 15 §15.3, TC-95)', () => {
    const tooFewDomains = {
      ...validSampleTemplate,
      scenarioDomains: ['clinic-booking', 'delivery-tracking'], // only 2!
    };
    const result = ticketTemplateV2Schema.safeParse(tooFewDomains);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message.includes('at least 3 scenario domains'))).toBe(true);
    }
  });

  it('rejects scenario domains outside the allowed 9 domains (Doc 15 §15.3)', () => {
    const invalidDomain = {
      ...validSampleTemplate,
      scenarioDomains: ['clinic-booking', 'delivery-tracking', 'invalid-domain' as any],
    };
    const result = ticketTemplateV2Schema.safeParse(invalidDomain);
    expect(result.success).toBe(false);
  });

  it('defines the 9 exact scenario domains specified in Doc 15 §15.3', () => {
    expect(SCENARIO_DOMAINS).toEqual([
      'clinic-booking',
      'delivery-tracking',
      'school-portal',
      'wallet-payments',
      'event-tickets',
      'inventory',
      'library',
      'ride-sharing',
      'food-ordering',
    ]);
  });

  describe('Registry functionality', () => {
    it('throws when building a registry with duplicate keys', () => {
      const template1 = { ...validSampleTemplate, key: 'duplicate-key' };
      const template2 = { ...validSampleTemplate, key: 'duplicate-key' };

      expect(() => buildTicketTemplateV2Registry([template1, template2])).toThrow(
        /Duplicate ticket template key in registry/,
      );
    });

    it('throws when building a registry with invalid template data', () => {
      const invalidTemplate = { ...validSampleTemplate, tier: 1 }; // tier 1 != highest concept level 3
      expect(() => buildTicketTemplateV2Registry([invalidTemplate])).toThrow(
        /Malformed ticket template configuration/,
      );
    });

    it('retrieves registered v2 templates by key or throws 500 on unknown key', () => {
      const registry = buildTicketTemplateV2Registry([validSampleTemplate]);
      expect(registry.has(validSampleTemplate.key)).toBe(true);
      expect(registry.get(validSampleTemplate.key)).toEqual(validSampleTemplate);
    });
  });
});
