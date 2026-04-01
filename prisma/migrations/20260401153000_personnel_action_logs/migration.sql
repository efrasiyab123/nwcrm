-- CreateTable
CREATE TABLE "PersonnelActionLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "userEmail" TEXT,
    "userName" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "entityLabel" TEXT,
    "payload" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PersonnelActionLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PersonnelActionLog_createdAt_idx" ON "PersonnelActionLog"("createdAt");

-- CreateIndex
CREATE INDEX "PersonnelActionLog_userId_createdAt_idx" ON "PersonnelActionLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PersonnelActionLog_entityType_createdAt_idx" ON "PersonnelActionLog"("entityType", "createdAt");

-- CreateIndex
CREATE INDEX "PersonnelActionLog_action_idx" ON "PersonnelActionLog"("action");

-- AddForeignKey
ALTER TABLE "PersonnelActionLog" ADD CONSTRAINT "PersonnelActionLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
