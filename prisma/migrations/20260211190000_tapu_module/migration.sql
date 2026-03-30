-- Tapu Takip Modülü: Bank, TapuTransaction, TapuDocument

-- Bank (admin tarafından yönetilen banka listesi)
CREATE TABLE IF NOT EXISTS "Bank" (
    "id" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Bank_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Bank_isActive_idx" ON "Bank"("isActive");

-- TapuTransaction
CREATE TABLE IF NOT EXISTS "TapuTransaction" (
    "id" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "transactionType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "malikCariId" TEXT NOT NULL,
    "musteriCariId" TEXT NOT NULL,
    "vekilCariId" TEXT,
    "bankId" TEXT,
    "krediDurumu" TEXT DEFAULT 'NONE',
    "krediTutari" DECIMAL(14,2),
    "krediDosyaNo" TEXT,
    "islemTarihi" TIMESTAMP(3) NOT NULL,
    "randevuTarihi" TIMESTAMP(3),
    "tapuIl" TEXT,
    "tapuIlce" TEXT,
    "tapuMudurluk" TEXT,
    "notes" TEXT,
    "islemBedeli" DECIMAL(14,2),
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "odemeTipi" TEXT,
    "kapora" DECIMAL(14,2),
    "tapuHarci" DECIMAL(14,2),
    "masraflar" DECIMAL(14,2),
    "komisyon" DECIMAL(14,2),
    "propertySaleId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TapuTransaction_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "TapuTransaction" ADD CONSTRAINT "TapuTransaction_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TapuTransaction" ADD CONSTRAINT "TapuTransaction_malikCariId_fkey" FOREIGN KEY ("malikCariId") REFERENCES "CashCari"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TapuTransaction" ADD CONSTRAINT "TapuTransaction_musteriCariId_fkey" FOREIGN KEY ("musteriCariId") REFERENCES "CashCari"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TapuTransaction" ADD CONSTRAINT "TapuTransaction_vekilCariId_fkey" FOREIGN KEY ("vekilCariId") REFERENCES "CashCari"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TapuTransaction" ADD CONSTRAINT "TapuTransaction_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "Bank"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "TapuTransaction_propertyId_idx" ON "TapuTransaction"("propertyId");
CREATE INDEX IF NOT EXISTS "TapuTransaction_status_idx" ON "TapuTransaction"("status");
CREATE INDEX IF NOT EXISTS "TapuTransaction_transactionType_idx" ON "TapuTransaction"("transactionType");
CREATE INDEX IF NOT EXISTS "TapuTransaction_malikCariId_idx" ON "TapuTransaction"("malikCariId");
CREATE INDEX IF NOT EXISTS "TapuTransaction_musteriCariId_idx" ON "TapuTransaction"("musteriCariId");
CREATE INDEX IF NOT EXISTS "TapuTransaction_bankId_idx" ON "TapuTransaction"("bankId");
CREATE INDEX IF NOT EXISTS "TapuTransaction_islemTarihi_idx" ON "TapuTransaction"("islemTarihi");

-- TapuDocument
CREATE TABLE IF NOT EXISTS "TapuDocument" (
    "id" TEXT NOT NULL,
    "tapuTransactionId" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "originalFileName" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
    "versionNumber" INTEGER NOT NULL DEFAULT 1,
    "isActiveVersion" BOOLEAN NOT NULL DEFAULT true,
    "uploadedById" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TapuDocument_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "TapuDocument" ADD CONSTRAINT "TapuDocument_tapuTransactionId_fkey" FOREIGN KEY ("tapuTransactionId") REFERENCES "TapuTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "TapuDocument_tapuTransactionId_idx" ON "TapuDocument"("tapuTransactionId");
