-- Existing versions keep their value: 1 becomes '1'.
ALTER TABLE "Evaluation" ALTER COLUMN "promptVersion" DROP DEFAULT;
ALTER TABLE "Evaluation" ALTER COLUMN "promptVersion" TYPE VARCHAR(20) USING "promptVersion"::text;
ALTER TABLE "Evaluation" ALTER COLUMN "promptVersion" SET DEFAULT '1';
