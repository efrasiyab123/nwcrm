-- AlterTable
ALTER TABLE "WhatsappCarousel"
ADD COLUMN "messageStyle" TEXT,
ADD COLUMN "scenario" TEXT,
ADD COLUMN "templateKind" TEXT NOT NULL DEFAULT 'simple';

CREATE INDEX "WhatsappCarousel_messageStyle_scenario_idx" ON "WhatsappCarousel"("messageStyle", "scenario");
