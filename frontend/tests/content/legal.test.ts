import { describe, expect, it } from 'vitest';
import { TERMS_VERSION } from '@/config/app.config';
import backendEnv from '../../../backend/src/config/env.ts?raw';
import cleanupJob from '../../../backend/src/services/cleanup.service.ts?raw';
import { PRIVACY, REFUNDS, TERMS, type LegalDocument } from '@/content/legal';

const textOf = (document: LegalDocument) =>
  JSON.stringify(document.sections.map(({ content }) => content));

describe('legal texts', () => {
  it('has the same Terms version as the backend', () => {
    const backendVersion = /TERMS_VERSION:.*default\('([^']+)'\)/.exec(backendEnv)?.[1];
    expect(TERMS_VERSION).toBe(backendVersion);
    for (const document of [TERMS, PRIVACY, REFUNDS]) expect(document.version).toBe(TERMS_VERSION);
  });

  it('names every company that gets data', () => {
    for (const name of ['Gemini', 'Groq', 'GitHub', 'Verify.ET', 'Google (Gmail)', 'Voxide']) {
      expect(textOf(PRIVACY)).toContain(name);
    }
  });

  it('keeps the times of the cleanup job', () => {
    for (const name of ['EMAIL_LOG_DAYS', 'AI_USAGE_LOG_DAYS', 'TOKEN_DAYS_AFTER_EXPIRY']) {
      const days = new RegExp(`${name} = (\\d+)`).exec(cleanupJob)?.[1];
      expect(textOf(PRIVACY)).toContain(`${days} days`);
    }
  });

  it('has no price, no old payment provider and no placeholder', () => {
    for (const document of [TERMS, PRIVACY, REFUNDS]) {
      expect(textOf(document)).not.toMatch(/\d+ ETB|Chapa|TODO|TBC|lorem/i);
    }
  });
});
