-- CreateEnum (PostgreSQL: use custom type if not exists)
DO $$ BEGIN
  CREATE TYPE "FieldInspectionStatus" AS ENUM (
    'NOT_REQUESTED', 'REQUESTED', 'ASSIGNED', 'IN_PROGRESS',
    'NEEDS_INFO', 'COMPLETED', 'APPROVED', 'REJECTED'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "InspectionItemStatus" AS ENUM ('OK', 'MINOR', 'MAJOR', 'NOT_CHECKED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "InspectionMediaType" AS ENUM ('photo', 'pdf', 'video');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "InspectionAlertType" AS ENUM ('DEBT', 'LIEN', 'LEGAL', 'MAJOR_DAMAGE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "InspectionSeverity" AS ENUM ('LOW', 'MED', 'HIGH');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "FieldInspection" (
  "id" TEXT NOT NULL,
  "propertyId" TEXT NOT NULL,
  "status" "FieldInspectionStatus" NOT NULL DEFAULT 'REQUESTED',
  "assignedTo" TEXT,
  "requestedBy" TEXT,
  "approvedBy" TEXT,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "approvedAt" TIMESTAMP(3),
  "locationLat" DOUBLE PRECISION,
  "locationLng" DOUBLE PRECISION,
  "addressVerified" BOOLEAN,
  "identityData" JSONB,
  "legalData" JSONB,
  "buildingData" JSONB,
  "systemsData" JSONB,
  "extrasData" JSONB,
  "resultData" JSONB,
  "totalIssuesCount" INTEGER NOT NULL DEFAULT 0,
  "riskScore" INTEGER NOT NULL DEFAULT 0,
  "riskLevel" TEXT NOT NULL DEFAULT 'LOW',
  "debtFlag" BOOLEAN NOT NULL DEFAULT false,
  "lienFlag" BOOLEAN NOT NULL DEFAULT false,
  "legalFlag" BOOLEAN NOT NULL DEFAULT false,
  "publishReady" BOOLEAN NOT NULL DEFAULT false,
  "requiresExtraApproval" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "FieldInspection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "InspectionRoom" (
  "id" TEXT NOT NULL,
  "inspectionId" TEXT NOT NULL,
  "roomType" TEXT NOT NULL,
  "roomName" TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "InspectionRoom_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "InspectionCheckItem" (
  "id" TEXT NOT NULL,
  "inspectionId" TEXT NOT NULL,
  "roomId" TEXT,
  "category" TEXT NOT NULL,
  "itemKey" TEXT NOT NULL,
  "itemLabel" TEXT NOT NULL,
  "status" "InspectionItemStatus" NOT NULL DEFAULT 'NOT_CHECKED',
  "hasIssue" BOOLEAN NOT NULL DEFAULT false,
  "requiresPhoto" BOOLEAN NOT NULL DEFAULT false,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "InspectionCheckItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "InspectionMedia" (
  "id" TEXT NOT NULL,
  "inspectionId" TEXT NOT NULL,
  "checkItemId" TEXT,
  "roomId" TEXT,
  "mediaType" "InspectionMediaType" NOT NULL,
  "path" TEXT NOT NULL,
  "caption" TEXT,
  "itemKey" TEXT,
  "category" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "InspectionMedia_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "InspectionAlert" (
  "id" TEXT NOT NULL,
  "inspectionId" TEXT NOT NULL,
  "type" "InspectionAlertType" NOT NULL,
  "severity" "InspectionSeverity" NOT NULL,
  "message" TEXT NOT NULL,
  "isResolved" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "InspectionAlert_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "InspectionPublicReport" (
  "id" TEXT NOT NULL,
  "inspectionId" TEXT NOT NULL,
  "publicSlug" TEXT NOT NULL,
  "jsonPayload" JSONB NOT NULL,
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "visibilityRules" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "InspectionPublicReport_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE INDEX IF NOT EXISTS "FieldInspection_propertyId_status_idx" ON "FieldInspection"("propertyId", "status");
CREATE INDEX IF NOT EXISTS "FieldInspection_assignedTo_idx" ON "FieldInspection"("assignedTo");
CREATE INDEX IF NOT EXISTS "InspectionRoom_inspectionId_order_idx" ON "InspectionRoom"("inspectionId", "order");
CREATE UNIQUE INDEX IF NOT EXISTS "InspectionCheckItem_inspectionId_roomId_itemKey_key" ON "InspectionCheckItem"("inspectionId", "roomId", "itemKey");
CREATE INDEX IF NOT EXISTS "InspectionCheckItem_inspectionId_status_idx" ON "InspectionCheckItem"("inspectionId", "status");
CREATE INDEX IF NOT EXISTS "InspectionMedia_inspectionId_checkItemId_idx" ON "InspectionMedia"("inspectionId", "checkItemId");
CREATE INDEX IF NOT EXISTS "InspectionMedia_inspectionId_roomId_idx" ON "InspectionMedia"("inspectionId", "roomId");
CREATE INDEX IF NOT EXISTS "InspectionAlert_inspectionId_severity_idx" ON "InspectionAlert"("inspectionId", "severity");
CREATE UNIQUE INDEX IF NOT EXISTS "InspectionPublicReport_inspectionId_key" ON "InspectionPublicReport"("inspectionId");
CREATE UNIQUE INDEX IF NOT EXISTS "InspectionPublicReport_publicSlug_key" ON "InspectionPublicReport"("publicSlug");

-- ForeignKeys (FieldInspection_propertyId only if Property exists - shadow DB may not have it)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Property')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FieldInspection_propertyId_fkey') THEN
    ALTER TABLE "FieldInspection"
    ADD CONSTRAINT "FieldInspection_propertyId_fkey"
    FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InspectionRoom_inspectionId_fkey') THEN
    ALTER TABLE "InspectionRoom"
    ADD CONSTRAINT "InspectionRoom_inspectionId_fkey"
    FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InspectionCheckItem_inspectionId_fkey') THEN
    ALTER TABLE "InspectionCheckItem"
    ADD CONSTRAINT "InspectionCheckItem_inspectionId_fkey"
    FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InspectionCheckItem_roomId_fkey') THEN
    ALTER TABLE "InspectionCheckItem"
    ADD CONSTRAINT "InspectionCheckItem_roomId_fkey"
    FOREIGN KEY ("roomId") REFERENCES "InspectionRoom"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InspectionMedia_inspectionId_fkey') THEN
    ALTER TABLE "InspectionMedia"
    ADD CONSTRAINT "InspectionMedia_inspectionId_fkey"
    FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InspectionMedia_checkItemId_fkey') THEN
    ALTER TABLE "InspectionMedia"
    ADD CONSTRAINT "InspectionMedia_checkItemId_fkey"
    FOREIGN KEY ("checkItemId") REFERENCES "InspectionCheckItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InspectionMedia_roomId_fkey') THEN
    ALTER TABLE "InspectionMedia"
    ADD CONSTRAINT "InspectionMedia_roomId_fkey"
    FOREIGN KEY ("roomId") REFERENCES "InspectionRoom"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InspectionAlert_inspectionId_fkey') THEN
    ALTER TABLE "InspectionAlert"
    ADD CONSTRAINT "InspectionAlert_inspectionId_fkey"
    FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InspectionPublicReport_inspectionId_fkey') THEN
    ALTER TABLE "InspectionPublicReport"
    ADD CONSTRAINT "InspectionPublicReport_inspectionId_fkey"
    FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
