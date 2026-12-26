/** Keys express-rate-limit may use for a loopback client (IPv4, IPv6 and its /56 subnet). */
const LOOPBACK_KEYS = ['127.0.0.1', '::1', '::/56'];

/**
 * Clears the IP-keyed rate-limit counters for the local test client, so a suite
 * that sends many requests is not throttled before it reaches the code under test.
 * Imported lazily because the limiters read validated env at import time.
 */
export async function resetIpRateLimits(): Promise<void> {
  const limiters = await import('../../src/middlewares/rateLimiter.middleware.js');
  for (const limiter of [
    limiters.defaultLimiter,
    limiters.authLimiter,
    limiters.registrationLimiter,
    limiters.ticketAssignmentLimiter,
    limiters.submissionLimiter,
    limiters.mentorRequestLimiter,
    limiters.paymentVerifyLimiter,
    limiters.publicCertLimiter,
    limiters.contactLimiter,
  ]) {
    for (const key of LOOPBACK_KEYS) {
      limiter.resetKey(key);
    }
  }
}
