import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import PublicCertificatePage from '@/pages/verify/PublicCertificatePage';
import { renderAdmin } from '../../helpers/admin';
import { certificate } from '../../helpers/certificates';

const setup = (answer: () => unknown) =>
  renderAdmin(
    <PublicCertificatePage />,
    { 'GET /public/certificates/WS-9F3K2L': answer },
    { route: '/verify/WS-9F3K2L', path: '/verify/:publicId' }
  );

describe('PublicCertificatePage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the certificate without asking who the visitor is', async () => {
    const { sent } = setup(() => certificate);
    expect(
      await screen.findByRole('heading', { name: 'Certificate of Abeba Tesfaye' })
    ).toBeInTheDocument();
    expect(sent('GET')).toHaveLength(1);
    expect(sent('GET')[0][2]).toMatchObject({ skipAuthRefresh: true });
    expect(screen.getByRole('link', { name: 'What is WorkSim?' })).toHaveAttribute('href', '/');
  });

  it('warns about a revoked certificate', async () => {
    setup(() => ({ ...certificate, status: 'revoked', revokedAt: certificate.issuedAt }));
    expect(await screen.findByText(/not valid anymore/i)).toBeInTheDocument();
  });

  it('says when the ID is unknown, without a retry', async () => {
    setup(() => {
      throw new ApiError(404, 'x', 'api');
    });
    expect(
      await screen.findByRole('heading', { name: 'We did not find this certificate' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers a retry for other errors', async () => {
    setup(() => {
      throw new ApiError(429, 'Too many requests', 'api');
    });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
