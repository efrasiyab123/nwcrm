CREATE TABLE "CrmMeeting" (
 "id" TEXT NOT NULL PRIMARY KEY, "customerId" TEXT NOT NULL, "actorId" TEXT NOT NULL,
 "kind" TEXT NOT NULL DEFAULT 'MEETING', "occurredAt" TIMESTAMP(3) NOT NULL,
 "notes" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "CrmMeeting_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "CrmMeeting_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "CrmMeetingProperty" (
 "id" TEXT NOT NULL PRIMARY KEY, "meetingId" TEXT NOT NULL, "propertyId" TEXT NOT NULL,
 "outcome" TEXT NOT NULL DEFAULT 'UNDECIDED', "notes" TEXT NOT NULL DEFAULT '',
 CONSTRAINT "CrmMeetingProperty_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "CrmMeeting"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "CrmMeetingProperty_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "CrmMeeting_customerId_occurredAt_idx" ON "CrmMeeting"("customerId", "occurredAt");
CREATE UNIQUE INDEX "CrmMeetingProperty_meetingId_propertyId_key" ON "CrmMeetingProperty"("meetingId", "propertyId");
CREATE INDEX "CrmMeetingProperty_propertyId_idx" ON "CrmMeetingProperty"("propertyId");
