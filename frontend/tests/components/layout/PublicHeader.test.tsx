import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PublicHeader } from '@/components/layout/PublicHeader';

const show = (route = '/pricing') =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <PublicHeader />
      <div id="features" />
    </MemoryRouter>
  );

describe('PublicHeader', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens the phone menu, and closes it after a choice', () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    show();
    const button = screen.getByRole('button', { name: 'Menu' });
    const menu = document.getElementById('public-menu')!;
    expect(menu).not.toBeVisible();
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(within(menu).getByRole('link', { name: 'Contact' }));
    expect(menu).not.toBeVisible();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('marks the page that is open', () => {
    show();
    expect(screen.getByRole('link', { name: 'Pricing' })).toHaveAttribute('aria-current', 'page');
  });

  it('goes to the part of the page in the address', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    show('/#features');
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('features'));
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });
});
