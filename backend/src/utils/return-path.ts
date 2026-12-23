import { env } from '../config/env.js';

const MAX_LENGTH = 500;

/**
 * The page in our app that a user wanted before the login, or null when the text could lead to
 * another website. Only a path with one slash at the start is good: browsers read `//host` and
 * `/\host` as another address.
 */
export const safeReturnPath = (value: unknown): string | null => {
  if (typeof value !== 'string' || value.length > MAX_LENGTH) return null;
  if (!/^\/(?!\/)[\x21-\x7e]*$/.test(value) || value.includes('\\')) return null;
  const url = new URL(value, env.CLIENT_URL);
  // `/./` + `/host` becomes `//host` after the browser cleans the path.
  if (url.origin !== new URL(env.CLIENT_URL).origin || url.pathname.startsWith('//')) return null;
  return url.pathname + url.search + url.hash;
};
