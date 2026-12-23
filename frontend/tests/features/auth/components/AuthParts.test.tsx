import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  AuthHeading,
  AuthPrimaryLink,
  AuthSubmitButton,
  AuthSwitch,
} from '@/features/auth/components/AuthParts';

describe('AuthParts', () => {
  it('shows a heading that can take the focus, two links and a button', () => {
    render(
      <>
        <AuthHeading title="Welcome back">Please enter your details.</AuthHeading>
        <AuthSubmitButton isPending pendingLabel="Logging in…">
          Log in
        </AuthSubmitButton>
        <AuthPrimaryLink to="/dashboard">Go to dashboard</AuthPrimaryLink>
        <AuthSwitch text="New here?" to="/register">
          Create an account
        </AuthSwitch>
      </>,
      { wrapper: MemoryRouter }
    );

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByText('Please enter your details.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Logging in…' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Go to dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register');
  });
});
