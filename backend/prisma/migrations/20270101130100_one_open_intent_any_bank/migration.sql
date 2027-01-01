-- DR-13 says one open manual intent per user. The index that enforces it named the only two banks
-- that existed, so an intent at any bank added since would slip past it and a user could hold
-- several open intents at once. Name the one provider that is not a manual transfer instead, so
-- every bank is covered now and any bank added later is covered without another migration.
--
-- A separate migration file on purpose: PostgreSQL refuses to use an enum value in the same
-- transaction that added it, and the banks were added in the migration just before this one.
DROP INDEX IF EXISTS payment_one_open_intent_per_user;

CREATE UNIQUE INDEX payment_one_open_intent_per_user
  ON "Payment" ("userId")
  WHERE "status" = 'pending' AND "provider" <> 'chapa';
