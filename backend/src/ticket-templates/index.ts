import type { StarterTemplate } from '@prisma/client';
import { z } from 'zod';
import type { TicketTemplate } from '../types/domain.js';
import ApiError from '../utils/ApiError.js';
import { HTTP_STATUS } from '../constants/index.js';
import {
  TOPIC_CATEGORIES,
  hasConcept,
  getHighestConceptLevel,
  type TopicCategory,
  type ConceptId,
  type Stack,
} from './concepts.js';

export type { Stack, Stack as TemplateStack };
import {
  reactAddButtonTemplate,
  reactAddNavigationPageTemplate,
  reactDashboardCardTemplate,
  SHIPPED_REACT_TEMPLATES_V2,
} from './react/index.js';
import {
  nodeAddRouteTemplate,
  nodeAddValidationTemplate,
  nodeServiceFeatureTemplate,
  SHIPPED_NODE_TEMPLATES_V2,
} from './node-express/index.js';
import {
  djangoAddModelTemplate,
  djangoTaskFilteringTemplate,
  djangoCustomActionTemplate,
  SHIPPED_DJANGO_TEMPLATES_V2,
} from './django/index.js';

export type { TicketTemplate };
export {
  reactAddButtonTemplate,
  reactAddNavigationPageTemplate,
  reactDashboardCardTemplate,
  nodeAddRouteTemplate,
  nodeAddValidationTemplate,
  nodeServiceFeatureTemplate,
  djangoAddModelTemplate,
  djangoTaskFilteringTemplate,
  djangoCustomActionTemplate,
};

// ==========================================
// Scenario Domains (Doc 15 §15.3, FR-81)
// ==========================================
export const SCENARIO_DOMAINS = [
  'clinic-booking',
  'delivery-tracking',
  'school-portal',
  'wallet-payments',
  'event-tickets',
  'inventory',
  'library',
  'ride-sharing',
  'food-ordering',
] as const;

export type ScenarioDomain = (typeof SCENARIO_DOMAINS)[number];
export const scenarioDomainSchema = z.enum(SCENARIO_DOMAINS);

// ==========================================
// Template Schema V2 (Doc 15 §15.3, FR-81)
// ==========================================
export interface TicketTemplateV2 {
  key: string;                       // e.g. 'react-shared-cart-state'
  version: number;                   // increase when the template changes
  stack: Stack;
  category: TopicCategory;
  concepts: (ConceptId | string)[];  // at least one
  tier: 1 | 2 | 3;                   // must equal the highest concept level (tested)
  scenarioDomains: ScenarioDomain[]; // at least 3
  whyItMatters: string;              // one line, plain words
  starterRequires: string[];         // capabilities the starter repo must contain
  starterMustNotContain: string[];   // capabilities that would make the ticket pointless
  touchedFilesHint?: string[];       // information only, never used for tier
  acceptanceCriteriaStructure: string[]; // skeleton slots
  testChecklistStructure: string[];      // skeleton slots
  ambiguity?: {                      // optional deliberate gap (FR-85)
    slot: string;                    // which requirement is left unclear
    clarification: string;           // what the mentor may say if asked
  };
  estimatedMinutes: number;
}

export const ticketTemplateV2Schema = z
  .object({
    key: z.string().trim().min(1, 'Template key is required'),
    version: z.number().int().positive('Template version must be a positive integer'),
    stack: z.enum(['react', 'node-express', 'django']),
    category: z.enum(TOPIC_CATEGORIES),
    concepts: z
      .array(
        z.string().refine((id) => hasConcept(id), {
          message: 'Every concept ID must exist in the concept catalog',
        }),
      )
      .min(1, 'Concepts must contain at least one concept ID'),
    tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    scenarioDomains: z
      .array(scenarioDomainSchema)
      .min(3, 'Template must specify at least 3 scenario domains'),
    whyItMatters: z.string().trim().min(1, 'whyItMatters is required'),
    starterRequires: z.array(z.string()),
    starterMustNotContain: z.array(z.string()),
    touchedFilesHint: z.array(z.string().trim().min(1)).optional(),
    acceptanceCriteriaStructure: z
      .array(z.string().trim().min(1, 'Acceptance criteria item cannot be empty'))
      .min(1, 'acceptanceCriteriaStructure must contain at least one item'),
    testChecklistStructure: z
      .array(z.string().trim().min(1, 'Test checklist item cannot be empty'))
      .min(1, 'testChecklistStructure must contain at least one item'),
    ambiguity: z
      .object({
        slot: z.string().trim().min(1, 'Ambiguity slot is required'),
        clarification: z.string().trim().min(1, 'Ambiguity clarification is required'),
      })
      .optional(),
    estimatedMinutes: z.number().int().positive('estimatedMinutes must be a positive number'),
  })
  .refine(
    (data) => {
      try {
        const highest = getHighestConceptLevel(data.concepts);
        return data.tier === highest;
      } catch {
        return false;
      }
    },
    {
      message: 'Tier must equal the highest concept level',
      path: ['tier'],
    },
  );

/**
 * Validates a list of V2 templates, verifies uniqueness of keys, and builds a lookup map.
 * Fails loudly with an internal configuration error if duplicate keys or malformed templates exist.
 */
export function buildTicketTemplateV2Registry(
  templates: readonly unknown[],
): Map<string, TicketTemplateV2> {
  const registry = new Map<string, TicketTemplateV2>();

  for (const raw of templates) {
    const parseResult = ticketTemplateV2Schema.safeParse(raw);
    if (!parseResult.success) {
      const issueDetails = parseResult.error.issues
        .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
        .join('; ');
      throw new ApiError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        `Malformed ticket template configuration: ${issueDetails}`,
      );
    }

    const template = parseResult.data as TicketTemplateV2;
    if (registry.has(template.key)) {
      throw new ApiError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        `Duplicate ticket template key in registry: ${template.key}`,
      );
    }

    registry.set(template.key, template);
  }

  return registry;
}

