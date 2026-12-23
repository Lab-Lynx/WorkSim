import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TrackPicker from '@/components/github/TrackPicker';

describe('TrackPicker', () => {
  it('shows nothing when there is only one track', () => {
    const { container } = render(
      <TrackPicker tracks={['react']} value={undefined} onChange={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows only the tracks with a repository, and reports the choice', () => {
    const onChange = vi.fn();
    render(<TrackPicker tracks={['react', 'django']} value="react" onChange={onChange} />);

    expect(screen.getByRole('group', { name: 'Track for this ticket' })).toHaveAccessibleDescription(
      /last ticket/
    );
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: 'React' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Django' }));
    expect(onChange).toHaveBeenCalledWith('django');
  });

  it('cannot change while the ticket is on its way', () => {
    render(<TrackPicker tracks={['react', 'django']} value="react" onChange={vi.fn()} disabled />);
    expect(screen.getByRole('radio', { name: 'Django' })).toBeDisabled();
  });
});
