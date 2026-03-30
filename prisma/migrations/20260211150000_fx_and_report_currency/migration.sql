-- CreateTable
CREATE TABLE "FxRate" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "baseCurrency" TEXT NOT NULL,
    "quoteCurrency" TEXT NOT NULL DEFAULT 'TRY',
    "rate" DECIMAL(18,6) NOT NULL,
    "source" TEXT NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isOfficial" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "FxRate_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "CashTransaction" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'TRY',
ADD COLUMN "exchangeRate" DECIMAL(18,6),
ADD COLUMN "exchangeRateDate" TIMESTAMP(3),
ADD COLUMN "exchangeRateSource" TEXT,
ADD COLUMN "netAmountTry" DECIMAL(14,2);

-- CreateIndex
CREATE UNIQUE INDEX "FxRate_date_baseCurrency_quoteCurrency_source_key" ON "FxRate"("date", "baseCurrency", "quoteCurrency", "source");
CREATE INDEX "FxRate_date_idx" ON "FxRate"("date");
CREATE INDEX "FxRate_baseCurrency_quoteCurrency_idx" ON "FxRate"("baseCurrency", "quoteCurrency");
