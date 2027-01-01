import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import AdminPayeeAccountsPage from '@/pages/admin/AdminPayeeAccountsPage';
import type { AdminPayeeAccount } from '@/types';
import { adminPayeeAccount, renderAdmin } from '../../helpers/admin';

/** A server that keeps its accounts, so the page can show what a save did. */
function fakeServer(start: AdminPayeeAccount[] = [adminPayeeAccount]) {
  let accounts = start;
  return {
    'GET /admin/payee-accounts': () => ({ accounts }),
    'POST /admin/payee-accounts': ({ body }: { body?: unknown }) => {
      const input = body as { provider: string; value: string; holderName: string; label?: string };
      const account: AdminPayeeAccount = {
        ...adminPayeeAccount,
        id: 'pa2',
        provider: input.provider as AdminPayeeAccount['provider'],
        method: 'telebirr',
        kind: 'phone',
        value: input.value,
        holderName: input.holderName,
        label: input.label ?? null,
      };
      accounts = [...accounts, account];
      return { account };
    },
    [`PATCH /admin/payee-accounts/${adminPayeeAccount.id}`]: ({ body }: { body?: unknown }) => {
      const patch = body as Partial<AdminPayeeAccount>;
      accounts = accounts.map((account) =>
        account.id === adminPayeeAccount.id ? { ...account, ...patch } : account
      );
      return { account: accounts[0] };
    },
  };
}

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('AdminPayeeAccountsPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists every account with its bank, holder, number, label and state', async () => {
    renderAdmin(<AdminPayeeAccountsPage />, fakeServer());

    const holder = await screen.findByRole('cell', { name: 'WorkSim PLC' });
    const row = within(holder.closest('tr')!);
    expect(row.getByRole('cell', { name: 'CBE' })).toBeInTheDocument();
    expect(row.getByRole('cell', { name: '1000123456789' })).toBeInTheDocument();
    expect(row.getByRole('cell', { name: 'CBE main' })).toBeInTheDocument();
    expect(row.getByText('Enabled')).toBeInTheDocument();
  });

  it('says what to do when no account is set up yet', async () => {
    renderAdmin(<AdminPayeeAccountsPage />, fakeServer([]));
    expect(
      await screen.findByText(/No accounts yet — add one so payments to this bank can be checked\./)
    ).toBeInTheDocument();
  });

  it('asks for a phone number for a wallet, and adds the account without a kind', async () => {
    const { sent } = renderAdmin(<AdminPayeeAccountsPage />, fakeServer([]));
    await screen.findByRole('button', { name: 'Add account' });

    fill('Bank', 'telebirr');
    // The bank decides what the number is, so the field says so before anything is typed.
    fill('Phone number', '0911223344');
    fill('Name on the account', 'WorkSim PLC');
    fill('Label (optional)', 'Telebirr main');
    fireEvent.click(screen.getByRole('button', { name: 'Add account' }));

    await waitFor(() => expect(sent('POST')).toHaveLength(1));
    expect(sent('POST')[0][2]?.body).toEqual({
      provider: 'manual_telebirr',
      value: '0911223344',
      holderName: 'WorkSim PLC',
      label: 'Telebirr main',
      enabled: true,
    });
    // The new account is on the page, and the form is empty for the next one.
    expect(await screen.findByRole('cell', { name: '0911223344' })).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number')).toHaveValue('');
  });

  it('keeps what was typed and points at the number when the bank already has it', async () => {
    const server = {
      ...fakeServer([]),
      'POST /admin/payee-accounts': () => {
        throw new ApiError(
          409,
          'This bank already has an account with that number',
          'api',
          undefined,
          'ALREADY_EXISTS'
        );
      },
    };
    const { sent } = renderAdmin(<AdminPayeeAccountsPage />, server);
    await screen.findByRole('button', { name: 'Add account' });

    fill('Account number', '1000123456789');
    fill('Name on the account', 'WorkSim PLC');
    fireEvent.click(screen.getByRole('button', { name: 'Add account' }));

    await waitFor(() => expect(sent('POST')).toHaveLength(1));
    const number = screen.getByLabelText('Account number');
    expect(number).toHaveAccessibleDescription('This bank already has an account with that number');
    expect(number).toHaveAttribute('aria-invalid', 'true');
    expect(number).toHaveValue('1000123456789');
  });

  it('switches an account off', async () => {
    const { sent } = renderAdmin(<AdminPayeeAccountsPage />, fakeServer());
    fireEvent.click(await screen.findByRole('button', { name: 'Disable' }));

    await waitFor(() => expect(sent('PATCH')).toHaveLength(1));
    expect(sent('PATCH')[0][2]?.body).toEqual({ enabled: false });
    expect(await screen.findByRole('button', { name: 'Enable' })).toBeInTheDocument();
  });

  it('changes an account, and clears a label that was emptied', async () => {
    const { sent } = renderAdmin(<AdminPayeeAccountsPage />, fakeServer());
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));

    const dialog = within(screen.getByRole('alertdialog'));
    fireEvent.change(dialog.getByLabelText('Name on the account'), {
      target: { value: 'WorkSim Trading PLC' },
    });
    fireEvent.change(dialog.getByLabelText('Label (optional)'), { target: { value: '  ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(sent('PATCH')[0][2]?.body).toEqual({
      value: '1000123456789',
      holderName: 'WorkSim Trading PLC',
      label: null,
      enabled: true,
    });
  });
});
