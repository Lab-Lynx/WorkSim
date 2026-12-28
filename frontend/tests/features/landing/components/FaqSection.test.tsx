import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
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

  it('closes cleanly after opening and runs smooth accordion animation when supported', () => {
    const animate = vi.fn(() => {
      const anim = {
        onfinish: null as (() => void) | null,
        oncancel: null as (() => void) | null,
        cancel: vi.fn(),
      };
      return anim as unknown as Animation;
    });
    const origAnimate = Element.prototype.animate;
    Element.prototype.animate = animate;

    try {
      render(<FaqSection items={[{ question: 'Why?', answer: 'Because.' }]} />, {
        wrapper: MemoryRouter,
      });
      const summary = screen.getByText('Why?');
      const box = summary.closest('details')!;

      fireEvent.click(summary);
      fireEvent(box, new Event('toggle'));
      expect(box).toHaveAttribute('open');
      expect(animate).toHaveBeenCalledTimes(1);

      fireEvent.click(summary);
      expect(animate).toHaveBeenCalledTimes(2);
      const closeAnim = animate.mock.results[1]?.value as { onfinish: () => void };
      closeAnim.onfinish();
      expect(box).not.toHaveAttribute('open');
    } finally {
      Element.prototype.animate = origAnimate;
    }
  });
});
