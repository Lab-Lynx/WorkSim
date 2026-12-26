import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import FilterSelect from '@/features/admin/components/FilterSelect';

describe('FilterSelect', () => {
  it('has a label and gives the chosen value', () => {
    const onChange = vi.fn();
    render(
      <FilterSelect
        label="Status"
        value="a"
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ]}
        onChange={onChange}
      />
    );
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'b' } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('b');
  });
});
