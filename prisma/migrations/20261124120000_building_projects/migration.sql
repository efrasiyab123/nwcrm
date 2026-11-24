-- CreateTable
CREATE TABLE "BuildingProject" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT,
    "district" TEXT,
    "neighborhood" TEXT,
    "block" TEXT,
    "parcel" TEXT,
    "address" TEXT,
    "municipality" TEXT,
    "ownerName" TEXT,
    "contractorName" TEXT,
    "inspectionFirm" TEXT,
    "buildingClass" TEXT,
    "floorCount" INTEGER,
    "unitCount" INTEGER,
    "constructionArea" DECIMAL(12,2),
    "permitNo" TEXT,
    "applicationDate" TIMESTAMP(3),
    "permitDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'HAZIRLIK',
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BuildingProject_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BuildingProject_status_idx" ON "BuildingProject"("status");
CREATE INDEX "BuildingProject_city_district_idx" ON "BuildingProject"("city", "district");
CREATE INDEX "BuildingProject_permitDate_idx" ON "BuildingProject"("permitDate");
