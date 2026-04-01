-- AlterTable
ALTER TABLE "CashCari"
ADD COLUMN "specialties" JSONB,
ADD COLUMN "score" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "isActiveWorker" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "CashCari_isActiveWorker_idx" ON "CashCari"("isActiveWorker");
