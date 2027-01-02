import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ApproveRejectDialogs from '@/features/admin/components/ApproveRejectDialogs';
import { useToastStore } from '@/store/toast.store';
import { adminPayment, renderAdmin } from '../../../helpers/admin';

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

  it('re-checks with Verify.ET and reports when it confirms the payment', async () => {
    const push = vi.spyOn(useToastStore.getState(), 'push');
    const { sent } = renderAdmin(ui, {
      'POST /admin/payments/p1/reverify': () => ({
        state: 'verified',
        outcome: 'verified',
        payment: { ...adminPayment, status: 'succeeded' },
      }),
    });
    click('Retry verification');
    await waitFor(() => expect(sent('POST')).toHaveLength(1));
    expect(sent('POST')[0]?.[1]).toBe('/admin/payments/p1/reverify');
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('success', expect.stringContaining('confirmed')),
    );
  });

  it('reports the outcome and leaves it in review when Verify.ET still cannot confirm', async () => {
    const push = vi.spyOn(useToastStore.getState(), 'push');
    const { sent } = renderAdmin(ui, {
      'POST /admin/payments/p1/reverify': () => ({
        state: 'under_review',
        outcome: 'provider_unavailable',
        payment: adminPayment,
      }),
    });
    click('Retry verification');
    await waitFor(() => expect(sent('POST')).toHaveLength(1));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('error', expect.stringContaining('Checking service did not answer')),
    );
  });
});
