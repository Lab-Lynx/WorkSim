import type { SocialProvider } from '@prisma/client';
import { env } from '../config/env.js';

const TIMEOUT_MS = 10_000;
const USER_AGENT = 'WorkSim';

/** Who the user is at the provider. `email` is null when the provider did not verify it. */
export interface SocialIdentity {
  providerUserId: string;
  email: string | null;
  name: string | null;
}

export class SocialProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SocialProviderError';
  }
}

interface ProviderConfig {
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  credentials: () => { id?: string; secret?: string };
  readIdentity: (accessToken: string) => Promise<SocialIdentity>;
}

const readJson = async (url: string, init: RequestInit): Promise<unknown> => {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    body = await response.json();
  } catch {
    throw new SocialProviderError(`No readable answer from ${new URL(url).host}`);
  }
  if (!response.ok) {
    throw new SocialProviderError(`${new URL(url).host} answered ${response.status}`);
  }
  return body;
};

const get = (url: string, accessToken: string) =>
  readJson(url, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
      'User-Agent': USER_AGENT,
    },
  });

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

const PROVIDERS: Record<SocialProvider, ProviderConfig> = {
  google: {
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
    credentials: () => ({
      id: env.GOOGLE_SIGNIN_CLIENT_ID,
      secret: env.GOOGLE_SIGNIN_CLIENT_SECRET,
    }),
    readIdentity: async (accessToken) => {
      const user = (await get(
        'https://openidconnect.googleapis.com/v1/userinfo',
        accessToken,
      )) as { sub?: unknown; email?: unknown; email_verified?: unknown; name?: unknown };
      const providerUserId = text(user.sub);
      if (!providerUserId) throw new SocialProviderError('Google sent no user ID');
      return {
        providerUserId,
        email: user.email_verified === true ? text(user.email) : null,
        name: text(user.name),
      };
    },
  },
  github: {
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
    credentials: () => ({
      id: env.GITHUB_SIGNIN_CLIENT_ID,
      secret: env.GITHUB_SIGNIN_CLIENT_SECRET,
    }),
    readIdentity: async (accessToken) => {
      const [user, emails] = await Promise.all([
        get('https://api.github.com/user', accessToken) as Promise<{
          id?: unknown;
          login?: unknown;
          name?: unknown;
        }>,
        // The email on the profile is only text. This list says which address is verified.
        get('https://api.github.com/user/emails', accessToken),
      ]);
      if (typeof user.id !== 'number') throw new SocialProviderError('GitHub sent no user ID');
      const primary = Array.isArray(emails)
        ? (emails as { email?: unknown; primary?: unknown; verified?: unknown }[]).find(
            (item) => item.primary === true && item.verified === true,
          )
        : undefined;
      return {
        providerUserId: String(user.id),
        email: text(primary?.email),
        name: text(user.name) ?? text(user.login),
      };
    },
  },
};

export const SOCIAL_PROVIDERS = Object.keys(PROVIDERS) as SocialProvider[];

export const isProviderConfigured = (provider: SocialProvider): boolean => {
  const { id, secret } = PROVIDERS[provider].credentials();
  return Boolean(id && secret);
};

/** On the same server as GITHUB_CALLBACK_URL, so this needs no setting of its own. */
export const socialCallbackUrl = (provider: SocialProvider): string =>
  new URL(`/api/v1/auth/social/${provider}/callback`, env.GITHUB_CALLBACK_URL).toString();

export const buildAuthorizeUrl = (
  provider: SocialProvider,
  { state, codeChallenge }: { state: string; codeChallenge: string },
): string => {
  const config = PROVIDERS[provider];
  const url = new URL(config.authorizeUrl);
  url.search = new URLSearchParams({
    client_id: config.credentials().id ?? '',
    redirect_uri: socialCallbackUrl(provider),
    response_type: 'code',
    scope: config.scope,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return url.toString();
};

/** Trades the code for a token, reads the user with it, and forgets the token. */
export const fetchSocialIdentity = async (
  provider: SocialProvider,
  { code, codeVerifier }: { code: string; codeVerifier: string },
): Promise<SocialIdentity> => {
  const config = PROVIDERS[provider];
  const { id = '', secret = '' } = config.credentials();
  const token = (await readJson(config.tokenUrl, {
    method: 'POST',
    headers: {
      // GitHub answers in JSON only with this exact value.
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': USER_AGENT,
    },
    body: new URLSearchParams({
      client_id: id,
      client_secret: secret,
      code,
      code_verifier: codeVerifier,
      grant_type: 'authorization_code',
      redirect_uri: socialCallbackUrl(provider),
    }).toString(),
  })) as { access_token?: unknown };
  const accessToken = text(token.access_token);
  if (!accessToken) throw new SocialProviderError(`${provider} refused the code`);
  return config.readIdentity(accessToken);
};
