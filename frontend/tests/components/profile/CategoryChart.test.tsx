import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CategoryChart } from '@/components/profile/CategoryChart';

describe('CategoryChart', () => {
  it('renders without a color written by hand', () => {
    const { container } = render(<CategoryChart data={[{ category: 'frontend', count: 2 }]} />);
    expect(container.firstChild).toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{6}/i);
  });
});
