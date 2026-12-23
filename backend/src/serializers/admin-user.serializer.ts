import type { AdminUserDetail, AdminUserSummary } from '../services/admin-users.service.js';
import { serializeAdminPayment } from './admin-payment.serializer.js';

/** EP-45 item. `certificate` is also true for a revoked one. The detail shows its status. */
export const serializeAdminUser = (user: AdminUserSummary) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  verified: user.emailVerifiedAt !== null,
  role: user.role,
  disabled: user.disabledAt !== null,
  passEndsAt: user.subscriptions[0]?.currentPeriodEnd ?? null,
  ticketCounts: user.ticketCounts,
  certificate: user.certificate !== null,
});

/** EP-46: the list fields, and here `certificate` is the certificate itself or null. */
export const serializeAdminUserDetail = (user: AdminUserDetail) => ({
  ...serializeAdminUser(user),
  disabledReason: user.disabledReason,
  averageScore: user.averageScore?.toFixed(2) ?? null,
  tickets: user.tickets.map((ticket) => ({
    ...ticket,
    finalScore: ticket.finalScore === null ? null : Number(ticket.finalScore),
  })),
  payments: user.payments.map((payment) => serializeAdminPayment({ ...payment, user })),
  certificate: user.certificate && {
    id: user.certificate.id,
    publicId: user.certificate.publicId,
    issuedAt: user.certificate.issuedAt,
    status: user.certificate.revokedAt ? 'revoked' : 'valid',
  },
  integrityFlags: user.integrityFlags,
});
