-- Migration B (Doc 14 §14.4): new columns and the attempts table. Existing rows become provider = 'chapa'.
-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "externalRef" VARCHAR(64),
ADD COLUMN     "intentCode" VARCHAR(12),
ADD COLUMN     "overpaidBy" DECIMAL(12,2),
ADD COLUMN     "payerName" VARCHAR(120),
ADD COLUMN     "provider" "PaymentProvider" NOT NULL DEFAULT 'chapa',
ADD COLUMN     "reviewNote" VARCHAR(500),
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT,
ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ALTER COLUMN "chapaTxRef" DROP NOT NULL;

-- CreateTable
CREATE TABLE "PaymentAttempt" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reference" VARCHAR(64) NOT NULL,
    "outcome" "PaymentAttemptOutcome" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentAttempt_userId_createdAt_idx" ON "PaymentAttempt"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentAttempt_paymentId_idx" ON "PaymentAttempt"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_intentCode_key" ON "Payment"("intentCode");

-- CreateIndex
CREATE INDEX "Payment_status_createdAt_idx" ON "Payment"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written SQL that Prisma cannot express (Doc 14 §14.3). Keep it when you edit the schema.

-- DR-13: one open manual intent per user
CREATE UNIQUE INDEX payment_one_open_intent_per_user
  ON "Payment" ("userId")
  WHERE "status" = 'pending' AND "provider" IN ('manual_cbe','manual_telebirr');

-- DR-14: a reference can be held by one live payment at a time
CREATE UNIQUE INDEX payment_reference_claimed_once
  ON "Payment" ("provider", "externalRef")
  WHERE "externalRef" IS NOT NULL AND "status" IN ('succeeded','under_review');

-- DR-12: a manual payment must carry its intent code and expiry
ALTER TABLE "Payment" ADD CONSTRAINT payment_manual_needs_intent
  CHECK ("provider" = 'chapa' OR ("intentCode" IS NOT NULL AND "expiresAt" IS NOT NULL));
