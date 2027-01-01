import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentProvider } from '@prisma/client';

const findMany = vi.fn();
const create = vi.fn();
const update = vi.fn();

vi.mock('../../src/config/db.js', () => ({
  prisma: { payeeAccount: { findMany, create, update } },
}));

const { env } = await import('../../src/config/env.js');
const {
  createPayeeAccount,
  envAccount,
  listEnabledAccounts,
  listEnabledAccountsByMethod,
  resolveAccountForIntent,
  toExpectedReceiver,
  toPayee,
} = await import('../../src/services/payee-account.service.js');

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'acct-1',
  provider: PaymentProvider.manual_cbe,
  kind: 'account',
  value: '1000123456789',
  holderName: 'WorkSim CBE',
  label: 'Main',
  enabled: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  ...overrides,
});

describe('payee accounts', () => {
  const original = { ...env };

  beforeEach(() => {
    vi.clearAllMocks();
    findMany.mockResolvedValue([]);
    Object.assign(env, {
      PAYMENT_CBE_ACCOUNT_NUMBER: undefined,
      PAYMENT_CBE_ACCOUNT_NAME: undefined,
      PAYMENT_TELEBIRR_NUMBER: undefined,
      PAYMENT_TELEBIRR_NAME: undefined,
    });
  });

  afterEach(() => {
    Object.assign(env, original);
  });

  describe('where the money must go', () => {
    it('uses the accounts an admin set up', async () => {
      findMany.mockResolvedValue([row(), row({ id: 'acct-2', value: '2000', label: 'Backup' })]);

      const accounts = await listEnabledAccounts('cbe');

      expect(accounts.map((account) => account.id)).toEqual(['acct-1', 'acct-2']);
      expect(accounts[0]).toMatchObject({ value: '1000123456789', holderName: 'WorkSim CBE' });
    });

    it('falls back to the environment account of an old deploy', async () => {
      Object.assign(env, {
        PAYMENT_CBE_ACCOUNT_NUMBER: '1000999',
        PAYMENT_CBE_ACCOUNT_NAME: 'Legacy CBE',
      });

      expect(await listEnabledAccounts('cbe')).toEqual([
        {
          id: null,
          provider: PaymentProvider.manual_cbe,
          kind: 'account',
          value: '1000999',
          holderName: 'Legacy CBE',
          label: null,
        },
      ]);
    });

    it('prefers a stored account over the environment one', async () => {
      Object.assign(env, {
        PAYMENT_CBE_ACCOUNT_NUMBER: '1000999',
        PAYMENT_CBE_ACCOUNT_NAME: 'Legacy CBE',
      });
      findMany.mockResolvedValue([row()]);

      expect((await listEnabledAccounts('cbe'))[0]?.value).toBe('1000123456789');
    });

    it('offers nothing for a method with no account anywhere', async () => {
      expect(await listEnabledAccounts('dashen')).toEqual([]);
      expect(envAccount('dashen')).toBeNull();
    });

    it('never invents an environment account for a bank that never had one', async () => {
      Object.assign(env, {
        PAYMENT_CBE_ACCOUNT_NUMBER: '1000999',
        PAYMENT_CBE_ACCOUNT_NAME: 'Legacy CBE',
      });
      expect(envAccount('boa')).toBeNull();
    });

    it('lists every method in one pass, with its own accounts', async () => {
      Object.assign(env, { PAYMENT_TELEBIRR_NUMBER: '0911', PAYMENT_TELEBIRR_NAME: 'Legacy Wallet' });
      findMany.mockResolvedValue([row(), row({ id: 'acct-9', provider: PaymentProvider.manual_boa, value: '55555' })]);

      const byMethod = await listEnabledAccountsByMethod();

      expect(byMethod.get('cbe')?.map((a) => a.id)).toEqual(['acct-1']);
      expect(byMethod.get('boa')?.map((a) => a.id)).toEqual(['acct-9']);
      expect(byMethod.get('telebirr')?.map((a) => a.value)).toEqual(['0911']);
      expect(byMethod.get('awash')).toEqual([]);
    });
  });

  describe('picking one account for an intent', () => {
    it('takes the first enabled account when the user picks none', async () => {
      findMany.mockResolvedValue([row(), row({ id: 'acct-2', value: '2000' })]);
      expect((await resolveAccountForIntent('cbe'))?.id).toBe('acct-1');
    });

    it('takes the account the user picked', async () => {
      findMany.mockResolvedValue([row(), row({ id: 'acct-2', value: '2000' })]);
      expect((await resolveAccountForIntent('cbe', 'acct-2'))?.id).toBe('acct-2');
    });

    it('refuses an account of another bank or one that is switched off', async () => {
      findMany.mockResolvedValue([row()]);
      await expect(resolveAccountForIntent('cbe', 'acct-elsewhere')).rejects.toMatchObject({
        statusCode: 404,
        code: 'PROVIDER_DISABLED',
      });
    });

    it('has nothing to pick when the method has no account', async () => {
      expect(await resolveAccountForIntent('awash')).toBeNull();
    });
  });

  describe('shapes the rest of the code uses', () => {
    it('gives the verifier an account number for a bank and a phone for a wallet', () => {
      expect(
        toExpectedReceiver({
          id: 'a',
          provider: PaymentProvider.manual_cbe,
          kind: 'account',
          value: '1000',
          holderName: 'WorkSim',
          label: null,
        }),
      ).toEqual({ kind: 'account', value: '1000', name: 'WorkSim' });
      expect(
        toExpectedReceiver({
          id: 'b',
          provider: PaymentProvider.manual_mpesa,
          kind: 'phone',
          value: '0911',
          holderName: 'WorkSim',
          label: null,
        }),
      ).toEqual({ kind: 'phone', value: '0911', name: 'WorkSim' });
    });

    it('has no receiver and no payee without an account', () => {
      expect(toExpectedReceiver(null)).toBeNull();
      expect(toPayee(null)).toBeNull();
    });
  });

  describe('admin changes', () => {
    it('works out the kind from the bank, so it can never be sent wrong', async () => {
      create.mockResolvedValue(row());
      await createPayeeAccount({
        provider: PaymentProvider.manual_kaafiebirr,
        value: '0911000000',
        holderName: 'WorkSim Wallet',
      });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            provider: PaymentProvider.manual_kaafiebirr,
            kind: 'phone',
            enabled: true,
          }),
        }),
      );
    });
  });
});
