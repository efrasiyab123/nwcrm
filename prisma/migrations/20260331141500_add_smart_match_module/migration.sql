CREATE TABLE "SmartMatch" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "propertyId" TEXT NOT NULL,
  "talepId" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "scoreBreakdown" JSONB,
  "status" TEXT NOT NULL DEFAULT 'SUGGESTED',
  "assignedBy" TEXT,
  "assignedAt" TIMESTAMP(3),
  "notifiedAt" TIMESTAMP(3),
  "reminderAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SmartMatch_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SmartMatchActionLog" (
  "id" TEXT NOT NULL,
  "smartMatchId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "actorUserId" TEXT,
  "note" TEXT,
  "payload" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SmartMatchActionLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SmartMatch_customerId_propertyId_talepId_key" ON "SmartMatch"("customerId", "propertyId", "talepId");
CREATE INDEX "SmartMatch_status_score_idx" ON "SmartMatch"("status", "score");
CREATE INDEX "SmartMatch_customerId_idx" ON "SmartMatch"("customerId");
CREATE INDEX "SmartMatch_propertyId_idx" ON "SmartMatch"("propertyId");
CREATE INDEX "SmartMatchActionLog_smartMatchId_createdAt_idx" ON "SmartMatchActionLog"("smartMatchId", "createdAt");

ALTER TABLE "SmartMatch" ADD CONSTRAINT "SmartMatch_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SmartMatch" ADD CONSTRAINT "SmartMatch_propertyId_fkey"
  FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SmartMatchActionLog" ADD CONSTRAINT "SmartMatchActionLog_smartMatchId_fkey"
  FOREIGN KEY ("smartMatchId") REFERENCES "SmartMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
