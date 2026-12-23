-- AlterTable
ALTER TABLE "Evaluation" ADD COLUMN     "communicationBreakdown" JSONB,
ADD COLUMN     "model" VARCHAR(60),
ADD COLUMN     "promptVersion" INTEGER DEFAULT 1;

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN     "evidence" JSONB;

-- CreateTable
CREATE TABLE "AiUsageLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "ticketId" TEXT,
    "provider" VARCHAR(20) NOT NULL,
    "purpose" VARCHAR(40) NOT NULL,
    "model" VARCHAR(60) NOT NULL,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "latencyMs" INTEGER NOT NULL,
    "outcome" VARCHAR(20) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiUsageLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiUsageLog_createdAt_idx" ON "AiUsageLog"("createdAt");

-- CreateIndex
CREATE INDEX "AiUsageLog_provider_createdAt_idx" ON "AiUsageLog"("provider", "createdAt");

