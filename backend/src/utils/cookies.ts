import type { Request, Response, CookieOptions } from 'express';
import { safeReturnPath } from './return-path.js';
import { env } from '../config/env.js';

const isProd = env.NODE_ENV === 'production';

// Different domains in production (per team decision) => the refresh/access
// cookies must be SameSite=None + Secure, or the browser drops them on the
// cross-site request entirely. Locally, frontend (5173) and backend (3000)
// are both "localhost" — just different ports — which browsers treat as
// same-site, so Lax works there without needing HTTPS.
const baseCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'lax',
  domain: env.COOKIE_DOMAIN || undefined,
};

/**
 * Turns a jsonwebtoken `expiresIn` style string ("15m", "30d", "3600s")
 * into milliseconds, for use as a cookie's maxAge. Falls back to 15 minutes
 * on anything it can't parse — fails safe (short-lived), not open-ended.
 */
export function parseDurationToMs(duration: string): number {
  const match = /^(\d+)\s*(ms|s|m|h|d)?$/i.exec(duration.trim());
  if (!match) return 15 * 60 * 1000;

  const value = Number(match[1]);
  const unit = (match[2] ?? 's').toLowerCase();
  const multipliers: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return value * multipliers[unit];
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export const setAuthCookies = (res: Response, tokens: AuthTokens): void => {
  res.cookie('accessToken', tokens.accessToken, {
    ...baseCookieOptions,
    path: '/',
    maxAge: parseDurationToMs(env.ACCESS_TOKEN_EXPIRES_IN),
  });

  res.cookie('refreshToken', tokens.refreshToken, {
    ...baseCookieOptions,
    // Scoped to the auth routes only — no reason to send the refresh
    // token on every single API call, only when actually refreshing.
    path: '/api/v1/auth',
    maxAge: parseDurationToMs(env.REFRESH_TOKEN_EXPIRES_IN),
  });
};

export const clearAuthCookies = (res: Response): void => {
  res.clearCookie('accessToken', { ...baseCookieOptions, path: '/' });
  res.clearCookie('refreshToken', { ...baseCookieOptions, path: '/api/v1/auth' });
};

const SOCIAL_FLOW_TTL_MS = 10 * 60 * 1000;
const socialFlowCookie = (provider: string) => ({
  name: `socialFlow_${provider}`,
  // Lax and not None: the browser sends it when the provider sends the user back, and never with
  // a request that another website makes.
  options: {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: `/api/v1/auth/social/${provider}`,
  } satisfies CookieOptions,
});

export const setSocialFlowCookie = (
  res: Response,
  provider: string,
  flow: { state: string; codeVerifier: string; returnTo: string | null },
): void => {
  const { name, options } = socialFlowCookie(provider);
  res.cookie(
    name,
    [flow.state, flow.codeVerifier, Buffer.from(flow.returnTo ?? '').toString('base64url')].join(
      '.',
    ),
    {
      ...options,
      maxAge: SOCIAL_FLOW_TTL_MS,
    },
  );
};

/** Reads the cookie and removes it, so that each sign-in works once. */
export const takeSocialFlowCookie = (
  req: Request,
  res: Response,
  provider: string,
): { state: string; codeVerifier: string; returnTo: string | null } | null => {
  const { name, options } = socialFlowCookie(provider);
  res.clearCookie(name, options);
  const [state, codeVerifier, returnTo = ''] = String(req.cookies?.[name] ?? '').split('.');
  return state && codeVerifier
    ? {
        state,
        codeVerifier,
        // Checked again: a cookie comes from the browser.
        returnTo: safeReturnPath(Buffer.from(returnTo, 'base64url').toString()),
      }
    : null;
};

const GITHUB_CONNECT_TTL_MS = 10 * 60 * 1000;
const GITHUB_CONNECT_COOKIE = 'githubConnectState';
// Same cross-site rules as the auth cookies: /connect is an XHR, and in production the frontend and
// API are on different domains, so the connect cookie must survive the same round-trip those do.
// Scoped to the GitHub routes the callback redirect lands on.
const githubConnectCookieOptions: CookieOptions = {
  ...baseCookieOptions,
  path: '/api/v1/github',
};

/** Binds the connect flow to the browser that started it, so only that browser can finish it. */
export const setGitHubConnectCookie = (res: Response, state: string): void => {
  res.cookie(GITHUB_CONNECT_COOKIE, state, {
    ...githubConnectCookieOptions,
    maxAge: GITHUB_CONNECT_TTL_MS,
  });
};

/** Reads the browser-bound connect state and removes it, so each link finishes once. */
export const takeGitHubConnectCookie = (req: Request, res: Response): string | undefined => {
  res.clearCookie(GITHUB_CONNECT_COOKIE, githubConnectCookieOptions);
  const value = req.cookies?.[GITHUB_CONNECT_COOKIE];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};
