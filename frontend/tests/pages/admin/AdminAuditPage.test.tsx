import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminAuditPage from '@/pages/admin/AdminAuditPage';
import { renderAdmin } from '../../helpers/admin';

const entry = {
  id: 'l1',
  actor: { id: 'a1', name: 'Messi' },
  action: 'payment.approve',
  targetType: 'Payment',
  targetId: 'p1',
  note: 'Seen in the bank app',
  createdAt: '2026-11-20T10:00:00.000Z',
};

describe('AdminAuditPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows who did what, filters, and has nothing to edit', async () => {
    renderAdmin(<AdminAuditPage />, {
      'GET /admin/audit-log': ({ query }) => ({
        items: query?.action ? [] : [entry, { ...entry, id: 'l2', actor: null }],
        nextCursor: null,
      }),
    });
    const rows = await screen.findAllByRole('row');
    for (const text of ['Messi', 'Approved a payment', 'p1', 'Seen in the bank app']) {
      expect(rows[1]).toHaveTextContent(text);
    }
    expect(rows[2]).toHaveTextContent('System');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'user.disable' } });
    expect(await screen.findByText('Nothing here yet.')).toBeInTheDocument();
  });
});
