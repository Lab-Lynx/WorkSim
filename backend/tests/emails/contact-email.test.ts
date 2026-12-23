import { describe, expect, it } from 'vitest';
import { renderContactEmail } from '../../src/emails/contact/contact-email.js';

describe('renderContactEmail', () => {
  const email = renderContactEmail({
    firstName: '<b>Abeba</b>',
    lastName: 'Tesfaye',
    email: 'abeba@example.com',
    topic: 'refund',
    message: '<img src=x onerror=alert(1)>\nPlease help',
  });

  it('escapes everything that the visitor wrote', () => {
    expect(email.html).not.toMatch(/<img|<b>/);
    expect(email.html).toContain('&lt;img src=x onerror=alert(1)&gt;\nPlease help');
    expect(email.html).toContain('&lt;b&gt;Abeba&lt;/b&gt;');
  });

  it('has the topic in the subject, and the sender only in the text', () => {
    expect(email.subject).toBe('[WorkSim contact] Refund');
    expect(email.text).toContain('<abeba@example.com>');
    expect(email.text).toContain('Please help');
  });
});
