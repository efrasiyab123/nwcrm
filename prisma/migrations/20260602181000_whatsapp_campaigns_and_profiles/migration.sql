-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "whatsappOptOut" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "WhatsappMessageLog"
ADD COLUMN "campaignId" TEXT,
ADD COLUMN "customerId" TEXT,
ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'single',
ADD COLUMN "webhookPayload" JSONB;

-- AlterTable
ALTER TABLE "WhatsappSetting"
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "profileName" TEXT NOT NULL DEFAULT 'test';

-- CreateTable
CREATE TABLE "WhatsappCampaign" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scenario" TEXT,
    "templateName" TEXT NOT NULL,
    "languageCode" TEXT NOT NULL DEFAULT 'tr',
    "bodyParams" JSONB,
    "carouselId" TEXT,
    "recipientMode" TEXT NOT NULL DEFAULT 'single',
    "recipientFilter" JSONB,
    "selectedCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WhatsappCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsappAudienceSnapshot" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT,
    "customerId" TEXT,
    "toPhone" TEXT NOT NULL,
    "payloadJson" JSONB,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WhatsappAudienceSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WhatsappMessageLog_customerId_createdAt_idx" ON "WhatsappMessageLog"("customerId", "createdAt");
CREATE INDEX "WhatsappMessageLog_campaignId_createdAt_idx" ON "WhatsappMessageLog"("campaignId", "createdAt");
CREATE INDEX "WhatsappMessageLog_messageId_idx" ON "WhatsappMessageLog"("messageId");
CREATE INDEX "WhatsappSetting_isActive_idx" ON "WhatsappSetting"("isActive");
CREATE INDEX "WhatsappSetting_profileName_idx" ON "WhatsappSetting"("profileName");
CREATE INDEX "WhatsappCampaign_status_createdAt_idx" ON "WhatsappCampaign"("status", "createdAt");
CREATE INDEX "WhatsappAudienceSnapshot_campaignId_createdAt_idx" ON "WhatsappAudienceSnapshot"("campaignId", "createdAt");
CREATE INDEX "WhatsappAudienceSnapshot_customerId_createdAt_idx" ON "WhatsappAudienceSnapshot"("customerId", "createdAt");

-- AddForeignKey
ALTER TABLE "WhatsappMessageLog" ADD CONSTRAINT "WhatsappMessageLog_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WhatsappMessageLog" ADD CONSTRAINT "WhatsappMessageLog_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "WhatsappCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WhatsappCampaign" ADD CONSTRAINT "WhatsappCampaign_carouselId_fkey" FOREIGN KEY ("carouselId") REFERENCES "WhatsappCarousel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WhatsappCampaign" ADD CONSTRAINT "WhatsappCampaign_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WhatsappAudienceSnapshot" ADD CONSTRAINT "WhatsappAudienceSnapshot_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "WhatsappCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WhatsappAudienceSnapshot" ADD CONSTRAINT "WhatsappAudienceSnapshot_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
