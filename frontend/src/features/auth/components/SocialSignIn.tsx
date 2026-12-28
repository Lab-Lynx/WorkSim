import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getApiUrl } from '@/lib/api/client';
import { getSafeRedirectPath } from '@/lib/navigation';
import { useSignInProviders, type SignInProvider } from '../hooks/useSignInProviders';

const PROVIDERS: Record<SignInProvider, { label: string; icon: ReactNode }> = {
  google: {
    label: 'Google',
    icon: (
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06L5.84 9.9C6.71 7.3 9.14 5.38 12 5.38Z"
        />
      </svg>
    ),
  },
  github: {
    label: 'GitHub',
    icon: (
      <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
        <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.17c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.16 1.18a11 11 0 0 1 5.76 0c2.19-1.49 3.15-1.18 3.15-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
      </svg>
    ),
  },
};

/** Links, not requests: the browser itself must go to Google or GitHub and come back. */
export function SocialSignIn() {
  const { data } = useSignInProviders();
  const [searchParams] = useSearchParams();
  // The page that the user wanted before the login. The server brings them back there.
  const from = getSafeRedirectPath(searchParams.get('from'), '');
  const query = from ? `?from=${encodeURIComponent(from)}` : '';
  const providers = data?.filter((provider) => Object.hasOwn(PROVIDERS, provider)) ?? [];
  if (providers.length === 0) return null;

  return (
    <div className="mt-3 flex gap-3">
      {providers.map((provider) => (
        <a
          key={provider}
          href={getApiUrl(`/auth/social/${provider}${query}`)}
          aria-label={`Continue with ${PROVIDERS[provider].label}`}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[10px] border border-border bg-white text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-card"
        >
          {PROVIDERS[provider].icon}
          {PROVIDERS[provider].label}
        </a>
      ))}
    </div>
  );
}
