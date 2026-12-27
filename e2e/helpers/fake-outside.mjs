// Loaded into the real backend with `node --import`. Only calls to other companies are fake, so a
// journey never needs the internet, a real key or a real payment (Doc 17 §17.1).
import { createHash } from 'node:crypto';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const GITHUB_USER = { id: 4242, login: 'student' };
const SHA = 'a'.repeat(40);
let nextRepoId = Date.now();

function github({ pathname }, method, body) {
  if (pathname === '/user') {
    // Every journey needs its own GitHub account, because one account belongs to one user.
    nextRepoId += 1;
    return json({ ...GITHUB_USER, id: nextRepoId });
  }
  if (pathname.startsWith('/repositories/')) return json({ owner: GITHUB_USER });
  if (pathname.endsWith('/generate')) {
    nextRepoId += 1;
    const name = JSON.parse(body).name;
    return json({ id: nextRepoId, full_name: `student/${name}`, default_branch: 'main' }, 201);
  }
  if (pathname.endsWith('/hooks')) return json({ id: 1 }, 201);
  if (pathname.endsWith('/git/refs') && method === 'POST') return json({ ref: 'ok' }, 201);
  if (pathname.includes('/git/ref/heads/')) return json({ object: { sha: SHA } });
  if (pathname.endsWith('/pulls')) return json([]);
  return json({ message: `No fake answer for ${method} ${pathname}` }, 404);
}

/** The start of the reference decides the answer: DOWN = service is down, NONE = not found. */
function verifyEt(body) {
  const { reference = '', settlementAccount } = JSON.parse(body || '{}');
  if (reference.startsWith('DOWN')) return json({ error: { code: 'provider_error' } }, 503);
  if (reference.startsWith('NONE')) return json({ data: [{ status: 'not_found', verified: false }] });
  return json({
    data: [
      {
        status: 'success',
        verified: true,
        amount: 450,
        currency: 'ETB',
        timestamp: new Date().toISOString(),
        senderName: 'Verified Tester',
        referenceNumber: reference,
        settlementAccountMatch: { matched: true, matchedSettlementAccount: settlementAccount },
      },
    ],
  });
}

function gemini(body) {
  const id = createHash('sha1').update(body).digest('hex').slice(0, 6);
  const text = JSON.stringify({
    title: `Practice ticket ${id}`,
    scenario: 'A clinic needs this feature.',
    acceptanceCriteria: ['It works', 'It is tested'],
    testChecklist: ['Run the tests'],
  });
  return json({
    candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
  });
}

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : (input.url ?? input));
  const method = (init.method ?? 'GET').toUpperCase();
  const body = init.body ? String(init.body) : '';

  if (url.host === 'github.com') {
    return json({ access_token: 'fake-token', scope: 'repo,write:repo_hook' });
  }
  if (url.host === 'api.github.com') return github(url, method, body);
  if (url.host === 'verify.et') return verifyEt(body);
  if (url.host === 'generativelanguage.googleapis.com') return gemini(body);
  throw new Error(`A journey called ${url.host}, and it has no fake answer`);
};
