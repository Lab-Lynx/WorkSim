import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TestimonialsSection from '@/features/landing/components/TestimonialsSection';

describe('TestimonialsSection', () => {
  it('moves the list with the two buttons', () => {
    render(<TestimonialsSection />);
    const list = screen.getByRole('list', { name: 'What learners say' });
    const scrollBy = vi.fn();
    Object.assign(list, { scrollBy });
    Object.defineProperty(list.firstElementChild, 'clientWidth', { value: 500 });
    fireEvent.click(screen.getByRole('button', { name: 'Next quote' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous quote' }));
    expect(scrollBy.mock.calls).toEqual([[{ left: 500 }], [{ left: -500 }]]);
  });

  it('says that the quotes are examples', () => {
    render(<TestimonialsSection />);
    expect(screen.getByText(/example quotes/i)).toBeInTheDocument();
  });

  it('updates the slide counter and supports jumping with pagination dots', () => {
    render(<TestimonialsSection />);
    const list = screen.getByRole('list', { name: 'What learners say' });
    const scrollTo = vi.fn();
    Object.assign(list, { scrollTo });
    Object.defineProperty(list.firstElementChild, 'clientWidth', { value: 500 });

    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Go to quote 3' }));
    expect(scrollTo).toHaveBeenCalledWith({ left: 1000, behavior: 'smooth' });
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go to quote 3' })).toHaveAttribute(
      'aria-current',
      'true'
    );
  });

  it('keeps advancing cleanly past the second slide during smooth scroll and renders effect2.png', () => {
    render(<TestimonialsSection />);
    const list = screen.getByRole('list', { name: 'What learners say' });
    const scrollBy = vi.fn();
    Object.assign(list, { scrollBy });
    Object.defineProperty(list.firstElementChild, 'clientWidth', { value: 500 });

    const next = screen.getByRole('button', { name: 'Next quote' });
    fireEvent.click(next);
    expect(screen.getByText('2 / 3')).toBeInTheDocument();

    Object.defineProperty(list, 'scrollLeft', { value: 550, configurable: true });
    fireEvent.scroll(list);
    expect(screen.getByText('2 / 3')).toBeInTheDocument();

    fireEvent.click(next);
    expect(screen.getByText('3 / 3')).toBeInTheDocument();

    // Intermediate scroll position before reaching target 1000 must not glitch back to 2 / 3
    Object.defineProperty(list, 'scrollLeft', { value: 650, configurable: true });
    fireEvent.scroll(list);
    expect(screen.getByText('3 / 3')).toBeInTheDocument();

    expect(document.querySelector('img[src="/effect2.png"]')).toBeInTheDocument();
  });
});
