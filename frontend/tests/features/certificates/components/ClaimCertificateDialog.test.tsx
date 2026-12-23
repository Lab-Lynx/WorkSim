import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ClaimCertificateDialog from '@/features/certificates/components/ClaimCertificateDialog';
import { ApiError } from '@/lib/api/errors';
import { renderAdmin } from '../../../helpers/admin';

const setup = async (claim: () => unknown) => {
  const { sent } = renderAdmin(<ClaimCertificateDialog />, {
    'GET /users/me': () => ({ user: { id: 'u1', name: 'Abeba' } }),
    'POST /certificates': claim,
  });
  // The name comes from the account.
  await waitFor(() => expect(sent('GET')).toHaveLength(1));
  await Promise.resolve();
  fireEvent.click(screen.getByRole('button', { name: 'Claim your certificate' }));
  return { sent };
};
const claim = (name: string) => {
  fireEvent.change(screen.getByLabelText('Name on the certificate'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Claim certificate' }));
};

describe('ClaimCertificateDialog', () => {
  afterEach(() => vi.restoreAllMocks());

  it('says that the name cannot change, and sends it once', async () => {
    const { sent } = await setup(() => ({ certificate: {} }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('You cannot change it later');
    claim('  Abeba Tesfaye ');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(sent('POST')).toEqual([
      ['POST', '/certificates', { body: { displayName: 'Abeba Tesfaye' } }],
    ]);
  });

  it('does not send a name that is too short', async () => {
    const { sent } = await setup(() => null);
    claim('A');
    expect(screen.getByLabelText('Name on the certificate')).toHaveAccessibleDescription(
      'Name must be at least 2 characters'
    );
    expect(sent('POST')).toHaveLength(0);
  });

  it('keeps the dialog and the name after an error', async () => {
    await setup(() => {
      throw new ApiError(409, 'Finish 1 more task first', 'api');
    });
    claim('Abeba Tesfaye');
    expect(await screen.findByRole('alert')).toHaveTextContent('Finish 1 more task first');
    expect(screen.getByLabelText('Name on the certificate')).toHaveValue('Abeba Tesfaye');
  });
});
