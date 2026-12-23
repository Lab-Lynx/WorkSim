import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Prisma, type SocialProvider } from '@prisma/client';
import { prisma } from '../config/db.js';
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
): { authorizeUrl: string; flow: SocialSignInFlow } => {
  if (!social.isProviderConfigured(provider)) throw new SocialSignInError('unavailable');
  const flow = { state: randomText(), codeVerifier: randomText() };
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
    if (!existing) {
      // The Terms stay open: the app asks for them after the sign-in (EP-59).
      return tx.user.create({ data: { email, name, emailVerifiedAt: now, socialAccounts } });
    }
    if (existing.disabledAt) throw new SocialSignInError('disabled');
    if (existing.emailVerifiedAt) {
      return tx.user.update({ where: { id: existing.id }, data: { socialAccounts } });
    }

    // Nobody proved that they own this email until now. A stranger may have registered it and may
    // know the password, so everything that lets them in, or that they decided, goes away.
    await tx.refreshToken.updateMany({
      where: { userId: existing.id, revokedAt: null },
      data: { revokedAt: now },
    });
    await tx.gitHubConnection.deleteMany({ where: { userId: existing.id } });
    logger.info({ userId: existing.id, provider }, 'Unverified account taken over by its owner');
    return tx.user.update({
      where: { id: existing.id },
      data: {
        passwordHash: null,
        name: name ?? existing.name,
        emailVerifiedAt: now,
        termsAcceptedAt: null,
        termsVersion: null,
        socialAccounts,
      },
    });
  });

const isUniqueConflict = (err: unknown): boolean =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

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

  try {
    return await findOrCreateUser(provider, identity);
  } catch (err) {
    if (!isUniqueConflict(err)) throw err;
    // Another request made the same account a moment ago. Now it is there to be found.
    return findOrCreateUser(provider, identity);
  }
};
