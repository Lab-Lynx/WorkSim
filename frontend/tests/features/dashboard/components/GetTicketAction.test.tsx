import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import GetTicketAction from '@/features/dashboard/components/GetTicketAction';
import { ApiError, mapApiError } from '@/lib/api/errors';

describe('GetTicketAction', () => {
  it('asks for a ticket, and shows the reason and the way out when it fails', () => {
    const onGetTicket = vi.fn();
    render(
      <GetTicketAction
        label="Get your first ticket"
        tracks={['react']}
        isGetting={false}
        error={mapApiError(new ApiError(402, 'Free tickets used', 'api'))}
        errorLink={{ to: '/billing', label: 'Go to billing' }}
        onGetTicket={onGetTicket}
      />,
      { wrapper: MemoryRouter }
    );

    fireEvent.click(screen.getByRole('button', { name: 'Get your first ticket' }));
    expect(onGetTicket).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert')).toHaveTextContent('Free tickets used');
    expect(screen.getByRole('link', { name: 'Go to billing' })).toHaveAttribute('href', '/billing');
  });
});
