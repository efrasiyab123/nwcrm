CREATE TABLE "SaleAgreement" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "data" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SaleAgreement_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SaleAgreement_ownerId_updatedAt_idx" ON "SaleAgreement"("ownerId", "updatedAt");
