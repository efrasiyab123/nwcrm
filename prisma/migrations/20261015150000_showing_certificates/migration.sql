-- CreateTable
CREATE TABLE "ShowingCertificate" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "officeId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "meetingId" TEXT,
    "showingAt" TIMESTAMP(3) NOT NULL,
    "propertyIds" TEXT[],
    "properties" JSONB NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerTc" TEXT NOT NULL DEFAULT '',
    "customerPhone" TEXT NOT NULL DEFAULT '',
    "serviceFee" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "customerSignature" BYTEA NOT NULL,
    "advisorSignature" BYTEA,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShowingCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShowingCertificate_number_key" ON "ShowingCertificate"("number");

-- CreateIndex
CREATE INDEX "ShowingCertificate_customerId_idx" ON "ShowingCertificate"("customerId");

-- CreateIndex
CREATE INDEX "ShowingCertificate_officeId_showingAt_idx" ON "ShowingCertificate"("officeId", "showingAt");

-- AddForeignKey
ALTER TABLE "ShowingCertificate" ADD CONSTRAINT "ShowingCertificate_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShowingCertificate" ADD CONSTRAINT "ShowingCertificate_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

