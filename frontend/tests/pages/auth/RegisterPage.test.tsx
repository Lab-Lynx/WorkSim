import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import RegisterPage from '@/pages/auth/RegisterPage';
import * as apiClient from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { useAuthStore } from '@/store/auth.store';
import type { User } from '@/types';


const mockUser: User = {
    id: 'usr-123',
    name: 'Taylor Dev',
    email: 'taylor@example.com',
    role: 'student',
    emailVerifiedAt: null,
    createdAt: '2026-09-28T00:00:00.000Z',
};

function renderRegisterPage(queryClient: QueryClient) {
    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={['/register']}>
                <RegisterPage />
                <CurrentLocation />
            </MemoryRouter>
        </QueryClientProvider>
    );
}

function CurrentLocation() {
    const location = useLocation();
    return <output data-testid="current-location">{location.pathname}{location.search}</output>;
}

describe('FE-067 · RegisterPage (doc 10 §10.22 PG-01; doc 6 PG-01; doc 11 §11.2.17)', () => {
    let queryClient: QueryClient;
    let apiRequestSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        useAuthStore.getState().clearAuth();
        queryClient = new QueryClient({
            defaultOptions: {
                queries: { retry: false },
                mutations: { retry: false },
            },
        });
        // The Google and GitHub buttons have their own test.
        queryClient.setQueryData(queryKeys.signInProviders, []);
        apiRequestSpy = vi.spyOn(apiClient, 'apiRequest');
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('initial form: renders title, required fields, hint, submit button, and login link without success view', () => {
        renderRegisterPage(queryClient);

        // Document title
        expect(document.title).toContain('Create account');

        // Heading with tabIndex={-1}
        const heading = screen.getByRole('heading', { level: 1 });
        expect(heading).toHaveTextContent(/create (your )?account/i);
        expect(heading).toHaveAttribute('tabIndex', '-1');

        // Name, email, and password fields
        expect(screen.getByLabelText(/^full name$/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();

        // Password hint
        expect(screen.getByText(/at least 12 characters/i)).toBeInTheDocument();

        // Submit button
        expect(screen.getByRole('button', { name: 'Register' })).toBeInTheDocument();

        // Login link
        const loginLink = screen.getByRole('link', { name: /log in|sign in/i });
        expect(loginLink).toBeInTheDocument();
        expect(loginLink).toHaveAttribute('href', '/login');

        // Terms and Privacy open in a new tab, so the form is not lost
        for (const [name, href] of [['Terms', '/legal/terms'], ['Privacy Policy', '/legal/privacy']] as const) {
            const link = screen.getByRole('link', { name });
            expect(link).toHaveAttribute('href', href);
            expect(link).toHaveAttribute('target', '_blank');
        }
        expect(screen.getByRole('checkbox', { name: /i agree to the terms/i })).not.toBeChecked();

        // Success view not present
        expect(screen.queryByRole('heading', { name: /check your email/i })).not.toBeInTheDocument();
    });

    it('validation: prevents submission on invalid fields and displays client validation errors', async () => {
        renderRegisterPage(queryClient);

        const submitBtn = screen.getByRole('button', { name: 'Register' });
        fireEvent.click(submitBtn);

        await waitFor(() => {
            expect(screen.getByText(/name must be at least 2 characters/i)).toBeInTheDocument();
            expect(screen.getByText(/email is required|enter a valid email/i)).toBeInTheDocument();
            expect(screen.getByText(/password must be between 12 and 72 characters/i)).toBeInTheDocument();
            expect(screen.getByText(/you must accept the terms/i)).toBeInTheDocument();
        });

        expect(apiRequestSpy).not.toHaveBeenCalled();
    });

    it('success: registers user, seeds queryKeys.me, and redirects directly to email verification', async () => {
        apiRequestSpy.mockResolvedValueOnce({
            statusCode: 201,
            message: 'User registered',
            data: { user: mockUser },
        });

        renderRegisterPage(queryClient);

        fireEvent.change(screen.getByLabelText(/^full name$/i), { target: { value: 'Taylor Dev' } });
        fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: 'taylor@example.com' } });
        fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'password1234' } });
        fireEvent.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));

        const submitBtn = screen.getByRole('button', { name: 'Register' });
        fireEvent.click(submitBtn);

        await waitFor(() => {
            expect(screen.getByTestId('current-location')).toHaveTextContent('/verify-email?email=taylor%40example.com');
        });

        // The backend refuses a sign-up without this
        expect(apiRequestSpy).toHaveBeenCalledWith('POST', '/auth/register', {
            body: { name: 'Taylor Dev', email: 'taylor@example.com', password: 'password1234', acceptTerms: true },
        });

        // Seeds queryKeys.me (D-10) and auth store
        expect(queryClient.getQueryData(queryKeys.me)).toEqual(mockUser);
        expect(useAuthStore.getState().user).toEqual(mockUser);

    });

    it('server 409: maps duplicate email error to email field and focuses email input', async () => {
        apiRequestSpy.mockRejectedValueOnce(
            new ApiError(409, 'An account with this email address already exists', 'api')
        );

        renderRegisterPage(queryClient);

        const nameInput = screen.getByLabelText(/^full name$/i);
        const emailInput = screen.getByLabelText(/^email$/i);
        const passwordInput = screen.getByLabelText(/^password$/i);

        fireEvent.change(nameInput, { target: { value: 'Taylor Dev' } });
        fireEvent.change(emailInput, { target: { value: 'taylor@example.com' } });
        fireEvent.change(passwordInput, { target: { value: 'password1234' } });
        fireEvent.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));

        const submitBtn = screen.getByRole('button', { name: 'Register' });
        fireEvent.click(submitBtn);

        await waitFor(() => {
            expect(screen.getByText(/an account with this email address already exists/i)).toBeInTheDocument();
        });

        // Email input must be focused on 409
        expect(emailInput).toHaveFocus();
    });

    it('pending: disables form fields and shows pending indicator while registration is in flight', async () => {
        let resolveRegistration: (val: unknown) => void;
        apiRequestSpy.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveRegistration = resolve;
                })
        );

        renderRegisterPage(queryClient);

        const nameInput = screen.getByLabelText(/^full name$/i);
        const emailInput = screen.getByLabelText(/^email$/i);
        const passwordInput = screen.getByLabelText(/^password$/i);

        fireEvent.change(nameInput, { target: { value: 'Taylor Dev' } });
        fireEvent.change(emailInput, { target: { value: 'taylor@example.com' } });
        fireEvent.change(passwordInput, { target: { value: 'password1234' } });
        fireEvent.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));

        const submitBtn = screen.getByRole('button', { name: 'Register' });
        fireEvent.click(submitBtn);

        await waitFor(() => {
            expect(screen.getByText(/creating account/i)).toBeInTheDocument();
        });

        expect(nameInput).toBeDisabled();
        expect(emailInput).toBeDisabled();
        expect(passwordInput).toBeDisabled();
        expect(submitBtn).toBeDisabled();

        act(() => {
            resolveRegistration({
                statusCode: 201,
                message: 'User registered',
                data: { user: mockUser },
            });
        });

        await waitFor(() => {
            expect(screen.getByTestId('current-location')).toHaveTextContent('/verify-email?email=taylor%40example.com');
        });
    });

    // The buttons themselves have their own test. These two keep them on this page.
    describe('register with Google or GitHub', () => {
        it('offers every provider that has keys, pointing at the API', () => {
            apiClient.configureApiClient({
                baseUrl: 'https://api.example.com/api/v1',
                onSessionExpired: vi.fn(),
            });
            queryClient.setQueryData(queryKeys.signInProviders, ['google', 'github']);

            renderRegisterPage(queryClient);

            expect(screen.getByRole('link', { name: 'Continue with Google' })).toHaveAttribute(
                'href',
                'https://api.example.com/api/v1/auth/social/google'
            );
            expect(screen.getByRole('link', { name: 'Continue with GitHub' })).toHaveAttribute(
                'href',
                'https://api.example.com/api/v1/auth/social/github'
            );

            apiClient.configureApiClient(null);
        });

        it('offers none when the server has no keys', () => {
            renderRegisterPage(queryClient);

            expect(screen.queryByRole('link', { name: /continue with/i })).not.toBeInTheDocument();
        });
    });
});
