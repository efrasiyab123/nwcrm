-- AlterTable
ALTER TABLE "User" ADD COLUMN     "officeId" TEXT;

-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "officeId" TEXT;

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "officeId" TEXT;

-- CreateTable
CREATE TABLE "Office" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT '',
    "isHeadquarters" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Office_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerOfficeShare" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "officeId" TEXT NOT NULL,
    "talepId" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "requestedById" TEXT NOT NULL,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerOfficeShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Office_name_key" ON "Office"("name");

-- CreateIndex
CREATE INDEX "CustomerOfficeShare_officeId_status_idx" ON "CustomerOfficeShare"("officeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerOfficeShare_customerId_officeId_key" ON "CustomerOfficeShare"("customerId", "officeId");

-- CreateIndex
CREATE INDEX "Property_officeId_idx" ON "Property"("officeId");

-- CreateIndex
CREATE INDEX "Customer_officeId_idx" ON "Customer"("officeId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "Office"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "Office"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "Office"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerOfficeShare" ADD CONSTRAINT "CustomerOfficeShare_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerOfficeShare" ADD CONSTRAINT "CustomerOfficeShare_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "Office"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerOfficeShare" ADD CONSTRAINT "CustomerOfficeShare_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerOfficeShare" ADD CONSTRAINT "CustomerOfficeShare_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Existing data belongs to the headquarters office, so nothing changes for current users.
INSERT INTO "Office" ("id", "name", "city", "isHeadquarters", "isActive", "createdAt", "updatedAt")
VALUES ('office-hq', 'Konya Merkez', 'Konya', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
UPDATE "User" SET "officeId" = 'office-hq' WHERE "officeId" IS NULL;
UPDATE "Customer" SET "officeId" = 'office-hq' WHERE "officeId" IS NULL;
UPDATE "Property" SET "officeId" = 'office-hq' WHERE "officeId" IS NULL;
