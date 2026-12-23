import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import FaqSection from '@/features/landing/components/FaqSection';

describe('FaqSection', () => {
  it('starts closed and opens one answer', () => {
    render(<FaqSection />, { wrapper: MemoryRouter });
    const question = screen.getByText('How do I pay?');
    const box = question.closest('details')!;
    expect(box).not.toHaveAttribute('open');
    fireEvent.click(question);
    expect(box).toHaveAttribute('open');
    expect(document.querySelectorAll('details[open]')).toHaveLength(1);
  });

  it('can show other questions', () => {
    render(<FaqSection items={[{ question: 'Why?', answer: 'Because.' }]} />, {
      wrapper: MemoryRouter,
    });
    expect(document.querySelectorAll('details')).toHaveLength(1);
  });
});
