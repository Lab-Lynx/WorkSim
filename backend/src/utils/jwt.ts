import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AccessTokenPayload {
  id: string;
  role: string;
  /** Issued-at, in seconds. Present on any token minted by generateAccessToken. */
  iat?: number;
  exp?: number;
}

export interface RefreshTokenPayload {
  id: string;
  iat?: number;
  exp?: number;
}

// Pin the signing algorithm so a token can never be verified under a different
// (e.g. attacker-chosen) algorithm. The secrets are symmetric, so HS256.
const ALGORITHM: jwt.Algorithm = 'HS256';

export const generateAccessToken = (payload: AccessTokenPayload): string =>
  jwt.sign({ id: payload.id, role: payload.role }, env.ACCESS_TOKEN_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: env.ACCESS_TOKEN_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });

export const verifyAccessToken = (token: string): AccessTokenPayload =>
  jwt.verify(token, env.ACCESS_TOKEN_SECRET, { algorithms: [ALGORITHM] }) as AccessTokenPayload;

export const generateRefreshToken = (payload: RefreshTokenPayload): string =>
  jwt.sign({ id: payload.id }, env.REFRESH_TOKEN_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: env.REFRESH_TOKEN_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    jwtid: randomUUID(),
  });

export const verifyRefreshToken = (token: string): RefreshTokenPayload =>
  jwt.verify(token, env.REFRESH_TOKEN_SECRET, { algorithms: [ALGORITHM] }) as RefreshTokenPayload;
