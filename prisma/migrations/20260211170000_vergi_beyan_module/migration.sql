-- CreateTable
CREATE TABLE "VergiBeyan" (
    "id" TEXT NOT NULL,
    "propertyId" TEXT,
    "customerId" TEXT,
    "binaNumarataj" TEXT,
    "ekbSinifi" TEXT,
    "ekbBelgeNo" TEXT,
    "ekbSonGecerlilik" TIMESTAMP(3),
    "ekbDosyaPath" TEXT,
    "beyanTuru" TEXT NOT NULL DEFAULT 'Satis',
    "durum" TEXT NOT NULL DEFAULT 'Yeni',
    "kayitStatusu" TEXT NOT NULL DEFAULT 'Aktif',
    "belediyeAdi" TEXT,
    "sicilNo" TEXT,
    "beyanBedeli" DECIMAL(14,2),
    "beyanTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gecerlilikTarihi" TIMESTAMP(3),
    "hatirlatmaTarihi" TIMESTAMP(3),
    "beyanBelgesiPath" TEXT,
    "bildirimGonderildi" BOOLEAN NOT NULL DEFAULT false,
    "muhatapAdi" TEXT,
    "muhatapRol" TEXT,
    "muhatapTelefon" TEXT,
    "muhatapEmail" TEXT,
    "yetkiAlindi" BOOLEAN NOT NULL DEFAULT false,
    "yetkiTarihi" TIMESTAMP(3),
    "yetkiBelgesiPath" TEXT,
    "iletisimLoglari" TEXT,
    "adminNotu" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VergiBeyan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VergiBeyanDebt" (
    "id" TEXT NOT NULL,
    "beyanId" TEXT NOT NULL,
    "tur" TEXT NOT NULL DEFAULT 'Emlak Vergisi',
    "tutar" DECIMAL(14,2) NOT NULL,
    "sonOdemeTarihi" TIMESTAMP(3),
    "odendi" BOOLEAN NOT NULL DEFAULT false,
    "makbuzPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VergiBeyanDebt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VergiBeyanKasa" (
    "id" TEXT NOT NULL,
    "beyanId" TEXT NOT NULL,
    "hareket" TEXT NOT NULL,
    "tutar" DECIMAL(14,2) NOT NULL,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aciklama" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VergiBeyanKasa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VergiBeyan_propertyId_idx" ON "VergiBeyan"("propertyId");
CREATE INDEX "VergiBeyan_customerId_idx" ON "VergiBeyan"("customerId");
CREATE INDEX "VergiBeyan_beyanTarihi_idx" ON "VergiBeyan"("beyanTarihi");
CREATE INDEX "VergiBeyan_hatirlatmaTarihi_idx" ON "VergiBeyan"("hatirlatmaTarihi");
CREATE INDEX "VergiBeyan_beyanTuru_idx" ON "VergiBeyan"("beyanTuru");
CREATE INDEX "VergiBeyan_durum_idx" ON "VergiBeyan"("durum");
CREATE INDEX "VergiBeyanDebt_beyanId_idx" ON "VergiBeyanDebt"("beyanId");
CREATE INDEX "VergiBeyanDebt_sonOdemeTarihi_idx" ON "VergiBeyanDebt"("sonOdemeTarihi");
CREATE INDEX "VergiBeyanKasa_beyanId_idx" ON "VergiBeyanKasa"("beyanId");

-- AddForeignKey
ALTER TABLE "VergiBeyan" ADD CONSTRAINT "VergiBeyan_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VergiBeyan" ADD CONSTRAINT "VergiBeyan_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VergiBeyanDebt" ADD CONSTRAINT "VergiBeyanDebt_beyanId_fkey" FOREIGN KEY ("beyanId") REFERENCES "VergiBeyan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VergiBeyanKasa" ADD CONSTRAINT "VergiBeyanKasa_beyanId_fkey" FOREIGN KEY ("beyanId") REFERENCES "VergiBeyan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
