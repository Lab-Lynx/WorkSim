// Writes docs/test-map.md: which test file covers which TC number of doc 17.
// Run from the repo root: node docs/scripts/tc-map.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PLAN = 'docs/work-simulator-test-plan-product-phase.md';
const OUT = 'docs/test-map.md';
const ROOTS = ['backend/tests', 'frontend/tests', 'frontend/src', 'e2e'];
const SKIP = new Set(['node_modules', 'dist', 'playwright-report', 'test-results']);
const LEVELS = { U: 'unit', I: 'integration', C: 'component', E: 'end to end', M: 'manual' };

const walk = (dir) => {
  try {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return SKIP.has(entry.name) ? [] : walk(path);
      return /\.(test|spec)\.tsx?$/.test(entry.name) ? [path] : [];
    });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
};

/** "TC-24", "TC-26 to TC-28", "TC-26–TC-28" and "TC-53/56/67" all count. */
const findCases = (text) => {
  const found = new Set();
  for (const [, first, rest] of text.matchAll(/TC-(\d+)((?:\s*(?:to|–|-|\/|,|and)\s*(?:TC-)?\d+)*)/g)) {
    let last = Number(first);
    found.add(last);
    for (const [, joiner, number] of rest.matchAll(/(to|–|-|\/|,|and)\s*(?:TC-)?(\d+)/g)) {
      const next = Number(number);
      if (joiner === 'to' || joiner === '–' || joiner === '-') {
        for (let n = last; n <= next; n += 1) found.add(n);
      } else found.add(next);
      last = next;
    }
  }
  return found;
};

const cases = [...readFileSync(PLAN, 'utf8').matchAll(/^\| TC-(\d+) \| (\w) \| (.*?) \|/gm)].map(
  ([, number, level, title]) => ({ number: Number(number), level, title }),
);
const known = new Set(cases.map((item) => item.number));
const files = ROOTS.flatMap(walk)
  .sort()
  .map((path) => ({
    path,
    found: [...findCases(readFileSync(path, 'utf8'))]
      .filter((number) => known.has(number))
      .sort((a, b) => a - b),
  }))
  .filter((file) => file.found.length > 0);
const covered = new Set(files.flatMap((file) => file.found));
const missing = cases.filter((item) => item.level !== 'M' && !covered.has(item.number));
const manual = cases.filter((item) => item.level === 'M');

writeFileSync(
  OUT,
  `# Test map

Which test file names which case (TC) of [doc 17](./work-simulator-test-plan-product-phase.md). Made by \`node docs/scripts/tc-map.mjs\`. Do not edit it by hand.

A number here means the test file **names** the case. It does not prove that the whole case is tested. A case without a number can still be tested under another name.

- Cases: ${cases.length}
- Named in a test: ${cases.filter((item) => covered.has(item.number)).length}
- Not named in any test: ${missing.length}
- Manual: ${manual.length}

## Test files

| File | Cases |
|---|---|
${files.map((file) => `| \`${file.path}\` | ${file.found.map((n) => `TC-${String(n).padStart(2, '0')}`).join(', ')} |`).join('\n')}

## Not named in any test

| TC | Level | Case |
|---|---|---|
${missing.map((item) => `| TC-${String(item.number).padStart(2, '0')} | ${LEVELS[item.level] ?? item.level} | ${item.title} |`).join('\n')}

## Manual cases

${manual.map((item) => `TC-${String(item.number).padStart(2, '0')}`).join(', ')}
`,
);
console.log(`${OUT}: ${covered.size} named, ${missing.length} not named, ${manual.length} manual`);
