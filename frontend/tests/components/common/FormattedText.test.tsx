import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FormattedText from '@/components/common/FormattedText';

describe('FormattedText', () => {
  it('shows bold, code, headings and bullets', () => {
    render(
      <FormattedText
        text={'## Next steps\n\nThe **route** in `routes.tsx` is missing:\n- add it\n- test `it`\nThen submit.'}
      />
    );
    expect(screen.getByText('Next steps').tagName).toBe('P');
    expect(screen.getByText('route').tagName).toBe('STRONG');
    expect(screen.getByText('routes.tsx').tagName).toBe('CODE');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'add it',
      'test it',
    ]);
    expect(screen.getByText('Then submit.')).toBeInTheDocument();
  });

  it('never makes HTML or links from the text', () => {
    render(<FormattedText text={'<img src=x onerror=alert(1)> [click](javascript:alert(1))'} />);
    expect(screen.getByText(/<img src=x onerror=alert\(1\)>/)).toBeInTheDocument();
    expect(document.querySelector('img, a')).toBeNull();
  });

  it('keeps text that only looks like Markdown', () => {
    render(<FormattedText text={'2 * 3 * 4 and `open and ** alone'} />);
    expect(screen.getByText('2 * 3 * 4 and `open and ** alone')).toBeInTheDocument();
  });
});
