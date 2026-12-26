import { screen } from '@testing-library/react';
import { useQuery } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DetailState, { DetailList } from '@/features/admin/components/DetailState';
import { ApiError } from '@/lib/api/errors';
import { renderAdmin } from '../../../helpers/admin';

function Page({ load }: { load: () => string }) {
  const query = useQuery<string, ApiError>({
    queryKey: ['x'],
    queryFn: async () => load(),
    retry: false,
  });
  return (
    <DetailState query={query} backTo="/admin/users" backLabel="All users">
      {(value) => <DetailList title="Account" rows={[['Name', value], ['Note', null]]} />}
    </DetailState>
  );
}

describe('DetailState', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the rows, and a dash for an empty value', async () => {
    renderAdmin(<Page load={() => 'Abeba'} />);
    expect(await screen.findByText('Abeba')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All users' })).toHaveAttribute('href', '/admin/users');
  });

  it('explains a wrong link', async () => {
    renderAdmin(
      <Page
        load={() => {
          throw new ApiError(404, 'x', 'api');
        }}
      />
    );
    expect(await screen.findByText(/the link may be wrong/i)).toBeInTheDocument();
  });
});
