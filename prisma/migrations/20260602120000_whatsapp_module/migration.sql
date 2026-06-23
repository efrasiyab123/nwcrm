-- CreateTable
CREATE TABLE "WhatsappSetting" (
    "id" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL DEFAULT '',
    "phoneNumberId" TEXT NOT NULL DEFAULT '',
    "businessAccountId" TEXT,
    "apiVersion" TEXT NOT NULL DEFAULT 'v23.0',
    "defaultLanguage" TEXT NOT NULL DEFAULT 'tr',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsappSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsappCarousel" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "templateName" TEXT NOT NULL,
    "languageCode" TEXT NOT NULL DEFAULT 'tr',
    "bodyParams" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsappCarousel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsappCarouselCard" (
    "id" TEXT NOT NULL,
    "carouselId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "imageUrl" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "bodyParams" JSONB,
    "buttons" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsappCarouselCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsappMessageLog" (
    "id" TEXT NOT NULL,
    "carouselId" TEXT,
    "toPhone" TEXT NOT NULL,
    "templateName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "messageId" TEXT,
    "errorMessage" TEXT,
    "responseJson" JSONB,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsappMessageLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WhatsappCarousel_isActive_idx" ON "WhatsappCarousel"("isActive");

-- CreateIndex
CREATE INDEX "WhatsappCarousel_createdAt_idx" ON "WhatsappCarousel"("createdAt");

-- CreateIndex
CREATE INDEX "WhatsappCarouselCard_carouselId_sortOrder_idx" ON "WhatsappCarouselCard"("carouselId", "sortOrder");

-- CreateIndex
CREATE INDEX "WhatsappMessageLog_createdAt_idx" ON "WhatsappMessageLog"("createdAt");

-- CreateIndex
CREATE INDEX "WhatsappMessageLog_carouselId_createdAt_idx" ON "WhatsappMessageLog"("carouselId", "createdAt");

-- CreateIndex
CREATE INDEX "WhatsappMessageLog_status_idx" ON "WhatsappMessageLog"("status");

-- AddForeignKey
ALTER TABLE "WhatsappCarousel" ADD CONSTRAINT "WhatsappCarousel_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsappCarouselCard" ADD CONSTRAINT "WhatsappCarouselCard_carouselId_fkey" FOREIGN KEY ("carouselId") REFERENCES "WhatsappCarousel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsappMessageLog" ADD CONSTRAINT "WhatsappMessageLog_carouselId_fkey" FOREIGN KEY ("carouselId") REFERENCES "WhatsappCarousel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsappMessageLog" ADD CONSTRAINT "WhatsappMessageLog_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
