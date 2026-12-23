import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import CertificatePage from '@/pages/certificate/CertificatePage';
import { renderAdmin } from '../../helpers/admin';
import { certificate, eligibility } from '../../helpers/certificates';

const setup = (mine: () => unknown, progress: () => unknown = () => eligibility) =>
  renderAdmin(<CertificatePage />, {
    'GET /certificates/me': () => ({ certificate: mine() }),
    'GET /certificates/eligibility': progress,
    'GET /users/me': () => ({ user: { id: 'u1', name: 'Abeba' } }),
    'POST /certificates': () => ({ certificate: {} }),
  });
const broken = () => {
  throw new ApiError(400, 'No', 'api');
};

describe('CertificatePage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the progress before the claim', async () => {
    setup(() => null);
    expect(screen.getByRole('status', { name: 'Loading certificate' })).toBeInTheDocument();
    expect(await screen.findByText('Finish 1 more task')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('goes from the claim to the card', async () => {
    let isClaimed = false;
    renderAdmin(<CertificatePage />, {
      'GET /certificates/me': () => ({ certificate: isClaimed ? certificate : null }),
      'GET /certificates/eligibility': () => ({ ...eligibility, eligible: true, missing: [] }),
      'GET /users/me': () => ({ user: { id: 'u1', name: 'Abeba' } }),
      'POST /certificates': () => {
        isClaimed = true;
        return { certificate: {} };
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Claim your certificate' }));
    fireEvent.change(screen.getByLabelText('Name on the certificate'), {
      target: { value: 'Abeba Tesfaye' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Claim certificate' }));
    expect(await screen.findByRole('article', { name: 'Certificate' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  });

  it('does not offer to share a revoked certificate', async () => {
    setup(() => ({ ...certificate, status: 'revoked', revokedAt: certificate.issuedAt }));
    expect(await screen.findByText(/revoked on/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument();
  });

  it('shows the card even when the progress does not load', async () => {
    setup(() => certificate, broken);
    expect(await screen.findByRole('article', { name: 'Certificate' })).toBeInTheDocument();
  });

  it('can try again', async () => {
    let isBroken = true;
    setup(
      () => null,
      () => (isBroken ? broken() : eligibility)
    );
    const retry = await screen.findByRole('button', { name: 'Try again' });
    isBroken = false;
    fireEvent.click(retry);
    expect(await screen.findByText('Finish 1 more task')).toBeInTheDocument();
  });
});
