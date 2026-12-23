import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReasonDialog from '@/features/admin/components/ReasonDialog';
import { useAdminAction } from '@/features/admin/hooks/useAdminAction';
import { ApiError } from '@/lib/api/errors';
import { reasonSchema, type ReasonInput } from '@/schemas/admin.schemas';
import { renderAdmin } from '../../../helpers/admin';

function Remove() {
  const mutation = useAdminAction<ReasonInput>('/remove', (input) => ({ ...input }), []);
  return (
    <ReasonDialog
      action="Remove"
      title="Remove it?"
      description="It is gone."
      fieldLabel="Reason"
      schema={reasonSchema}
      toInput={(reason) => ({ reason })}
      mutation={mutation}
      destructive
    />
  );
}
const open = () => fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
const confirm = (reason: string) => {
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: reason } });
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
};

describe('ReasonDialog', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends nothing without a good reason', () => {
    const { sent } = renderAdmin(<Remove />, { 'POST /remove': () => null });
    open();
    confirm('no');
    expect(screen.getByLabelText('Reason')).toHaveAccessibleDescription(/at least 5 characters/);
    expect(sent('POST')).toHaveLength(0);
  });

  it('sends the reason once, and closes after the server says yes', async () => {
    const { sent } = renderAdmin(<Remove />, { 'POST /remove': () => null });
    open();
    confirm('  Fake receipt  ');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(sent('POST')).toEqual([['POST', '/remove', { body: { reason: 'Fake receipt' } }]]);
  });

  it('stays open after an error, and is clean when it opens again', async () => {
    renderAdmin(<Remove />, {
      'POST /remove': () => {
        throw new ApiError(409, 'Another admin decided this.', 'api');
      },
    });
    open();
    confirm('Fake receipt');
    expect(await screen.findByRole('alert')).toHaveTextContent('Another admin decided this.');
    expect(screen.getByLabelText('Reason')).toHaveValue('Fake receipt');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    open();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Reason')).toHaveValue('');
  });
});
