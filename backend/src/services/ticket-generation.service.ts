import { createHash } from 'node:crypto';
import type {
  TicketContent,
  TicketGenerationContext,
  TicketTemplate,
  TicketTemplateSelection,
} from '../types/domain.js';
import { TicketStatus } from '@prisma/client';
import { prisma } from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import logger from '../utils/logger.js';
import * as gemini from '../integrations/gemini.js';
import {
  loadTicketTemplate as lookupTemplate,
  getAllTicketTemplatesV2,
  type TemplateStack,
  type TicketTemplateV2,
} from '../ticket-templates/index.js';

export type TicketTemplateSelectionStrategy = (
  userId: string,
) => Promise<TicketTemplateSelection> | TicketTemplateSelection;

/** Load a team-authored template; unknown keys fail loudly (Doc 8). */
export const loadTicketTemplate = (templateKey: string): TicketTemplate => {
  return lookupTemplate(templateKey);
};

const STARTER_TO_STACK: Record<string, TemplateStack> = {
  react: 'react',
  node_express: 'node-express',
  django: 'django',
};

/**
 * Doc 15 §15.4 / FR-83: Deterministic selection rule based on user stack, completed count,
 * and abandoned count.
 */
const defaultSelectionStrategy: TicketTemplateSelectionStrategy = async (
  userId: string,
): Promise<TicketTemplateSelection> => {
  const allTemplatesV2 = getAllTicketTemplatesV2();
  if (allTemplatesV2.length === 0) {
    throw new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'No ticket templates configured');
  }

  const repo = await prisma.starterRepo.findUnique({
    where: { userId },
    select: { starterTemplate: true },
  });

  const userStack = repo?.starterTemplate ? STARTER_TO_STACK[repo.starterTemplate] : undefined;
  const stackTemplates = userStack
    ? allTemplatesV2.filter((t) => t.stack === userStack)
    : allTemplatesV2;
  const candidates = stackTemplates.length > 0 ? stackTemplates : allTemplatesV2;

  // Retrieve user tickets
  const userTickets = await prisma.ticket.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      status: true,
      templateKey: true,
      content: true,
      createdAt: true,
      completedAt: true,
      abandonedAt: true,
    },
  });

  // Done tickets
  const doneTickets = userTickets.filter(
    (t) => t.status === TicketStatus.done || t.status === undefined,
  );
  const completed = doneTickets.length;
  const doneKeys = new Set(doneTickets.map((t) => t.templateKey));

  // Abandoned tickets
  const abandonedTickets = userTickets.filter(
    (t) => t.status === TicketStatus.abandoned,
  );
  const abandonedCount = abandonedTickets.length;
  const mostRecentlyAbandoned = [...abandonedTickets].sort((a, b) => {
    const aTime = a.abandonedAt?.getTime() ?? a.createdAt.getTime();
    const bTime = b.abandonedAt?.getTime() ?? b.createdAt.getTime();
    return bTime - aTime;
  })[0];
  const mostRecentlyAbandonedKey = mostRecentlyAbandoned?.templateKey;

  // Recent tickets for previous domain & last 3 tickets
  const previousTicket = userTickets[0];
  const previousDomain =
    previousTicket &&
    typeof previousTicket.content === 'object' &&
    previousTicket.content !== null &&
    'scenarioDomain' in previousTicket.content
      ? String((previousTicket.content as Record<string, unknown>).scenarioDomain)
      : undefined;

  const last3TemplateKeys = new Set(
    userTickets.slice(0, 3).map((t) => t.templateKey),
  );

  // Target tier based on completed count (Doc 15 §15.4 / A-95)
  // completed 0 or 1 -> Tier 1; 2 or 3 -> Tier 2; 4+ -> Tier 3
  const targetTier: 1 | 2 | 3 = completed <= 1 ? 1 : completed <= 3 ? 2 : 3;

  const getAvailablePoolForTier = (tier: 1 | 2 | 3): TicketTemplateV2[] =>
    candidates.filter(
      (t) =>
        t.tier === tier &&
        !doneKeys.has(t.key) &&
        t.key !== mostRecentlyAbandonedKey,
    );

  let pool: TicketTemplateV2[] = [];
  if (targetTier === 1) {
    pool = getAvailablePoolForTier(1);
    if (pool.length === 0) {
      pool = getAvailablePoolForTier(2);
      if (pool.length === 0) {
        pool = getAvailablePoolForTier(3);
      }
    }
  } else if (targetTier === 2) {
    pool = getAvailablePoolForTier(2);
    if (pool.length === 0) {
      pool = getAvailablePoolForTier(3);
    }
  } else {
    pool = getAvailablePoolForTier(3);
  }

  if (pool.length === 0) {
    logger.warn('template_pool_exhausted');
    const tier3Candidates = candidates.filter((t) => t.tier === 3);
    const notInLast3 = tier3Candidates.filter((t) => !last3TemplateKeys.has(t.key));
    pool = notInLast3.length > 0 ? notInLast3 : tier3Candidates;
    if (pool.length === 0) {
      pool = candidates;
    }
  }

  // Canonical sort by key for deterministic indexing
  pool.sort((a, b) => a.key.localeCompare(b.key));

  const hashInput = `${userId}:${completed}:${abandonedCount}`;
  const hash = createHash('sha256').update(hashInput).digest();
  const hashNumber = hash.readUInt32BE(0);

  const selectedTemplate = pool[hashNumber % pool.length]!;

  let availableDomains = (selectedTemplate.scenarioDomains ?? []).filter(
    (d) => d !== previousDomain,
  );
  if (availableDomains.length === 0) {
    availableDomains = [...(selectedTemplate.scenarioDomains ?? ['general'])];
  }
  const domainIndex = hashNumber % availableDomains.length;
  const selectedDomain = availableDomains[domainIndex]!;

  return {
    templateKey: selectedTemplate.key,
    templateVersion: selectedTemplate.version,
    tier: selectedTemplate.tier,
    concepts: [...selectedTemplate.concepts],
    scenarioDomain: selectedDomain,
    whyItMatters: selectedTemplate.whyItMatters,
  };
};

