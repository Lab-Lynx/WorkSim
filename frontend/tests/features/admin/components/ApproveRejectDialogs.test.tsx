import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ApproveRejectDialogs from '@/features/admin/components/ApproveRejectDialogs';
import { renderAdmin } from '../../../helpers/admin';

const ui = <ApproveRejectDialogs paymentId="p1" canDecide summary="450 ETB from Abeba" />;
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('ApproveRejectDialogs', () => {
  afterEach(() => vi.restoreAllMocks());

  it('approves without a note, after one more question', async () => {
    const { sent } = renderAdmin(ui, { 'POST /admin/payments/p1/approve': () => null });
    click('Approve');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('450 ETB from Abeba');
    expect(sent('POST')).toHaveLength(0);
    click('Approve');
    await waitFor(() => expect(sent('POST')).toHaveLength(1));
  });

  it('does not reject without a reason', () => {
    const { sent } = renderAdmin(ui);
    click('Reject');
    click('Reject');
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 5 characters/);
    expect(sent('POST')).toHaveLength(0);
  });
});
