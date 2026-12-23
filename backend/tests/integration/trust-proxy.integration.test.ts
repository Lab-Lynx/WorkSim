import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** The address that the rate limits count by, for a request that came through one proxy. */
const seenAddress = async (hops: string): Promise<string> => {
  vi.resetModules();
  vi.stubEnv('TRUST_PROXY_HOPS', hops);
  const { default: app } = (await import('../../src/app.js')) as { default: Express };
  const { default: express } = await import('express');
  const probe = express();
  probe.set('trust proxy', app.get('trust proxy'));
  probe.get('/', (req, res) => void res.json(req.ip));

  const server = probe.listen(0);
  try {
    const { port } = server.address() as AddressInfo;
    // The user sent a false address first. The proxy added the real one at the end.
    const response = await fetch(`http://127.0.0.1:${port}/`, {
      headers: { 'X-Forwarded-For': '1.1.1.1, 203.0.113.7' },
    });
    return (await response.json()) as string;
  } finally {
    server.close();
  }
};

describe('TRUST_PROXY_HOPS', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('one proxy: users are told apart by their own address, and a false one is ignored', async () => {
    expect(await seenAddress('1')).toBe('203.0.113.7');
  });

  it('no proxy: the header is not trusted', async () => {
    expect(await seenAddress('0')).toMatch(/127\.0\.0\.1$/);
  });
});
