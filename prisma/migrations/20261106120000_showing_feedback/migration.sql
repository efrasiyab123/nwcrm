-- CreateTable
CREATE TABLE IF NOT EXISTS "ShowingFeedback" (
    "id" TEXT NOT NULL,
    "officeId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "createdById" TEXT,
    "showingDate" TIMESTAMP(3) NOT NULL,
    "visitorName" TEXT NOT NULL DEFAULT '',
    "visitorPhone" TEXT NOT NULL DEFAULT '',
    "comments" TEXT NOT NULL DEFAULT '',
    "weaknesses" TEXT NOT NULL DEFAULT '',
    "offerPrice" DECIMAL(18,2),
    "offerCurrency" TEXT NOT NULL DEFAULT 'TRY',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShowingFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ShowingFeedback_propertyId_showingDate_idx" ON "ShowingFeedback"("propertyId", "showingDate");
CREATE INDEX IF NOT EXISTS "ShowingFeedback_officeId_showingDate_idx" ON "ShowingFeedback"("officeId", "showingDate");

-- AddForeignKey
ALTER TABLE "ShowingFeedback" ADD CONSTRAINT "ShowingFeedback_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShowingFeedback" ADD CONSTRAINT "ShowingFeedback_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
