import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CertificateProgressCard from '@/features/profile/components/CertificateProgressCard';
import { ApiError } from '@/lib/api/errors';
import { renderAdmin } from '../../../helpers/admin';
import { eligibility } from '../../../helpers/certificates';

describe('CertificateProgressCard', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [{}, 'See progress'],
    [{ eligible: true }, 'Claim certificate'],
    [{ certificate: { publicId: 'x', status: 'valid' } }, 'See certificate'],
  ])('shows the progress and the right link %#', async (change, link) => {
    renderAdmin(<CertificateProgressCard />, {
      'GET /certificates/eligibility': () => ({ ...eligibility, ...change }),
    });
    expect(await screen.findByRole('link', { name: link })).toHaveAttribute('href', '/certificate');
    expect(screen.getByText(/4 of 5 tasks done/)).toHaveTextContent('Average 63.50%');
  });

  it('stays away after an error', async () => {
    const { sent } = renderAdmin(<CertificateProgressCard />, {
      'GET /certificates/eligibility': () => {
        throw new ApiError(400, 'No', 'api');
      },
    });
    await waitFor(() => expect(sent('GET')).toHaveLength(1));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});
