-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "ownerCustomerId" TEXT,
ADD COLUMN     "portfolioAdvisorId" TEXT,
ADD COLUMN     "uploadedById" TEXT;

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "roles" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "CustomerPropertyOffer" ADD COLUMN     "convertedPropertyId" TEXT;

-- CreateTable
CREATE TABLE "CrmAccessPolicy" (
    "id" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmAccessPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmTask" (
    "id" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "customerId" TEXT,
    "propertyId" TEXT,
    "meetingId" TEXT,
    "automationKey" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmDeal" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "advisorId" TEXT NOT NULL,
    "stage" TEXT NOT NULL DEFAULT 'NEW',
    "nextAction" TEXT NOT NULL DEFAULT '',
    "nextActionAt" TIMESTAMP(3),
    "lostReason" TEXT NOT NULL DEFAULT '',
    "agreedPrice" DECIMAL(18,2),
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "commissionTotal" DECIMAL(18,2),
    "advisorShare" DECIMAL(18,2),
    "companyShare" DECIMAL(18,2),
    "paidToAdvisor" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmDeal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmNegotiation" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "validUntil" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmNegotiation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmDealEvent" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmDealEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmCommissionPayment" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "reference" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmCommissionPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmCustomerPreference" (
    "customerId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmCustomerPreference_pkey" PRIMARY KEY ("customerId")
);

-- CreateTable
CREATE TABLE "CrmSharedSelection" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "propertyIds" TEXT[],
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "responses" JSONB NOT NULL DEFAULT '{}',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmSharedSelection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CrmTask_automationKey_key" ON "CrmTask"("automationKey");

-- CreateIndex
CREATE INDEX "CrmTask_customerId_idx" ON "CrmTask"("customerId");

-- CreateIndex
CREATE INDEX "CrmTask_propertyId_idx" ON "CrmTask"("propertyId");

-- CreateIndex
CREATE INDEX "CrmDeal_advisorId_stage_idx" ON "CrmDeal"("advisorId", "stage");

-- CreateIndex
CREATE INDEX "CrmDeal_propertyId_stage_idx" ON "CrmDeal"("propertyId", "stage");

-- CreateIndex
CREATE INDEX "CrmDealEvent_dealId_createdAt_idx" ON "CrmDealEvent"("dealId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CrmCommissionPayment_dealId_reference_key" ON "CrmCommissionPayment"("dealId", "reference");

-- CreateIndex
CREATE UNIQUE INDEX "CrmSharedSelection_tokenHash_key" ON "CrmSharedSelection"("tokenHash");

-- CreateIndex
CREATE INDEX "Property_portfolioAdvisorId_idx" ON "Property"("portfolioAdvisorId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerPropertyOffer_convertedPropertyId_key" ON "CustomerPropertyOffer"("convertedPropertyId");

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_portfolioAdvisorId_fkey" FOREIGN KEY ("portfolioAdvisorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmTask" ADD CONSTRAINT "CrmTask_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmTask" ADD CONSTRAINT "CrmTask_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmDeal" ADD CONSTRAINT "CrmDeal_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmDeal" ADD CONSTRAINT "CrmDeal_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmNegotiation" ADD CONSTRAINT "CrmNegotiation_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "CrmDeal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmDealEvent" ADD CONSTRAINT "CrmDealEvent_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "CrmDeal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmCommissionPayment" ADD CONSTRAINT "CrmCommissionPayment_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "CrmDeal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
