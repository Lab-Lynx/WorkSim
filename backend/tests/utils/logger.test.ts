import { Writable } from 'node:stream';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import { describe, expect, it } from 'vitest';
import { withoutQuery } from '../../src/utils/logger.js';

describe('request logs', () => {
  it('hold the path but not the query, which can have a login code or an email', async () => {
    let log = '';
    const sink = new Writable({ write: (chunk, _encoding, done) => ((log += chunk), done()) });
    const middleware = pinoHttp({ logger: pino(sink), serializers: { req: withoutQuery } });
    const server = http.createServer((req, res) => (middleware(req, res), res.end())).listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      await fetch(`http://127.0.0.1:${port}/github/callback?code=secret-code&q=ada@example.com`);
      await expect.poll(() => log).toContain('"url":"/github/callback"');
      expect(log).not.toMatch(/secret-code|ada@example/);
    } finally {
      server.close();
    }
  });
});
