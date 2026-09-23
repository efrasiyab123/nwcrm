CREATE TABLE "CrmPushSubscription" (
 "id" TEXT NOT NULL PRIMARY KEY, "userId" TEXT NOT NULL, "endpoint" TEXT NOT NULL, "p256dh" TEXT NOT NULL, "auth" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "CrmPushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CrmPushSubscription_endpoint_key" ON "CrmPushSubscription"("endpoint");
CREATE INDEX "CrmPushSubscription_userId_idx" ON "CrmPushSubscription"("userId");
CREATE TABLE "CrmReminderPreference" (
 "userId" TEXT NOT NULL PRIMARY KEY, "minutes" INTEGER NOT NULL DEFAULT 15,
 CONSTRAINT "CrmReminderPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "CrmReminderDelivery" (
 "id" TEXT NOT NULL PRIMARY KEY, "subscriptionId" TEXT NOT NULL, "reminderKey" TEXT NOT NULL, "attempts" INTEGER NOT NULL DEFAULT 0,
 "lockedUntil" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "deliveredAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "CrmReminderDelivery_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "CrmPushSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CrmReminderDelivery_subscriptionId_reminderKey_key" ON "CrmReminderDelivery"("subscriptionId", "reminderKey");
CREATE INDEX "CrmReminderDelivery_createdAt_idx" ON "CrmReminderDelivery"("createdAt");
CREATE TABLE "CrmReminderWorker" ("id" TEXT NOT NULL PRIMARY KEY, "lastRunAt" TIMESTAMP(3) NOT NULL);
