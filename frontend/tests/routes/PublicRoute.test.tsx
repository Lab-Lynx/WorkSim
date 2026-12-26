import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PublicRoute from '@/routes/PublicRoute';
import { renderAdmin } from '../helpers/admin';

describe('PublicRoute', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the page and asks the server nothing', () => {
    const { sent } = renderAdmin(
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="*" element={<p>Open to all</p>} />
        </Route>
      </Routes>
    );
    expect(screen.getByText('Open to all')).toBeInTheDocument();
    expect(sent('GET')).toHaveLength(0);
  });
});
