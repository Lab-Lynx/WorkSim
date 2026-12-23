import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HTTP_STATUS } from '../../src/constants/index.js';
import { TicketStatus } from '@prisma/client';
import logger from '../../src/utils/logger.js';
import {
  getAllTicketTemplates,
  getAllTicketTemplatesV2,
  ticketTemplateSchema,
} from '../../src/ticket-templates/index.js';

const generateTicketWording = vi.fn();
const callTicketGenerationModel = vi.fn();
const starterRepoFindUnique = vi.fn();
const ticketFindMany = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: {
    starterRepo: { findUnique: starterRepoFindUnique },
    ticket: { findMany: ticketFindMany },
  },
}));

vi.mock('../../src/integrations/gemini.js', () => ({
  generateTicketWording,
  callTicketGenerationModel,
}));

const {
  loadTicketTemplate,
  selectNextTicketTemplate,
  setTicketTemplateSelectionStrategy,
  resetTicketTemplateSelectionStrategy,
  generateTicketContent,
} = await import('../../src/services/ticket-generation.service.js');

const template = loadTicketTemplate('react-add-button');

describe('ticket-generation.service (Doc 8 §8.7; Doc 9 §9.2.7; FR-31)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    starterRepoFindUnique.mockResolvedValue({ starterTemplate: 'react' });
    ticketFindMany.mockResolvedValue([]);
    if (typeof resetTicketTemplateSelectionStrategy === 'function') {
      resetTicketTemplateSelectionStrategy();
    }
  });

  describe('loadTicketTemplate (Doc 8 §8.7, Doc 9 §9.2.7)', () => {
    it('loadTicketTemplate — known key returns typed template with fixed structure', () => {
      const loaded = loadTicketTemplate('react-add-button');
      expect(loaded.key).toBe('react-add-button');
      expect(loaded.category).toBe('frontend');
      expect(loaded.difficulty).toBe('beginner');
      expect(Array.isArray(loaded.touchedFiles)).toBe(true);
      expect(loaded.touchedFiles.length).toBeGreaterThan(0);
      expect(Array.isArray(loaded.acceptanceCriteriaStructure)).toBe(true);
      expect(loaded.acceptanceCriteriaStructure.length).toBeGreaterThan(0);
      expect(Array.isArray(loaded.testChecklistStructure)).toBe(true);
      expect(loaded.testChecklistStructure.length).toBeGreaterThan(0);
    });

    it('loadTicketTemplate — unknown key fails loudly with 500 error', () => {
      expect(() => loadTicketTemplate('nope')).toThrow(
        expect.objectContaining({
          statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
          message: expect.stringContaining('Unknown ticket template: nope'),
        }),
      );
    });

    it('loadTicketTemplate — malformed / empty key fails loudly with 500 error', () => {
      expect(() => loadTicketTemplate('')).toThrow(
        expect.objectContaining({
          statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        }),
      );
      expect(() => loadTicketTemplate(null as unknown as string)).toThrow(
        expect.objectContaining({
          statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        }),
      );
    });

    it('every shipped template is valid against schema', () => {
      const templates = getAllTicketTemplates();
      expect(templates.length).toBeGreaterThanOrEqual(9);
      for (const t of templates) {
        const parsed = ticketTemplateSchema.safeParse(t);
        expect(parsed.success).toBe(true);
      }
    });
  });

  describe('selectNextTicketTemplate (Q-09, Doc 8 §8.7, Doc 9 §9.2.7)', () => {
    it('selectNextTicketTemplate — returns a loadable key', async () => {
      const selection = await selectNextTicketTemplate('user-1');
      expect(selection).toBeDefined();
      expect(typeof selection.templateKey).toBe('string');
      const loaded = loadTicketTemplate(selection.templateKey);
      expect(loaded.key).toBe(selection.templateKey);
    });

    it('selectNextTicketTemplate — strategy is swappable', async () => {
      expect(typeof setTicketTemplateSelectionStrategy).toBe('function');
      setTicketTemplateSelectionStrategy((userId) => {
        expect(userId).toBe('user-swappable');
        return { templateKey: 'django-custom-action' };
      });

      const selection = await selectNextTicketTemplate('user-swappable');
      expect(selection.templateKey).toBe('django-custom-action');
    });

    it('selectNextTicketTemplate — no side effects (no DB writes)', async () => {
      const selection = await selectNextTicketTemplate('user-no-writes');
      expect(selection).toBeDefined();
    });

    it.each([
      ['react', 'react-'],
      ['node_express', 'node-'],
      ['django', 'django-'],
    ])('selectNextTicketTemplate — %s repo only gets %s templates', async (stack, prefix) => {
      starterRepoFindUnique.mockResolvedValue({ starterTemplate: stack });
      const selection = await selectNextTicketTemplate('user-stack');
      expect(selection.templateKey.startsWith(prefix)).toBe(true);
    });

    it('selectNextTicketTemplate — skips templates the user already completed', async () => {
      starterRepoFindUnique.mockResolvedValue({ starterTemplate: 'node_express' });
      ticketFindMany.mockResolvedValue([{ templateKey: 'node-add-route' }]);
      const selection = await selectNextTicketTemplate('user-done-one');
      expect(selection.templateKey.startsWith('node-')).toBe(true);
      expect(selection.templateKey).not.toBe('node-add-route');
    });

    it('selectNextTicketTemplate — falls back to all templates when no repo exists', async () => {
      starterRepoFindUnique.mockResolvedValue(null);
      const selection = await selectNextTicketTemplate('user-no-repo');
      expect(loadTicketTemplate(selection.templateKey).key).toBe(selection.templateKey);
    });

    describe('Doc 15 §15.4 / FR-83 fixed selection rule (TC-98..TC-103)', () => {
      it('TC-98: Same inputs give the same template and the same scenario domain', async () => {
        starterRepoFindUnique.mockResolvedValue({ starterTemplate: 'react' });
        ticketFindMany.mockResolvedValue([]);

        const first = await selectNextTicketTemplate('user-tc98');
        const second = await selectNextTicketTemplate('user-tc98');

        expect(first.templateKey).toBe(second.templateKey);
        expect(first.scenarioDomain).toBe(second.scenarioDomain);
        expect(first.tier).toBe(1);
        expect(Array.isArray(first.concepts)).toBe(true);
        expect(first.templateVersion).toBe(2);
      });

      it.each([
        [0, 1],
        [1, 1],
        [2, 2],
        [3, 2],
        [4, 3],
        [5, 3],
      ])('TC-99: Tier boundaries: completed %d gives Tier %d', async (completedCount, expectedTier) => {
        starterRepoFindUnique.mockResolvedValue({ starterTemplate: 'react' });
        const doneTickets = Array.from({ length: completedCount }, (_, i) => ({
          status: TicketStatus.done,
          templateKey: `other-ticket-${i}`,
          createdAt: new Date(Date.now() - (i + 1) * 1000),
        }));
        ticketFindMany.mockResolvedValue(doneTickets);

        const selection = await selectNextTicketTemplate('user-tc99');
        expect(selection.tier).toBe(expectedTier);
      });

      it('TC-100: A user is not given a template they already finished', async () => {
        starterRepoFindUnique.mockResolvedValue({ starterTemplate: 'react' });
        ticketFindMany.mockResolvedValue([
          {
            status: TicketStatus.done,
            templateKey: 'react-add-button',
            createdAt: new Date(),
          },
        ]);

        const selection = await selectNextTicketTemplate('user-tc100');
        expect(selection.templateKey).not.toBe('react-add-button');
      });

      it('TC-101: After abandoning, the next ticket is a different template', async () => {
        starterRepoFindUnique.mockResolvedValue({ starterTemplate: 'react' });
        ticketFindMany.mockResolvedValue([]);
        const first = await selectNextTicketTemplate('user-tc101');

        // Abandon first template
        ticketFindMany.mockResolvedValue([
          {
            status: TicketStatus.abandoned,
            templateKey: first.templateKey,
            createdAt: new Date(),
            abandonedAt: new Date(),
          },
        ]);

        const second = await selectNextTicketTemplate('user-tc101');
        expect(second.templateKey).not.toBe(first.templateKey);
      });

      it('TC-102: An empty pool moves up a tier, and an empty Tier 3 pool logs template_pool_exhausted', async () => {
        starterRepoFindUnique.mockResolvedValue({ starterTemplate: 'react' });
        const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => logger);

        // User is at Tier 1 (completed = 0), but all Tier 1 react templates are finished
        const tier1React = getAllTicketTemplatesV2().filter(
          (t) => t.stack === 'react' && t.tier === 1,
        );
        ticketFindMany.mockResolvedValue(
          tier1React.map((t) => ({
            status: TicketStatus.done,
            templateKey: t.key,
            createdAt: new Date(),
          })),
        );

        // Moves up to Tier 2
        const selectionT2 = await selectNextTicketTemplate('user-empty-tier1');
        expect(selectionT2.tier).toBe(2);

        // When all Tier 1, 2, and 3 are finished, Tier 3 pool is exhausted
        const allReact = getAllTicketTemplatesV2().filter((t) => t.stack === 'react');
        ticketFindMany.mockResolvedValue(
          allReact.map((t) => ({
            status: TicketStatus.done,
            templateKey: t.key,
            createdAt: new Date(),
          })),
        );

        const selectionT3 = await selectNextTicketTemplate('user-empty-all');
        expect(selectionT3.tier).toBe(3);
        expect(warnSpy).toHaveBeenCalledWith('template_pool_exhausted');
        warnSpy.mockRestore();
      });

      it('TC-103: The scenario domain differs from the user\'s previous ticket', async () => {
        starterRepoFindUnique.mockResolvedValue({ starterTemplate: 'react' });
        ticketFindMany.mockResolvedValue([]);
        const first = await selectNextTicketTemplate('user-tc103');

        // Previous ticket had first.scenarioDomain
        ticketFindMany.mockResolvedValue([
          {
            status: TicketStatus.done,
            templateKey: first.templateKey,
            content: { scenarioDomain: first.scenarioDomain },
            createdAt: new Date(),
          },
        ]);

        const second = await selectNextTicketTemplate('user-tc103');
        expect(second.scenarioDomain).not.toBe(first.scenarioDomain);
      });
    });
  });

  describe('generateTicketContent (Doc 8 §8.7, Doc 9 §9.2.7; FR-31; D-14)', () => {
    it('generateTicketContent — valid Gemini output returns TicketContent with matching structure', async () => {
      generateTicketWording.mockResolvedValue({
        title: 'Add button to dashboard',
        scenario: 'User needs an accessible action button',
        category: template.category,
        difficulty: template.difficulty,
        touchedFiles: [...template.touchedFiles],
        acceptanceCriteria: ['Button must be visible', 'Click triggers action'],
        testChecklist: ['Unit test passes', 'Accessibility test passes'],
      });

      const content = await generateTicketContent(template, {
        userId: 'u1',
        starterTemplate: 'react',
      });

      expect(content.title).toBe('Add button to dashboard');
      expect(content.scenario).toBe('User needs an accessible action button');
      expect(content.category).toBe(template.category);
      expect(content.difficulty).toBe(template.difficulty);
      expect(content.touchedFiles).toEqual(template.touchedFiles);
      expect(content.acceptanceCriteria).toEqual([
        'Button must be visible',
        'Click triggers action',
      ]);
      expect(content.testChecklist).toEqual([
        'Unit test passes',
        'Accessibility test passes',
      ]);
    });

    it('TC-106: generateTicketContent — content contradicts context tier throws 502', async () => {
      generateTicketWording.mockResolvedValue({
        title: 'Title',
        scenario: 'Scenario',
        category: template.category,
        difficulty: template.difficulty,
        touchedFiles: [...template.touchedFiles],
        acceptanceCriteria: ['Criteria'],
        testChecklist: ['Checklist'],
        tier: 3, // context tier is 1
      });

      await expect(
        generateTicketContent(template, {
          userId: 'u1',
          starterTemplate: 'react',
          tier: 1,
          concepts: ['react.props'],
          scenarioDomain: 'e-commerce',
          whyItMatters: 'Why it matters line',
        }),
      ).rejects.toMatchObject({
        statusCode: HTTP_STATUS.BAD_GATEWAY,
      });
    });

    it('TC-106: generateTicketContent — valid output preserves tier, concepts, domain, and whyItMatters', async () => {
      generateTicketWording.mockResolvedValue({
        title: 'Title',
        scenario: 'Scenario',
        category: template.category,
        difficulty: template.difficulty,
        touchedFiles: [...template.touchedFiles],
        acceptanceCriteria: ['Criteria'],
        testChecklist: ['Checklist'],
      });

      const content = await generateTicketContent(template, {
        userId: 'u1',
        starterTemplate: 'react',
        tier: 1,
        concepts: ['react.props'],
        scenarioDomain: 'e-commerce',
        whyItMatters: 'Why it matters line',
      });

      expect(content.tier).toBe(1);
      expect(content.concepts).toEqual(['react.props']);
      expect(content.scenarioDomain).toBe('e-commerce');
      expect(content.whyItMatters).toBe('Why it matters line');
    });

    it('generateTicketContent — missing field throws 502 validation error', async () => {
      generateTicketWording.mockResolvedValue({
        title: 'Incomplete ticket',
        scenario: 'Missing checklist',
        category: template.category,
        difficulty: template.difficulty,
        touchedFiles: [...template.touchedFiles],
        acceptanceCriteria: ['Something'],
        // testChecklist is missing
      });

      await expect(
        generateTicketContent(template, { userId: 'u1', starterTemplate: 'react' }),
      ).rejects.toMatchObject({
        statusCode: HTTP_STATUS.BAD_GATEWAY,
        message: 'Could not generate a ticket, please try again',
      });
    });

    it('generateTicketContent — extra fields are stripped and never returned', async () => {
      generateTicketWording.mockResolvedValue({
        title: 'Title',
        scenario: 'Scenario',
        category: template.category,
        difficulty: template.difficulty,
        touchedFiles: [...template.touchedFiles],
        acceptanceCriteria: ['Valid criteria'],
        testChecklist: ['Valid checklist'],
        extraDisallowedField: 'injected value',
        anotherExtra: 12345,
      });

      const content = await generateTicketContent(template, {
        userId: 'u1',
        starterTemplate: 'react',
      });

      expect(content).not.toHaveProperty('extraDisallowedField');
      expect(content).not.toHaveProperty('anotherExtra');
      expect(Object.keys(content).sort()).toEqual([
        'acceptanceCriteria',
        'category',
        'difficulty',
        'scenario',
        'testChecklist',
        'title',
        'touchedFiles',
      ]);
    });

    it('generateTicketContent — content contradicts template difficulty', async () => {
      generateTicketWording.mockResolvedValue({
        title: 'Contradictory',
        scenario: 'Scenario',
        category: template.category,
        difficulty: 'advanced', // template is beginner
        touchedFiles: [...template.touchedFiles],
        acceptanceCriteria: ['Criteria'],
        testChecklist: ['Checklist'],
      });

      await expect(
        generateTicketContent(template, { userId: 'u1', starterTemplate: 'react' }),
      ).rejects.toMatchObject({
        statusCode: HTTP_STATUS.BAD_GATEWAY,
      });
    });

    it('generateTicketContent — content contradicts template category', async () => {
      generateTicketWording.mockResolvedValue({
        title: 'Contradictory category',
        scenario: 'Scenario',
        category: 'backend', // template is frontend
        difficulty: template.difficulty,
        touchedFiles: [...template.touchedFiles],
        acceptanceCriteria: ['Criteria'],
        testChecklist: ['Checklist'],
      });

      await expect(
        generateTicketContent(template, { userId: 'u1', starterTemplate: 'react' }),
      ).rejects.toMatchObject({
        statusCode: HTTP_STATUS.BAD_GATEWAY,
      });
    });

    it('generateTicketContent — content contradicts template touchedFiles', async () => {
      generateTicketWording.mockResolvedValue({
        title: 'Contradictory touched files',
        scenario: 'Scenario',
        category: template.category,
        difficulty: template.difficulty,
        touchedFiles: ['some/other/file.tsx'],
        acceptanceCriteria: ['Criteria'],
        testChecklist: ['Checklist'],
      });

      await expect(
        generateTicketContent(template, { userId: 'u1', starterTemplate: 'react' }),
      ).rejects.toMatchObject({
        statusCode: HTTP_STATUS.BAD_GATEWAY,
      });
    });

    it('generateTicketContent — non-JSON / non-object output throws 502', async () => {
      generateTicketWording.mockResolvedValue('Here is your ticket: title is Foo');

      await expect(
        generateTicketContent(template, { userId: 'u1', starterTemplate: 'react' }),
      ).rejects.toMatchObject({
        statusCode: HTTP_STATUS.BAD_GATEWAY,
        message: 'Could not generate a ticket, please try again',
      });
    });

    it('generateTicketContent — provider failure or timeout maps to 502 (D-14)', async () => {
      generateTicketWording.mockRejectedValue(new Error('Gateway timeout from Gemini provider'));

      await expect(
        generateTicketContent(template, { userId: 'u1', starterTemplate: 'react' }),
      ).rejects.toMatchObject({
        statusCode: HTTP_STATUS.BAD_GATEWAY,
        message: 'Could not generate a ticket, please try again',
      });
    });

    it('generateTicketContent — key not leaked when provider error includes sentinel key', async () => {
      const sentinelKey = 'ci-gemini-sentinel-key-SECRET-12345';
      generateTicketWording.mockRejectedValue(
        new Error(`Failed to authenticate with key: ${sentinelKey}`),
      );

      try {
        await generateTicketContent(template, {
          userId: 'u1',
          starterTemplate: 'react',
        });
        expect.unreachable('Should have thrown ApiError');
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        expect(message).not.toContain(sentinelKey);
        expect(message).toBe('Could not generate a ticket, please try again');
      }
    });
  });
});
