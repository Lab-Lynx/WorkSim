import { describe, it, expect } from 'vitest';
import starterManifest from '../../src/ticket-templates/starter-manifest.json';
import {
  getAllTicketTemplatesV2,
  type TicketTemplateV2,
} from '../../src/ticket-templates/index.js';

describe('ticket-templates/starter-manifest.json (PB-020, Doc 15 §15.3, A-98, TC-96)', () => {
  it('defines starter capabilities for all supported stacks: react, node-express, django', () => {
    expect(starterManifest).toHaveProperty('react');
    expect(starterManifest).toHaveProperty('node-express');
    expect(starterManifest).toHaveProperty('django');

    expect(Array.isArray((starterManifest as any).react)).toBe(true);
    expect(Array.isArray((starterManifest as any)['node-express'])).toBe(true);
    expect(Array.isArray((starterManifest as any).django)).toBe(true);

    expect((starterManifest as any).react.length).toBeGreaterThan(0);
    expect((starterManifest as any)['node-express'].length).toBeGreaterThan(0);
    expect((starterManifest as any).django.length).toBeGreaterThan(0);
  });

  it('validates a sample template against the starter manifest: starterRequires must be present and starterMustNotContain must be absent (TC-96)', () => {
    const manifest = starterManifest as Record<string, string[]>;

    const sampleTemplate: TicketTemplateV2 = {
      key: 'react-shared-cart-state',
      version: 1,
      stack: 'react',
      category: 'data-and-state',
      concepts: ['react.props', 'react.state-management'],
      tier: 3,
      scenarioDomains: ['clinic-booking', 'delivery-tracking', 'wallet-payments'],
      whyItMatters: 'Shared state keeps components in sync without prop drilling or stale values.',
      starterRequires: ['react.router', 'react.api-client'],
      starterMustNotContain: ['react.global-store'],
      acceptanceCriteriaStructure: ['Slot 1'],
      testChecklistStructure: ['Check 1'],
      estimatedMinutes: 45,
    };

    const stackCaps = new Set(manifest[sampleTemplate.stack]);

    // Check starterRequires
    for (const req of sampleTemplate.starterRequires) {
      expect(stackCaps.has(req), `Capability ${req} must be present in ${sampleTemplate.stack} starter manifest`).toBe(true);
    }

    // Check starterMustNotContain
    for (const forbidden of sampleTemplate.starterMustNotContain) {
      expect(stackCaps.has(forbidden), `Capability ${forbidden} must NOT be present in ${sampleTemplate.stack} starter manifest`).toBe(false);
    }
  });

  it('checks every registered V2 template satisfies starter manifest consistency (TC-96)', () => {
    const manifest = starterManifest as Record<string, string[]>;
    const templates = getAllTicketTemplatesV2();

    for (const template of templates) {
      const stackCaps = new Set(manifest[template.stack] || []);

      for (const req of template.starterRequires) {
        expect(
          stackCaps.has(req),
          `Template ${template.key} requires '${req}', but '${req}' is missing from ${template.stack} manifest`,
        ).toBe(true);
      }

      for (const forbidden of template.starterMustNotContain) {
        expect(
          stackCaps.has(forbidden),
          `Template ${template.key} forbids '${forbidden}', but '${forbidden}' is present in ${template.stack} manifest`,
        ).toBe(false);
      }
    }
  });

  it('file hints use the folders that the starter repositories really have', () => {
    const folders: Record<string, RegExp> = {
      react: /^src\/(app|components|context|features|hooks|lib|pages|stores|test)\//,
      'node-express': /^(prisma|src\/(controllers|lib|middleware|routes|services|types|utils|validators)|tests)\//,
      django: /^(config|core)\//,
    };
    const wrong = getAllTicketTemplatesV2().flatMap((template) =>
      (template.touchedFilesHint ?? [])
        .filter((file) => !folders[template.stack]!.test(file))
        .map((file) => `${template.key}: ${file}`),
    );
    expect(wrong).toEqual([]);
  });
});
