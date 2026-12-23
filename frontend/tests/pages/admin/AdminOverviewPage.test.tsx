import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import AdminOverviewPage from '@/pages/admin/AdminOverviewPage';
import { adminOverview, renderAdmin } from '../../helpers/admin';

describe('AdminOverviewPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the other cards when one metric fails', async () => {
    renderAdmin(<AdminOverviewPage />, {
      'GET /admin/overview': () => ({ ...adminOverview, funnel: { error: 'Funnel is broken' } }),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Funnel is broken');
    expect(screen.getByText('5,400.50 ETB')).toBeInTheDocument();
    expect(screen.getByText(/updated \d+ seconds? ago/i)).toBeInTheDocument();
  });

  it('starts with the 30 days of the server, and can ask for 7', async () => {
    const { sent } = renderAdmin(<AdminOverviewPage />, {
      'GET /admin/overview': () => adminOverview,
    });
    await screen.findByText('5,400.50 ETB');
    expect(sent('GET')[0][2]?.query?.from).toBeUndefined();

    fireEvent.change(screen.getByLabelText('Days'), { target: { value: '7' } });
    await waitFor(() => expect(sent('GET')).toHaveLength(2));
    const from = Date.parse(String(sent('GET')[1][2]?.query?.from));
    expect((Date.now() - from) / 86_400_000).toBeCloseTo(7, 2);
  });

  it('can try again', async () => {
    let isBroken = true;
    renderAdmin(<AdminOverviewPage />, {
      'GET /admin/overview': () => {
        if (isBroken) throw new ApiError(400, 'No', 'api');
        return adminOverview;
      },
    });
    const retry = await screen.findByRole('button', { name: 'Try again' });
    isBroken = false;
    fireEvent.click(retry);
    expect(await screen.findByText('5,400.50 ETB')).toBeInTheDocument();
  });
});
