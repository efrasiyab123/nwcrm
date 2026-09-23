CREATE TABLE "CustomerPropertyOffer" (
  "id" TEXT NOT NULL, "customerId" TEXT NOT NULL, "createdById" TEXT NOT NULL,
  "title" TEXT NOT NULL, "transactionType" TEXT NOT NULL DEFAULT 'SALE', "propertyType" TEXT NOT NULL,
  "city" TEXT NOT NULL, "district" TEXT NOT NULL DEFAULT '', "neighborhood" TEXT NOT NULL DEFAULT '', "address" TEXT NOT NULL DEFAULT '',
  "price" DECIMAL(18,2), "currency" TEXT NOT NULL DEFAULT 'TRY', "area" DOUBLE PRECISION,
  "rooms" TEXT NOT NULL DEFAULT '', "parcel" TEXT NOT NULL DEFAULT '', "description" TEXT NOT NULL DEFAULT '', "notes" TEXT NOT NULL DEFAULT '',
  "photos" TEXT[] DEFAULT ARRAY[]::TEXT[], "status" TEXT NOT NULL DEFAULT 'NEW',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomerPropertyOffer_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CustomerPropertyOffer_customerId_createdAt_idx" ON "CustomerPropertyOffer"("customerId", "createdAt");
CREATE INDEX "CustomerPropertyOffer_status_createdAt_idx" ON "CustomerPropertyOffer"("status", "createdAt");
ALTER TABLE "CustomerPropertyOffer" ADD CONSTRAINT "CustomerPropertyOffer_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CustomerPropertyOffer" ADD CONSTRAINT "CustomerPropertyOffer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
