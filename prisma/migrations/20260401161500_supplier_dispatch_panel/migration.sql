-- CreateTable
CREATE TABLE "SupplierDispatch" (
    "id" TEXT NOT NULL,
    "supplierCariId" TEXT NOT NULL,
    "propertyId" TEXT,
    "city" TEXT,
    "district" TEXT,
    "complaintTitle" TEXT NOT NULL,
    "complaintDetail" TEXT,
    "requestedAmount" DECIMAL(14,2),
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "sentAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "assignedByUserId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplierDispatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierDispatchMedia" (
    "id" TEXT NOT NULL,
    "dispatchId" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplierDispatchMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SupplierDispatch_supplierCariId_idx" ON "SupplierDispatch"("supplierCariId");

-- CreateIndex
CREATE INDEX "SupplierDispatch_propertyId_idx" ON "SupplierDispatch"("propertyId");

-- CreateIndex
CREATE INDEX "SupplierDispatch_status_idx" ON "SupplierDispatch"("status");

-- CreateIndex
CREATE INDEX "SupplierDispatch_city_district_idx" ON "SupplierDispatch"("city", "district");

-- CreateIndex
CREATE INDEX "SupplierDispatch_createdAt_idx" ON "SupplierDispatch"("createdAt");

-- CreateIndex
CREATE INDEX "SupplierDispatchMedia_dispatchId_idx" ON "SupplierDispatchMedia"("dispatchId");

-- AddForeignKey
ALTER TABLE "SupplierDispatch" ADD CONSTRAINT "SupplierDispatch_supplierCariId_fkey" FOREIGN KEY ("supplierCariId") REFERENCES "CashCari"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierDispatch" ADD CONSTRAINT "SupplierDispatch_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierDispatchMedia" ADD CONSTRAINT "SupplierDispatchMedia_dispatchId_fkey" FOREIGN KEY ("dispatchId") REFERENCES "SupplierDispatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
