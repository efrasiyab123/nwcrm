-- AlterTable: PrivateValuationRequest - Talep eden: Cari / Müşteri / Malik
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "requestedByType" TEXT NOT NULL DEFAULT 'CARI';
ALTER TABLE "PrivateValuationRequest" ALTER COLUMN "cashCariId" DROP NOT NULL;
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "customerId" TEXT;
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "malikAdi" TEXT;

-- FK customer
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'PrivateValuationRequest_customerId_fkey'
  ) THEN
    ALTER TABLE "PrivateValuationRequest" ADD CONSTRAINT "PrivateValuationRequest_customerId_fkey"
      FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Index
CREATE INDEX IF NOT EXISTS "PrivateValuationRequest_customerId_idx" ON "PrivateValuationRequest"("customerId");
