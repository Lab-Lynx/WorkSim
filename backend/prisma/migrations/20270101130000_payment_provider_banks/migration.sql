-- Seven more manual banks and wallets (Doc 14 §14.10). Adding a value to an enum is additive, so
-- existing rows and the old two values are untouched. `IF NOT EXISTS` keeps the migration
-- idempotent: a re-run on a database that already has the value is a no-op, not an error.
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'manual_mpesa';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'manual_dashen';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'manual_boa';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'manual_cbebirr';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'manual_awash';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'manual_siinqee';
ALTER TYPE "PaymentProvider" ADD VALUE IF NOT EXISTS 'manual_kaafiebirr';
