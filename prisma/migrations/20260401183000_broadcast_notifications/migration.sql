-- CreateTable
CREATE TABLE "BroadcastNotification" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'office',
    "targetType" TEXT NOT NULL DEFAULT 'ALL',
    "targetRoles" JSONB,
    "targetUserIds" JSONB,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BroadcastNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationReadReceipt" (
    "id" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationReadReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BroadcastNotification_createdAt_idx" ON "BroadcastNotification"("createdAt");

-- CreateIndex
CREATE INDEX "BroadcastNotification_createdByUserId_createdAt_idx" ON "BroadcastNotification"("createdByUserId", "createdAt");

-- CreateIndex
CREATE INDEX "BroadcastNotification_targetType_idx" ON "BroadcastNotification"("targetType");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationReadReceipt_notificationId_userId_key" ON "NotificationReadReceipt"("notificationId", "userId");

-- CreateIndex
CREATE INDEX "NotificationReadReceipt_userId_readAt_idx" ON "NotificationReadReceipt"("userId", "readAt");

-- AddForeignKey
ALTER TABLE "BroadcastNotification" ADD CONSTRAINT "BroadcastNotification_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationReadReceipt" ADD CONSTRAINT "NotificationReadReceipt_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "BroadcastNotification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationReadReceipt" ADD CONSTRAINT "NotificationReadReceipt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
