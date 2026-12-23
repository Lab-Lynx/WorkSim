import { describe, expect, it } from 'vitest';
import { createContactSchema } from '../../src/validators/contact.validators.js';

const body = {
  firstName: 'Abeba',
  lastName: 'Tesfaye',
  email: 'abeba@example.com',
  topic: 'billing',
  message: 'I paid but I have no pass.',
};
const parse = (change: object) => createContactSchema.safeParse({ body: { ...body, ...change } });

describe('createContactSchema (EP-65)', () => {
  it('keeps a good message and removes unknown fields', () => {
    expect(parse({ id: 'x', emailedAt: 'now' }).data?.body).toEqual(body);
  });

  it('puts a name on one line', () => {
    expect(parse({ firstName: ' A\r\nBcc:  x ' }).data?.body.firstName).toBe('A Bcc: x');
  });

  it.each([
    { firstName: '  ' },
    { lastName: 'a'.repeat(81) },
    { email: 'not-an-email' },
    { email: 'a@example.com\nb@example.com' },
    { topic: 'hacking' },
    { message: 'short' },
    { message: 'a'.repeat(2001) },
    { message: undefined },
  ])('refuses %j', (change) => {
    expect(parse(change).success).toBe(false);
  });
});