export const SHIPPED_TICKET_TEMPLATES_V2: readonly TicketTemplateV2[] = Object.freeze([
  ...SHIPPED_REACT_TEMPLATES_V2,
  ...SHIPPED_NODE_TEMPLATES_V2,
  ...SHIPPED_DJANGO_TEMPLATES_V2,
]);

let templateV2Registry: Map<string, TicketTemplateV2> = buildTicketTemplateV2Registry(
  SHIPPED_TICKET_TEMPLATES_V2,
);

export function setShippedTicketTemplatesV2(templates: readonly TicketTemplateV2[]): void {
  templateV2Registry = buildTicketTemplateV2Registry(templates);
}

export const getTicketTemplateV2 = (templateKey: string): TicketTemplateV2 => {
  if (!templateKey || typeof templateKey !== 'string') {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      `Invalid or missing templateKey: ${String(templateKey)}`,
    );
  }

  const template = templateV2Registry.get(templateKey);
  if (!template) {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      `Unknown ticket template v2: ${templateKey}`,
    );
  }

  return template;
};

export const hasTicketTemplateV2 = (templateKey: string): boolean => {
  if (!templateKey || typeof templateKey !== 'string') {
    return false;
  }
  return templateV2Registry.has(templateKey);
};

export const getAllTicketTemplatesV2 = (): TicketTemplateV2[] => {
  return Array.from(templateV2Registry.values());
};

// ==========================================
// Legacy V1 Template Support
// ==========================================

export const ticketTemplateSchema = z.object({
  key: z.string().trim().min(1, 'Template key is required'),
  category: z.string().trim().min(1, 'Category is required'),
  difficulty: z.string().trim().min(1, 'Difficulty is required'),
  touchedFiles: z
    .array(z.string().trim().min(1, 'Touched file path cannot be empty'))
    .min(1, 'touchedFiles must contain at least one path'),
  acceptanceCriteriaStructure: z
    .array(z.string().trim().min(1, 'Acceptance criteria item cannot be empty'))
    .min(1, 'acceptanceCriteriaStructure must contain at least one item'),
  testChecklistStructure: z
    .array(z.string().trim().min(1, 'Test checklist item cannot be empty'))
    .min(1, 'testChecklistStructure must contain at least one item'),
});

export const SHIPPED_TICKET_TEMPLATES: readonly TicketTemplate[] = Object.freeze([
  reactAddButtonTemplate,
  reactAddNavigationPageTemplate,
  reactDashboardCardTemplate,
  nodeAddRouteTemplate,
  nodeAddValidationTemplate,
  nodeServiceFeatureTemplate,
  djangoAddModelTemplate,
  djangoTaskFilteringTemplate,
  djangoCustomActionTemplate,
]);

export function buildTicketTemplateRegistry(
  templates: readonly unknown[],
): Map<string, TicketTemplate> {
  const registry = new Map<string, TicketTemplate>();

  for (const raw of templates) {
    const parseResult = ticketTemplateSchema.safeParse(raw);
    if (!parseResult.success) {
      const issueDetails = parseResult.error.issues
        .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
        .join('; ');
      throw new ApiError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        `Malformed ticket template configuration: ${issueDetails}`,
      );
    }

    const template = parseResult.data;
    if (registry.has(template.key)) {
      throw new ApiError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        `Duplicate ticket template key in registry: ${template.key}`,
      );
    }

    registry.set(template.key, template);
  }

  return registry;
}

const templateRegistry: Map<string, TicketTemplate> = buildTicketTemplateRegistry(
  SHIPPED_TICKET_TEMPLATES,
);

export const getTicketTemplate = (templateKey: string): TicketTemplate => {
  if (!templateKey || typeof templateKey !== 'string') {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      `Invalid or missing templateKey: ${String(templateKey)}`,
    );
  }

  const template = templateRegistry.get(templateKey);
  if (!template) {
    const v2 = templateV2Registry.get(templateKey);
    if (v2) {
      return {
        key: v2.key,
        category: v2.category,
        difficulty:
          v2.tier === 1 ? 'beginner' : v2.tier === 2 ? 'intermediate' : 'advanced',
        touchedFiles: v2.touchedFilesHint ? [...v2.touchedFilesHint] : [],
        acceptanceCriteriaStructure: [...v2.acceptanceCriteriaStructure],
        testChecklistStructure: [...v2.testChecklistStructure],
      };
    }
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      `Unknown ticket template: ${templateKey}`,
    );
  }

  return template;
};

export const loadTicketTemplate = getTicketTemplate;

export const getAllTicketTemplates = (): TicketTemplate[] => {
  return Array.from(templateRegistry.values());
};

export const hasTicketTemplate = (templateKey: string): boolean => {
  if (!templateKey || typeof templateKey !== 'string') {
    return false;
  }
  return templateRegistry.has(templateKey) || templateV2Registry.has(templateKey);
};

export const STARTER_TO_STACK: Record<StarterTemplate, Stack> = {
  react: 'react',
  node_express: 'node-express',
  django: 'django',
};

/** The track a template belongs to. Undefined for a key we no longer have. */
export const trackOfTemplate = (templateKey: string): StarterTemplate | undefined => {
  const stack = getAllTicketTemplatesV2().find((template) => template.key === templateKey)?.stack;
  return (Object.keys(STARTER_TO_STACK) as StarterTemplate[]).find(
    (track) => STARTER_TO_STACK[track] === stack,
  );
};
