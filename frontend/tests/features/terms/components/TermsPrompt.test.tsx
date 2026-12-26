import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TERMS_VERSION } from '@/config/app.config';
import TermsPrompt from '@/features/terms/components/TermsPrompt';
import { ApiError } from '@/lib/api/errors';
import { renderAdmin } from '../../../helpers/admin';

const user = { id: 'u1', name: 'Abeba', termsVersion: TERMS_VERSION };
const accept = () => fireEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));

describe('TermsPrompt', () => {
  afterEach(() => vi.restoreAllMocks());

  it('needs the tick, then sends the version once', async () => {
    const { sent } = renderAdmin(<TermsPrompt />, {
      'POST /users/me/accept-terms': () => ({ user }),
    });
    accept();
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription('Tick the box to continue.');
    expect(sent('POST')).toHaveLength(0);

    fireEvent.click(screen.getByRole('checkbox'));
    accept();
    await waitFor(() =>
      expect(sent('POST')).toEqual([
        ['POST', '/users/me/accept-terms', { body: { version: TERMS_VERSION } }],
      ])
    );
  });

  it('asks for a reload when the Terms changed again', async () => {
    renderAdmin(<TermsPrompt />, {
      'POST /users/me/accept-terms': () => {
        throw new ApiError(400, 'x', 'api', undefined, 'INVALID_TERMS_VERSION');
      },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    accept();
    expect(await screen.findByRole('button', { name: 'Reload the page' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('can log out, and opens both documents in a new tab', async () => {
    const { sent } = renderAdmin(<TermsPrompt />, { 'POST /auth/logout': () => null });
    for (const name of ['Terms', 'Privacy Policy']) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('target', '_blank');
    }
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(sent('POST')).toEqual([['POST', '/auth/logout']]));
  });
});
