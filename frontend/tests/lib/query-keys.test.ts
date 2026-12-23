import { describe, expect, it } from 'vitest';
import { queryKeys } from '@/lib/query-keys';

describe('queryKeys', () => {
  it('defines the documented constant tuples', () => {
    expect(queryKeys.me).toEqual(['me']);
    expect(queryKeys.subscription).toEqual(['subscription']);
    expect(queryKeys.payments).toEqual(['payments']);
    expect(queryKeys.githubConnection).toEqual(['github-connection']);
    expect(queryKeys.currentTicket).toEqual(['ticket', 'current']);
    expect(queryKeys.profile).toEqual(['profile']);
  });

  it('creates ticket, mentor, and submission keys without losing arguments', () => {
    expect(queryKeys.ticket('ticket-123')).toEqual(['ticket', 'ticket-123']);
    expect(queryKeys.mentor('ticket-123')).toEqual(['mentor', 'ticket-123']);
    expect(queryKeys.submission('ticket-123', 2, true)).toEqual([
      'submission',
      'ticket-123',
      2,
      true,
    ]);
  });

  it('defines the product-phase keys and no guest key', () => {
    expect(queryKeys).not.toHaveProperty('guestLogin');
    expect(queryKeys.paymentInfo).toEqual(['payment-info']);
    expect(queryKeys.currentIntent).toEqual(['payment-intent', 'current']);
    expect(queryKeys.publicCertificate('abc')).toEqual(['public-certificate', 'abc']);
    expect(queryKeys.admin.users('abeba')).toEqual(['admin', 'users', 'abeba']);
    expect(queryKeys.admin.auditLog('')).toEqual(['admin', 'audit-log', '']);
  });

  it('refreshes all admin lists without refreshing every open detail page', () => {
    const { admin } = queryKeys;
    expect(admin.payments('under_review').slice(0, 2)).toEqual(admin.paymentLists);
    expect(admin.payment('p1').slice(0, 2)).not.toEqual(admin.paymentLists);
    expect(admin.user('u1').slice(0, 2)).not.toEqual(admin.userLists);
  });

  it('does not define the bare ticket prefix as an invalidation key', () => {
    expect(queryKeys).not.toHaveProperty('ticketPrefix');
    expect(queryKeys.currentTicket).not.toEqual(['ticket']);
  });
});
