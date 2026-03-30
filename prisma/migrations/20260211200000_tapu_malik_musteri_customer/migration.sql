-- Tapu: Malik/Müşteri için Customer ilişkisi (malik/müşteri listesi DB'den - Customer tablosu)

ALTER TABLE "TapuTransaction" ALTER COLUMN "malikCariId" DROP NOT NULL;
ALTER TABLE "TapuTransaction" ALTER COLUMN "musteriCariId" DROP NOT NULL;

ALTER TABLE "TapuTransaction" ADD COLUMN IF NOT EXISTS "malikCustomerId" TEXT;
ALTER TABLE "TapuTransaction" ADD COLUMN IF NOT EXISTS "musteriCustomerId" TEXT;

ALTER TABLE "TapuTransaction" DROP CONSTRAINT IF EXISTS "TapuTransaction_malikCariId_fkey";
ALTER TABLE "TapuTransaction" ADD CONSTRAINT "TapuTransaction_malikCariId_fkey"
  FOREIGN KEY ("malikCariId") REFERENCES "CashCari"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TapuTransaction" DROP CONSTRAINT IF EXISTS "TapuTransaction_musteriCariId_fkey";
ALTER TABLE "TapuTransaction" ADD CONSTRAINT "TapuTransaction_musteriCariId_fkey"
  FOREIGN KEY ("musteriCariId") REFERENCES "CashCari"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TapuTransaction_malikCustomerId_fkey') THEN
    ALTER TABLE "TapuTransaction" ADD CONSTRAINT "TapuTransaction_malikCustomerId_fkey"
      FOREIGN KEY ("malikCustomerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TapuTransaction_musteriCustomerId_fkey') THEN
    ALTER TABLE "TapuTransaction" ADD CONSTRAINT "TapuTransaction_musteriCustomerId_fkey"
      FOREIGN KEY ("musteriCustomerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "TapuTransaction_malikCustomerId_idx" ON "TapuTransaction"("malikCustomerId");
CREATE INDEX IF NOT EXISTS "TapuTransaction_musteriCustomerId_idx" ON "TapuTransaction"("musteriCustomerId");
