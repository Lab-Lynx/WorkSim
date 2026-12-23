-- One repository for each track, in place of one for each user.
DROP INDEX "StarterRepo_userId_key";
CREATE UNIQUE INDEX "StarterRepo_userId_starterTemplate_key" ON "StarterRepo"("userId", "starterTemplate");

-- Each ticket now knows its repository.
ALTER TABLE "Ticket" ADD COLUMN "starterRepoId" TEXT;

-- Until now a user had one repository, so every old ticket belongs to it.
UPDATE "Ticket" SET "starterRepoId" = r."id"
FROM "StarterRepo" r
WHERE r."userId" = "Ticket"."userId";

CREATE INDEX "Ticket_starterRepoId_idx" ON "Ticket"("starterRepoId");
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_starterRepoId_fkey"
  FOREIGN KEY ("starterRepoId") REFERENCES "StarterRepo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
