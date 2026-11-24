-- AlterTable
ALTER TABLE "BuildingProject" ADD COLUMN "notRequiredDocs" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "BuildingProjectDocument" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "originalFileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "fileData" BYTEA NOT NULL,
    "uploadedById" TEXT,
    "uploadedByName" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuildingProjectDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuildingProjectEvent" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "note" TEXT,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "actorId" TEXT,
    "actorName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuildingProjectEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BuildingProjectDocument_projectId_docType_idx" ON "BuildingProjectDocument"("projectId", "docType");

-- CreateIndex
CREATE INDEX "BuildingProjectEvent_projectId_createdAt_idx" ON "BuildingProjectEvent"("projectId", "createdAt");

-- AddForeignKey
ALTER TABLE "BuildingProjectDocument" ADD CONSTRAINT "BuildingProjectDocument_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "BuildingProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuildingProjectEvent" ADD CONSTRAINT "BuildingProjectEvent_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "BuildingProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
