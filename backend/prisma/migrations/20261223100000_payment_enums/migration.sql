-- Migration A (Doc 14 §14.4): enum values only. PostgreSQL cannot use a new enum value in the
-- transaction that adds it, and the next migration needs under_review in an index.
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'under_review';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'rejected';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'expired';

CREATE TYPE "PaymentProvider" AS ENUM ('chapa', 'manual_cbe', 'manual_telebirr');
CREATE TYPE "PaymentAttemptOutcome" AS ENUM ('verified', 'not_found', 'amount_too_low', 'wrong_receiver', 'too_early', 'already_claimed', 'provider_unavailable');
