ALTER TABLE "Customer" ADD COLUMN "advisorId" TEXT;
CREATE INDEX "Customer_advisorId_idx" ON "Customer"("advisorId");
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_advisorId_fkey" FOREIGN KEY ("advisorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CrmMeeting" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "CrmMeeting" SET "updatedAt" = "createdAt";
