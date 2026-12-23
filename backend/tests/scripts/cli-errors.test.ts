import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Runs the script as a maintainer does, because the part that reads the arguments runs only then. */
const run = (script: string, ...args: string[]) =>
  spawnSync(process.execPath, ['--import', 'tsx', `src/scripts/${script}.ts`, ...args], {
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production', PAYMENT_VERIFIER: 'manual_only', EMAIL_PROVIDER: 'console' },
  });

describe('maintainer scripts', () => {
  it('grant-admin says why it failed', () => {
    const { status, stdout } = run('grant-admin', '--email=nobody@example.com');
    expect(status).toBe(1);
    expect(stdout).toContain('was not found');
  }, 20_000);

  it('the commands that the scripts and docs name exist', () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: object };
    expect(Object.keys(scripts)).toEqual(expect.arrayContaining(['grant-admin', 'remove-guest']));
  });
});
