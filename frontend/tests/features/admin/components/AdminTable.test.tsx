import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AdminTable from '@/features/admin/components/AdminTable';

describe('AdminTable', () => {
  it('has a name, column headers, and a scroll box for the keyboard', () => {
    render(
      <AdminTable caption="Users" columns={['Name', 'Email']}>
        <tr>
          <td>Abeba</td>
        </tr>
      </AdminTable>
    );
    expect(screen.getByRole('table', { name: 'Users' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Users' })).toHaveAttribute('tabindex', '0');
  });
});
