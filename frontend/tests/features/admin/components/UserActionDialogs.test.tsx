import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UserActionDialogs from '@/features/admin/components/UserActionDialogs';
import { adminUserDetail, renderAdmin } from '../../../helpers/admin';

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('UserActionDialogs', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['Disable user', '/admin/users/u1/disable'],
    ['Revoke certificate', '/admin/certificates/c1/revoke'],
  ])('%s needs a reason and names the user', async (action, path) => {
    const { sent } = renderAdmin(<UserActionDialogs user={adminUserDetail} />, {
      [`POST ${path}`]: () => null,
    });
    click(action);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Abeba (abeba@example.com)');
    click(action);
    expect(sent('POST')).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Fake account' } });
    click(action);
    await waitFor(() =>
      expect(sent('POST')).toEqual([['POST', path, { body: { reason: 'Fake account' } }]])
    );
  });

  it('enables a disabled user without a reason, and hides a revoked certificate', async () => {
    const user = {
      ...adminUserDetail,
      disabled: true,
      certificate: { ...adminUserDetail.certificate!, status: 'revoked' as const },
    };
    const { sent } = renderAdmin(<UserActionDialogs user={user} />, {
      'POST /admin/users/u1/enable': () => null,
    });
    expect(screen.getAllByRole('button')).toHaveLength(1);
    click('Enable user');
    click('Enable user');
    await waitFor(() => expect(sent('POST')).toHaveLength(1));
  });
});