let currentSelectionStrategy: TicketTemplateSelectionStrategy = defaultSelectionStrategy;

export const setTicketTemplateSelectionStrategy = (
  strategy: TicketTemplateSelectionStrategy,
): void => {
  currentSelectionStrategy = strategy;
};

export const resetTicketTemplateSelectionStrategy = (): void => {
  currentSelectionStrategy = defaultSelectionStrategy;
};

/**
 * Q-09 selection is unsettled — keep strategy isolated in one function.
 * Default: first registry entry (deterministic, swappable in tests or future strategy).
 */
export const selectNextTicketTemplate = async (
  userId: string,
): Promise<TicketTemplateSelection> => {
  return await currentSelectionStrategy(userId);
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const MAX_GENERATED_TITLE_CHARS = 240;
const MAX_GENERATED_SCENARIO_CHARS = 4_000;
const MAX_GENERATED_ITEM_CHARS = 1_000;
const MAX_GENERATED_ITEMS = 30;

const validateTicketContent = (
  content: unknown,
  template: TicketTemplate,
  context?: TicketGenerationContext,
): TicketContent => {
  if (!content || typeof content !== 'object' || Array.isArray(content)) {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'Could not generate a ticket, please try again',
    );
  }

  const raw = content as Record<string, unknown>;

  const requiredFields = [
    'title',
    'scenario',
    'category',
    'difficulty',
    'touchedFiles',
    'acceptanceCriteria',
    'testChecklist',
  ] as const;

  for (const key of requiredFields) {
    if (raw[key] === undefined || raw[key] === null) {
      throw new ApiError(
        HTTP_STATUS.BAD_GATEWAY,
        'Could not generate a ticket, please try again',
      );
    }
  }

  if (
    typeof raw.title !== 'string' ||
    typeof raw.scenario !== 'string' ||
    typeof raw.category !== 'string' ||
    typeof raw.difficulty !== 'string' ||
    !isStringArray(raw.touchedFiles) ||
    !isStringArray(raw.acceptanceCriteria) ||
    !isStringArray(raw.testChecklist)
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'Could not generate a ticket, please try again',
    );
  }

  if (
    raw.title.length > MAX_GENERATED_TITLE_CHARS ||
    raw.scenario.length > MAX_GENERATED_SCENARIO_CHARS ||
    raw.acceptanceCriteria.length > MAX_GENERATED_ITEMS ||
    raw.testChecklist.length > MAX_GENERATED_ITEMS ||
    raw.acceptanceCriteria.some((item) => item.length > MAX_GENERATED_ITEM_CHARS) ||
    raw.testChecklist.some((item) => item.length > MAX_GENERATED_ITEM_CHARS)
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'Could not generate a ticket, please try again',
    );
  }

  // Fixed structure fields must match the template (Doc 8 / FR-31 / TC-106).
  if (
    raw.category !== template.category ||
    raw.difficulty !== template.difficulty ||
    raw.touchedFiles.length !== template.touchedFiles.length ||
    raw.touchedFiles.some((f, i) => f !== template.touchedFiles[i])
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'Could not generate a ticket, please try again',
    );
  }

  // Model cannot contradict fixed tier, concepts, or scenarioDomain (Doc 15 §15.1 / TC-106).
  if (
    (context?.tier !== undefined && raw.tier !== undefined && raw.tier !== context.tier) ||
    (context?.scenarioDomain !== undefined &&
      raw.scenarioDomain !== undefined &&
      raw.scenarioDomain !== context.scenarioDomain)
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'Could not generate a ticket, please try again',
    );
  }

  // Strip extra fields and return clean TicketContent
  return {
    title: raw.title,
    scenario: raw.scenario,
    category: template.category,
    difficulty: template.difficulty,
    touchedFiles: [...template.touchedFiles],
    acceptanceCriteria: [...raw.acceptanceCriteria],
    testChecklist: [...raw.testChecklist],
    ...(context?.tier !== undefined ? { tier: context.tier } : {}),
    ...(context?.concepts !== undefined ? { concepts: [...context.concepts] } : {}),
    ...(context?.scenarioDomain !== undefined ? { scenarioDomain: context.scenarioDomain } : {}),
    ...(context?.whyItMatters !== undefined ? { whyItMatters: context.whyItMatters } : {}),
  };
};

export const generateTicketContent = async (
  template: TicketTemplate,
  context: TicketGenerationContext,
): Promise<TicketContent> => {
  try {
    const raw = await (gemini.generateTicketWording as (
      t: TicketTemplate,
      c?: TicketGenerationContext,
    ) => Promise<unknown>)(template, context);
    return validateTicketContent(raw, template, context);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      'Could not generate a ticket, please try again',
    );
  }
};
