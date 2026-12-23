import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import InlineCode from '@/components/common/InlineCode';

describe('InlineCode', () => {
  it('shows only the text between backticks as code', () => {
    const { container } = render(<InlineCode text="Fixed `button.tsx` <b>now</b>" />);
    expect(screen.getByText('button.tsx').tagName).toBe('CODE');
    expect(container).toHaveTextContent('Fixed button.tsx <b>now</b>');
  });
});
