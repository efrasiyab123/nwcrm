-- AlterTable
ALTER TABLE "CashCari" ADD COLUMN     "defaultCurrency" TEXT DEFAULT 'TRY',
ADD COLUMN     "defaultDueDays" INTEGER,
ADD COLUMN     "defaultTevkifat" DECIMAL(5,2),
ADD COLUMN     "defaultVatProfile" TEXT,
ADD COLUMN     "iban" TEXT,
ADD COLUMN     "riskLimit" DECIMAL(14,2),
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE "CariLedger" (
    "id" TEXT NOT NULL,
    "cashCariId" TEXT NOT NULL,
    "transactionDate" TIMESTAMP(3) NOT NULL,
    "docType" TEXT NOT NULL,
    "docNo" TEXT,
    "description" TEXT,
    "debit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sourceInvoiceId" TEXT,
    "sourceReceiptId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CariLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CariLedger_cashCariId_idx" ON "CariLedger"("cashCariId");

-- CreateIndex
CREATE INDEX "CariLedger_cashCariId_transactionDate_idx" ON "CariLedger"("cashCariId", "transactionDate");

-- CreateIndex
CREATE INDEX "CashCari_status_idx" ON "CashCari"("status");

-- AddForeignKey
ALTER TABLE "CariLedger" ADD CONSTRAINT "CariLedger_cashCariId_fkey" FOREIGN KEY ("cashCariId") REFERENCES "CashCari"("id") ON DELETE CASCADE ON UPDATE CASCADE;
