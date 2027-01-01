-- CreateEnum
CREATE TYPE "PayeeAccountKind" AS ENUM ('account', 'phone');

-- CreateEnum
CREATE TYPE "ReceiverMatch" AS ENUM ('matched', 'mismatch', 'ambiguous', 'not_checked');

-- CreateTable
CREATE TABLE "PayeeAccount" (
    "id" TEXT NOT NULL,
    "provider" "PaymentProvider" NOT NULL,
    "kind" "PayeeAccountKind" NOT NULL,
    "value" TEXT NOT NULL,
    "holderName" TEXT NOT NULL,
    "label" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayeeAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PayeeAccount_provider_enabled_idx" ON "PayeeAccount"("provider", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "PayeeAccount_provider_value_key" ON "PayeeAccount"("provider", "value");

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "payeeAccountId" TEXT;

-- CreateIndex
CREATE INDEX "Payment_payeeAccountId_idx" ON "Payment"("payeeAccountId");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_payeeAccountId_fkey" FOREIGN KEY ("payeeAccountId") REFERENCES "PayeeAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "PaymentAttempt" ADD COLUMN     "amountFound" DECIMAL(12,2),
ADD COLUMN     "confirmedBefore" BOOLEAN,
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "providerRef" VARCHAR(128),
ADD COLUMN     "rawResult" JSONB,
ADD COLUMN     "receiverMatch" "ReceiverMatch";
