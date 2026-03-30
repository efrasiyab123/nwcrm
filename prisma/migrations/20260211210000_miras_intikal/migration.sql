-- Miras İntikal İşlemleri modülü
-- CreateTable Inheritance
CREATE TABLE IF NOT EXISTS "Inheritance" (
    "id" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "deceasedCariId" TEXT NOT NULL,
    "deathDate" TIMESTAMP(3) NOT NULL,
    "assignedUserId" TEXT,
    "processStartDate" TIMESTAMP(3),
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "adliyeBasvuruTarihi" TIMESTAMP(3),
    "adliyeDosyaNo" TEXT,
    "adliyeSonucTarihi" TIMESTAMP(3),
    "adliyeDurum" TEXT,
    "noterVarMi" BOOLEAN NOT NULL DEFAULT false,
    "noterVekaletDuzenlendiMi" BOOLEAN NOT NULL DEFAULT false,
    "noterTarih" TIMESTAMP(3),
    "noterBelgeDocumentId" TEXT,
    "vergiBeyanTarihi" TIMESTAMP(3),
    "vergiBeyanYili" INTEGER,
    "vergiMatrah" DECIMAL(14,2),
    "vergiTahakkuk" DECIMAL(14,2),
    "vergiTaksitSayisi" INTEGER,
    "vergiOdemeDurumu" TEXT,
    "belediyeBeyanTarihi" TIMESTAMP(3),
    "belediyeYeniMalikBildirimi" TEXT,
    "belediyeHarc" DECIMAL(14,2),
    "tapuBasvuruTarihi" TIMESTAMP(3),
    "tapuRandevuTarihi" TIMESTAMP(3),
    "tapuTamamlanmaTarihi" TIMESTAMP(3),
    "tapuYeniMalikKaydi" TEXT,
    "malikGuncellendiAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Inheritance_pkey" PRIMARY KEY ("id")
);

-- CreateTable InheritanceHeir
CREATE TABLE IF NOT EXISTS "InheritanceHeir" (
    "id" TEXT NOT NULL,
    "inheritanceId" TEXT NOT NULL,
    "cashCariId" TEXT NOT NULL,
    "mirasPayi" DECIMAL(5,2) NOT NULL,
    "tckn" TEXT,
    "yakinlikDerecesi" TEXT,
    "vekilCariId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InheritanceHeir_pkey" PRIMARY KEY ("id")
);

-- CreateTable InheritanceDocument
CREATE TABLE IF NOT EXISTS "InheritanceDocument" (
    "id" TEXT NOT NULL,
    "inheritanceId" TEXT NOT NULL,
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

    CONSTRAINT "InheritanceDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable InheritanceTaxInstallment
CREATE TABLE IF NOT EXISTS "InheritanceTaxInstallment" (
    "id" TEXT NOT NULL,
    "inheritanceId" TEXT NOT NULL,
    "installmentNo" INTEGER NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "linkedTransactionId" TEXT,
    "paidAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InheritanceTaxInstallment_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey Inheritance -> Property
ALTER TABLE "Inheritance" ADD CONSTRAINT "Inheritance_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey Inheritance -> CashCari (deceased)
ALTER TABLE "Inheritance" ADD CONSTRAINT "Inheritance_deceasedCariId_fkey" FOREIGN KEY ("deceasedCariId") REFERENCES "CashCari"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey Inheritance -> User
ALTER TABLE "Inheritance" ADD CONSTRAINT "Inheritance_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey InheritanceHeir -> Inheritance
ALTER TABLE "InheritanceHeir" ADD CONSTRAINT "InheritanceHeir_inheritanceId_fkey" FOREIGN KEY ("inheritanceId") REFERENCES "Inheritance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey InheritanceHeir -> CashCari (heir)
ALTER TABLE "InheritanceHeir" ADD CONSTRAINT "InheritanceHeir_cashCariId_fkey" FOREIGN KEY ("cashCariId") REFERENCES "CashCari"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey InheritanceHeir -> CashCari (vekil)
ALTER TABLE "InheritanceHeir" ADD CONSTRAINT "InheritanceHeir_vekilCariId_fkey" FOREIGN KEY ("vekilCariId") REFERENCES "CashCari"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey InheritanceDocument -> Inheritance
ALTER TABLE "InheritanceDocument" ADD CONSTRAINT "InheritanceDocument_inheritanceId_fkey" FOREIGN KEY ("inheritanceId") REFERENCES "Inheritance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey InheritanceTaxInstallment -> Inheritance
ALTER TABLE "InheritanceTaxInstallment" ADD CONSTRAINT "InheritanceTaxInstallment_inheritanceId_fkey" FOREIGN KEY ("inheritanceId") REFERENCES "Inheritance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Indexes
CREATE INDEX IF NOT EXISTS "Inheritance_propertyId_idx" ON "Inheritance"("propertyId");
CREATE INDEX IF NOT EXISTS "Inheritance_deceasedCariId_idx" ON "Inheritance"("deceasedCariId");
CREATE INDEX IF NOT EXISTS "Inheritance_status_idx" ON "Inheritance"("status");
CREATE INDEX IF NOT EXISTS "Inheritance_assignedUserId_idx" ON "Inheritance"("assignedUserId");
CREATE INDEX IF NOT EXISTS "Inheritance_deathDate_idx" ON "Inheritance"("deathDate");
CREATE INDEX IF NOT EXISTS "InheritanceHeir_inheritanceId_idx" ON "InheritanceHeir"("inheritanceId");
CREATE INDEX IF NOT EXISTS "InheritanceHeir_cashCariId_idx" ON "InheritanceHeir"("cashCariId");
CREATE INDEX IF NOT EXISTS "InheritanceDocument_inheritanceId_idx" ON "InheritanceDocument"("inheritanceId");
CREATE INDEX IF NOT EXISTS "InheritanceTaxInstallment_inheritanceId_idx" ON "InheritanceTaxInstallment"("inheritanceId");
