-- CreateTable
CREATE TABLE "CustomerPortalPackage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "featureMatrix" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerPortalPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerPortalMembership" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "panelEnabled" BOOLEAN NOT NULL DEFAULT false,
    "packageFeatureSnapshot" JSONB,
    "approvedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerPortalMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerPropertyAccess" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "visibilityFlags" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerPropertyAccess_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerPortalInvite" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "membershipId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerPortalInvite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerPortalAuditLog" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actor" TEXT,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerPortalAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CustomerPortalPackage_code_key" ON "CustomerPortalPackage"("code");

-- CreateIndex
CREATE INDEX "CustomerPortalMembership_customerId_idx" ON "CustomerPortalMembership"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerPortalMembership_customerId_key" ON "CustomerPortalMembership"("customerId");

-- CreateIndex
CREATE INDEX "CustomerPortalMembership_packageId_idx" ON "CustomerPortalMembership"("packageId");

-- CreateIndex
CREATE INDEX "CustomerPortalMembership_status_idx" ON "CustomerPortalMembership"("status");

-- CreateIndex
CREATE INDEX "CustomerPortalMembership_panelEnabled_idx" ON "CustomerPortalMembership"("panelEnabled");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerPropertyAccess_customerId_propertyId_key" ON "CustomerPropertyAccess"("customerId", "propertyId");

-- CreateIndex
CREATE INDEX "CustomerPropertyAccess_customerId_idx" ON "CustomerPropertyAccess"("customerId");

-- CreateIndex
CREATE INDEX "CustomerPropertyAccess_propertyId_idx" ON "CustomerPropertyAccess"("propertyId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerPortalInvite_token_key" ON "CustomerPortalInvite"("token");

-- CreateIndex
CREATE INDEX "CustomerPortalInvite_customerId_idx" ON "CustomerPortalInvite"("customerId");

-- CreateIndex
CREATE INDEX "CustomerPortalInvite_membershipId_idx" ON "CustomerPortalInvite"("membershipId");

-- CreateIndex
CREATE INDEX "CustomerPortalInvite_expiresAt_idx" ON "CustomerPortalInvite"("expiresAt");

-- CreateIndex
CREATE INDEX "CustomerPortalAuditLog_customerId_createdAt_idx" ON "CustomerPortalAuditLog"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "CustomerPortalAuditLog_action_idx" ON "CustomerPortalAuditLog"("action");

-- AddForeignKey
ALTER TABLE "CustomerPortalMembership" ADD CONSTRAINT "CustomerPortalMembership_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPortalMembership" ADD CONSTRAINT "CustomerPortalMembership_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "CustomerPortalPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPropertyAccess" ADD CONSTRAINT "CustomerPropertyAccess_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPropertyAccess" ADD CONSTRAINT "CustomerPropertyAccess_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPortalInvite" ADD CONSTRAINT "CustomerPortalInvite_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPortalInvite" ADD CONSTRAINT "CustomerPortalInvite_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "CustomerPortalMembership"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPortalAuditLog" ADD CONSTRAINT "CustomerPortalAuditLog_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
