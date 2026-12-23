import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CertificateProgress from '@/features/certificates/components/CertificateProgress';
import { renderAdmin } from '../../../helpers/admin';
import { eligibility } from '../../../helpers/certificates';

const server = { 'GET /users/me': () => ({ user: { id: 'u1', name: 'Abeba' } }) };

describe('CertificateProgress', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows how far the user is, and the sentences of the server', () => {
    renderAdmin(<CertificateProgress eligibility={eligibility} />, server);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '4 of 5 tasks');
    expect(screen.getByText('63.50%')).toBeInTheDocument();
    expect(screen.getByText('Finish 1 more task')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers the certificate only when the server says so', () => {
    renderAdmin(
      <CertificateProgress eligibility={{ ...eligibility, eligible: true, missing: [] }} />,
      server
    );
    expect(screen.getByRole('button', { name: 'Claim your certificate' })).toBeInTheDocument();
    expect(screen.queryByText('What is missing')).not.toBeInTheDocument();
  });
});
