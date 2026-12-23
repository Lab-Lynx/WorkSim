/**
 * Public User object from Doc 5 §5.3.0 plus the Doc 14 §14.8 terms fields.
 * Never includes passwordHash, token hashes or the disable reason.
 */
export type SerializedUser = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  emailVerifiedAt: string | null;
  createdAt: string;
  termsAcceptedAt: string | null;
  termsVersion: string | null;
};

export type SerializeUserInput = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  termsAcceptedAt: Date | null;
  termsVersion: string | null;
};

export const serializeUser = (user: SerializeUserInput): SerializedUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
  createdAt: user.createdAt.toISOString(),
  termsAcceptedAt: user.termsAcceptedAt ? user.termsAcceptedAt.toISOString() : null,
  termsVersion: user.termsVersion,
});
