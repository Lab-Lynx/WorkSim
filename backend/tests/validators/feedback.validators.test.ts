import { describe, expect, it } from 'vitest';
import { createFeedbackSchema, listFeedbackSchema } from '../../src/validators/feedback.validators.js';

const parseBody = (body: unknown) => createFeedbackSchema.safeParse({ body });
const parseQuery = (query: unknown) => listFeedbackSchema.safeParse({ query });

describe('createFeedbackSchema (EP-55)', () => {
  it('trims the text, keeps line breaks and drops unknown keys', () => {
    expect(
      parseBody({ message: '  Hi\nthere  ', page: ' /tickets ', userId: 'x', role: 'admin' }).data?.body,
    ).toEqual({ message: 'Hi\nthere', page: '/tickets' });
  });

  it('removes characters that Postgres cannot store', () => {
    expect(parseBody({ message: 'a\u0000b', page: '/\u0000x' }).data?.body).toEqual({
      message: 'ab',
      page: '/x',
    });
  });

  it('accepts text at the limits, counted after trimming', () => {
    expect(parseBody({ message: 'a' }).success).toBe(true);
    expect(parseBody({ message: ` ${'a'.repeat(2000)} `, page: 'p'.repeat(120) }).success).toBe(true);
  });

  it.each([
    ['no body', undefined],
    ['no message', {}],
    ['an empty message', { message: '' }],
    ['only spaces', { message: ' \n ' }],
    ['only control characters', { message: '\u0000' }],
    ['a long message', { message: 'a'.repeat(2001) }],
    ['a long page', { message: 'a', page: 'p'.repeat(121) }],
    ['a message that is not text', { message: { text: 'a' } }],
  ])('refuses %s', (_name, body) => {
    expect(parseBody(body).success).toBe(false);
  });
});

describe('listFeedbackSchema (EP-57)', () => {
  it('has a default limit of 20 and accepts up to 50', () => {
    expect(parseQuery({}).data?.query).toEqual({ limit: 20 });
    expect(parseQuery({ limit: '50' }).data?.query).toEqual({ limit: 50 });
  });

  it.each([{ limit: '0' }, { limit: '51' }, { limit: '1.5' }, { limit: 'x' }, { cursor: "' OR 1=1" }])(
    'refuses %j',
    (query) => {
      expect(parseQuery(query).success).toBe(false);
    },
  );
});
