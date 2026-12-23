import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/index.js';
import asyncHandler from '../utils/asyncHandler.js';
import { SuccessResponse } from '../utils/ApiResponse.js';
import { setAuthCookies, setSocialFlowCookie, takeSocialFlowCookie } from '../utils/cookies.js';
import logger from '../utils/logger.js';
import { issueTokens } from '../services/auth.service.js';
import * as socialSignIn from '../services/social-sign-in.service.js';
import { SocialSignInError, type SocialSignInReason } from '../services/social-sign-in.service.js';

/** The browser is on our address here, so every answer sends it back to the app. */
const redirectToLogin = (res: Response, reason: SocialSignInReason) => {
  const url = new URL('/login', env.CLIENT_URL);
  url.searchParams.set('social', reason);
  res.redirect(url.toString());
};

const handleFailure = (res: Response, err: unknown) => {
  if (err instanceof SocialSignInError) return redirectToLogin(res, err.reason);
  logger.error({ err }, 'Social sign-in failed');
  return redirectToLogin(res, 'failed');
};

const queryText = (value: unknown) => (typeof value === 'string' ? value : undefined);

/** EP-61 */
export const listProviders = (_req: Request, res: Response): void => {
  res.status(HTTP_STATUS.OK).json(
    new SuccessResponse(HTTP_STATUS.OK, 'Sign-in providers', {
      providers: socialSignIn.getEnabledProviders(),
    }),
  );
};

/** EP-62 */
export const start = (req: Request, res: Response): void => {
  const provider = String(req.params.provider);
  try {
    if (!socialSignIn.isSocialProvider(provider)) throw new SocialSignInError('unavailable');
    const { authorizeUrl, flow } = socialSignIn.startSocialSignIn(provider);
    setSocialFlowCookie(res, provider, flow);
    res.redirect(authorizeUrl);
  } catch (err) {
    handleFailure(res, err);
  }
};

/** EP-63 */
export const callback = asyncHandler(async (req: Request, res: Response) => {
  const provider = String(req.params.provider);
  try {
    if (!socialSignIn.isSocialProvider(provider)) throw new SocialSignInError('unavailable');
    const flow = takeSocialFlowCookie(req, res, provider);
    const user = await socialSignIn.completeSocialSignIn(provider, flow, {
      state: queryText(req.query.state),
      code: queryText(req.query.code),
      error: queryText(req.query.error),
    });
    setAuthCookies(res, await issueTokens(user));
    res.redirect(new URL('/dashboard', env.CLIENT_URL).toString());
  } catch (err) {
    handleFailure(res, err);
  }
});
