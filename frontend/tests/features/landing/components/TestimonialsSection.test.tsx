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
});
