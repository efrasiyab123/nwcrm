-- Aşamalı inşaat takibi
ALTER TABLE "BuildingProject" ADD COLUMN "stage" TEXT NOT NULL DEFAULT 'RUHSAT',
ADD COLUMN "stageStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "progress" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "constructionStartDate" TIMESTAMP(3),
ADD COLUMN "constructionEndDate" TIMESTAMP(3),
ADD COLUMN "easementDate" TIMESTAMP(3),
ADD COLUMN "occupancyPermitNo" TEXT,
ADD COLUMN "occupancyPermitDate" TIMESTAMP(3),
ADD COLUMN "condominiumDate" TIMESTAMP(3);

-- Eski tek-listeli durumları aşamalara taşı
UPDATE "BuildingProject" SET "stage" = 'KAT_IRTIFAKI', "status" = 'HAZIRLIK' WHERE "status" = 'ONAYLANDI';
UPDATE "BuildingProject" SET "stage" = 'INSAAT', "status" = 'DEVAM' WHERE "status" = 'INSAATTA';
UPDATE "BuildingProject" SET "stage" = 'ISKAN', "status" = 'HAZIRLIK' WHERE "status" = 'ISKAN';
UPDATE "BuildingProject" SET "stage" = 'TAMAMLANDI', "status" = 'HAZIRLIK' WHERE "status" = 'TAMAMLANDI';

-- CreateIndex
CREATE INDEX "BuildingProject_stage_status_idx" ON "BuildingProject"("stage", "status");
