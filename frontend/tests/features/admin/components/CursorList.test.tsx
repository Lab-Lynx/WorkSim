import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CursorList from '@/features/admin/components/CursorList';
import { useCursorPages } from '@/hooks/useCursorPages';
import { ApiError } from '@/lib/api/errors';
import { renderAdmin } from '../../../helpers/admin';

function List() {
  const query = useCursorPages<string>(['names'], '/names', {});
  return (
    <CursorList query={query} name="names" emptyTitle="No names.">
      {(rows) => <p>{rows.join(', ')}</p>}
    </CursorList>
  );
}

describe('CursorList', () => {
  afterEach(() => vi.restoreAllMocks());

  it('adds the next page, and hides the button at the end', async () => {
    renderAdmin(<List />, {
      'GET /names': ({ query }) =>
        query?.cursor
          ? { items: ['Dawit'], nextCursor: null }
          : { items: ['Abeba'], nextCursor: 'c2' },
    });
    expect(screen.getByRole('status', { name: 'Loading names' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Abeba, Dawit')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('keeps the first rows when the next page fails, and can try again', async () => {
    let isBroken = true;
    renderAdmin(<List />, {
      'GET /names': ({ query }) => {
        if (!query?.cursor) return { items: ['Abeba'], nextCursor: 'c2' };
        if (isBroken) throw new ApiError(400, 'No', 'api');
        return { items: ['Dawit'], nextCursor: null };
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByText('Abeba')).toBeInTheDocument();

    isBroken = false;
    fireEvent.click(retry);
    expect(await screen.findByText('Abeba, Dawit')).toBeInTheDocument();
  });

  it('shows the empty text', async () => {
    renderAdmin(<List />, { 'GET /names': () => ({ items: [], nextCursor: null }) });
    expect(await screen.findByText('No names.')).toBeInTheDocument();
  });
});
