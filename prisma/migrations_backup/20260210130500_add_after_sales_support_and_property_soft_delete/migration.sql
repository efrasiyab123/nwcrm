-- AlterTable (Property may not exist in shadow DB if migrations were applied in partial order)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Property') THEN
    ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
  END IF;
END $$;

-- CreateTable AfterSalesSupport only if Customer exists (shadow DB may not have it)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Customer') THEN
    CREATE TABLE IF NOT EXISTS "AfterSalesSupport" (
        "id" TEXT NOT NULL,
        "customerId" TEXT NOT NULL,
        "ownerId" TEXT,
        "propertyId" TEXT,
        "complaintTitle" TEXT NOT NULL,
        "complaintText" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'Açık',
        "soldAt" TIMESTAMP(3),
        "internalNote" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,
        CONSTRAINT "AfterSalesSupport_pkey" PRIMARY KEY ("id")
    );
    CREATE INDEX IF NOT EXISTS "AfterSalesSupport_customerId_idx" ON "AfterSalesSupport"("customerId");
    CREATE INDEX IF NOT EXISTS "AfterSalesSupport_ownerId_idx" ON "AfterSalesSupport"("ownerId");
    CREATE INDEX IF NOT EXISTS "AfterSalesSupport_propertyId_idx" ON "AfterSalesSupport"("propertyId");
    CREATE INDEX IF NOT EXISTS "AfterSalesSupport_status_idx" ON "AfterSalesSupport"("status");
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AfterSalesSupport_customerId_fkey') THEN
      ALTER TABLE "AfterSalesSupport" ADD CONSTRAINT "AfterSalesSupport_customerId_fkey"
        FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AfterSalesSupport_ownerId_fkey') THEN
      ALTER TABLE "AfterSalesSupport" ADD CONSTRAINT "AfterSalesSupport_ownerId_fkey"
        FOREIGN KEY ("ownerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Property')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AfterSalesSupport_propertyId_fkey') THEN
      ALTER TABLE "AfterSalesSupport" ADD CONSTRAINT "AfterSalesSupport_propertyId_fkey"
        FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
  END IF;
END $$;

