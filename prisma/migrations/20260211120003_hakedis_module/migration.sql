-- AlterTable
ALTER TABLE "CashTransaction" ADD COLUMN     "hakedisPeriodId" TEXT,
ADD COLUMN     "hakedisUserId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "iban" TEXT;

-- CreateTable
CREATE TABLE "HakedisApproval" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedAt" TIMESTAMP(3),
    "approvedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HakedisApproval_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HakedisApproval_periodId_idx" ON "HakedisApproval"("periodId");

-- CreateIndex
CREATE INDEX "HakedisApproval_status_idx" ON "HakedisApproval"("status");

-- CreateIndex
CREATE UNIQUE INDEX "HakedisApproval_userId_periodId_key" ON "HakedisApproval"("userId", "periodId");

-- CreateIndex
CREATE INDEX "CashTransaction_hakedisUserId_hakedisPeriodId_idx" ON "CashTransaction"("hakedisUserId", "hakedisPeriodId");

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_hakedisUserId_fkey" FOREIGN KEY ("hakedisUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_hakedisPeriodId_fkey" FOREIGN KEY ("hakedisPeriodId") REFERENCES "ClosingPeriod"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HakedisApproval" ADD CONSTRAINT "HakedisApproval_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HakedisApproval" ADD CONSTRAINT "HakedisApproval_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "ClosingPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;
