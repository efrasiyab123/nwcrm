-- CreateTable
CREATE TABLE "MutabakatLog" (
    "id" TEXT NOT NULL,
    "cashCariId" TEXT NOT NULL,
    "periodFrom" TIMESTAMP(3) NOT NULL,
    "periodTo" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,
    "notedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MutabakatLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MutabakatLog_cashCariId_idx" ON "MutabakatLog"("cashCariId");

-- CreateIndex
CREATE INDEX "MutabakatLog_cashCariId_periodFrom_periodTo_idx" ON "MutabakatLog"("cashCariId", "periodFrom", "periodTo");

-- AddForeignKey
ALTER TABLE "MutabakatLog" ADD CONSTRAINT "MutabakatLog_cashCariId_fkey" FOREIGN KEY ("cashCariId") REFERENCES "CashCari"("id") ON DELETE CASCADE ON UPDATE CASCADE;
