import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Prisma, type SocialProvider } from '@prisma/client';
import { prisma } from '../config/db.js';
import { NO_MAIL_DOMAIN } from './email.service.js';
import logger from '../utils/logger.js';
import * as social from '../integrations/social-sign-in.js';
import type { SocialIdentity } from '../integrations/social-sign-in.js';
import type { SafeUser } from './auth.service.js';

/** The login page has one message for each reason. */
export type SocialSignInReason =
  | 'cancelled'
  | 'expired'
  | 'email_not_verified'
  | 'disabled'
  | 'unavailable'
  | 'failed';

export class SocialSignInError extends Error {
  constructor(readonly reason: SocialSignInReason) {
    super(`Social sign-in failed: ${reason}`);
    this.name = 'SocialSignInError';
  }
}

/** Kept in an httpOnly cookie of the same browser until the provider sends the user back. */
export interface SocialSignInFlow {
  state: string;
  codeVerifier: string;
  /** The page that the user wanted before the login. */
  returnTo: string | null;
}

export interface SocialCallback {
  state?: string;
  code?: string;
  error?: string;
}

const NAME_MAX = 100;

const randomText = () => randomBytes(32).toString('base64url');

export const isSocialProvider = (value: string): value is SocialProvider =>
  (social.SOCIAL_PROVIDERS as string[]).includes(value);

export const getEnabledProviders = (): SocialProvider[] =>
  social.SOCIAL_PROVIDERS.filter(social.isProviderConfigured);

export const startSocialSignIn = (
  provider: SocialProvider,
  returnTo: string | null = null,
): { authorizeUrl: string; flow: SocialSignInFlow } => {
  if (!social.isProviderConfigured(provider)) throw new SocialSignInError('unavailable');
  const flow = { state: randomText(), codeVerifier: randomText(), returnTo };
  const codeChallenge = createHash('sha256').update(flow.codeVerifier).digest('base64url');
  return {
    authorizeUrl: social.buildAuthorizeUrl(provider, { state: flow.state, codeChallenge }),
    flow,
  };
};

const isSameState = (expected: string, received: string | undefined): boolean => {
  const a = Buffer.from(expected);
  const b = Buffer.from(received ?? '');
  return a.length === b.length && timingSafeEqual(a, b);
};

/** The account changed while we looked at it, so look again. */
class AccountChangedError extends Error {}

export const REPLACED_ACCOUNT_REASON =
  'Replaced: the owner of this email signed in with Google or GitHub, and nobody had verified the email here. The owner has a new account. Do not enable this one.';

/**
 * Nobody proved that they own the email of this account until now. A stranger may have registered it
 * and may be inside right now, so the owner gets a new account and never this one. Anything the
 * stranger still does, also a request that is running at this moment, only reaches the old account.
 * The email tokens go first, in the same order as in verifyEmail and resetPassword (no deadlock).
 */
const retireUnverifiedAccount = async (
  tx: Prisma.TransactionClient,
  userId: string,
  now: Date,
): Promise<void> => {
  await tx.emailVerificationToken.deleteMany({ where: { userId } });
  await tx.passwordResetToken.deleteMany({ where: { userId } });
  const { count } = await tx.user.updateMany({
    where: { id: userId, emailVerifiedAt: null, disabledAt: null },
    data: {
      email: `replaced-${userId}@${NO_MAIL_DOMAIN}`,
      disabledAt: now,
      disabledReason: REPLACED_ACCOUNT_REASON,
    },
  });
  if (count !== 1) throw new AccountChangedError();
  await tx.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: now },
  });
  await tx.gitHubOAuthState.deleteMany({ where: { userId } });
  await tx.gitHubConnection.deleteMany({ where: { userId } });
};

const findOrCreateUser = (provider: SocialProvider, identity: SocialIdentity): Promise<SafeUser> =>
  prisma.$transaction(async (tx) => {
    const { providerUserId } = identity;
    const linked = await tx.socialAccount.findUnique({
      where: { provider_providerUserId: { provider, providerUserId } },
      include: { user: true },
    });
    if (linked) {
      if (linked.user.disabledAt) throw new SocialSignInError('disabled');
      return linked.user;
    }

    // Without a verified email, somebody could open the account of another person.
    if (!identity.email) throw new SocialSignInError('email_not_verified');
    const email = identity.email.toLowerCase();
    const name = identity.name?.slice(0, NAME_MAX) ?? null;
    const socialAccounts = { create: { provider, providerUserId } };
    const now = new Date();

    const existing = await tx.user.findUnique({ where: { email } });
    if (existing?.disabledAt) throw new SocialSignInError('disabled');
    if (existing?.emailVerifiedAt) {
      return tx.user.update({ where: { id: existing.id }, data: { socialAccounts } });
    }
    if (existing) {
      await retireUnverifiedAccount(tx, existing.id, now);
      logger.info({ userId: existing.id, provider }, 'Unverified account replaced by its owner');
    }
    // The Terms stay open: the app asks for them after the sign-in (EP-59).
    return tx.user.create({ data: { email, name, emailVerifiedAt: now, socialAccounts } });
  });

/** Another request made or changed the same account a moment ago. */
const isConflict = (err: unknown): boolean =>
  err instanceof AccountChangedError ||
  (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002');

const MAX_ATTEMPTS = 3;

/** Finds, links or creates the account of a person that Google or GitHub sent back to us. */
export const completeSocialSignIn = async (
  provider: SocialProvider,
  flow: SocialSignInFlow | null,
  callback: SocialCallback,
): Promise<SafeUser> => {
  if (!social.isProviderConfigured(provider)) throw new SocialSignInError('unavailable');
  if (!flow || !isSameState(flow.state, callback.state)) throw new SocialSignInError('expired');
  if (callback.error) {
    throw new SocialSignInError(callback.error === 'access_denied' ? 'cancelled' : 'failed');
  }
  if (!callback.code) throw new SocialSignInError('failed');

  let identity: SocialIdentity;
  try {
    identity = await social.fetchSocialIdentity(provider, {
      code: callback.code,
      codeVerifier: flow.codeVerifier,
    });
  } catch (err) {
    logger.warn({ err, provider }, 'Could not read the user from the sign-in provider');
    throw new SocialSignInError('failed');
  }

  for (let attempt = 1; ; attempt += 1) {
    try {
      return await findOrCreateUser(provider, identity);
    } catch (err) {
      if (!isConflict(err) || attempt === MAX_ATTEMPTS) throw err;
    }
  }
};
