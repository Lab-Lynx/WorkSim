import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** TC-174 — security headers on every kind of response. Needs no database. */
describe('security headers (Doc 17 §17.11, TC-174)', () => {
  let server: http.Server;
  let baseUrl: string;
  let clientUrl: string;

  beforeAll(async () => {
    const { default: app } = await import('../../src/app.js');
    clientUrl = (await import('../../src/config/env.js')).env.CLIENT_URL;
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it.each([
    ['a success response', '/health', 200],
    ['an unauthenticated response', '/api/v1/users/me', 401],
    ['a 404 response', '/api/v1/does-not-exist', 404],
  ])('sets the headers on %s', async (_name, path, status) => {
    const { status: actual, headers } = await fetch(`${baseUrl}${path}`);

    expect(actual).toBe(status);
    expect(headers.get('strict-transport-security')).toMatch(/max-age=31536000/);
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(headers.get('referrer-policy')).toBe('no-referrer');
    expect(headers.get('permissions-policy')).toBe(
      'microphone=(self), camera=(), geolocation=()',
    );
    const csp = headers.get('content-security-policy');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(headers.has('x-powered-by')).toBe(false);
  });

  it('never allows another origin through CORS', async () => {
    const { headers } = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil.example' },
    });

    expect(headers.get('access-control-allow-origin')).toBe(clientUrl);
  });
});
