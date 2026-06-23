-- SPK özel değerleme raporu genişletmesi
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "parentRequestId" TEXT;
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "reportNo" TEXT;
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "reportDate" TIMESTAMP(3);
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "propertyNature" TEXT DEFAULT 'ARSA';
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "unitLabel" TEXT;
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "scheduledDate" TIMESTAMP(3);
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "inspectionDate" TIMESTAMP(3);
ALTER TABLE "PrivateValuationRequest" ADD COLUMN IF NOT EXISTS "reportData" JSONB;

ALTER TABLE "PrivateValuationDocument" ADD COLUMN IF NOT EXISTS "documentType" TEXT NOT NULL DEFAULT 'PDF_REPORT';
ALTER TABLE "PrivateValuationDocument" ADD COLUMN IF NOT EXISTS "caption" TEXT;
ALTER TABLE "PrivateValuationDocument" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "PrivateValuationRequest_parentRequestId_idx" ON "PrivateValuationRequest"("parentRequestId");
CREATE INDEX IF NOT EXISTS "PrivateValuationDocument_documentType_idx" ON "PrivateValuationDocument"("documentType");

DO $$ BEGIN
  ALTER TABLE "PrivateValuationRequest" ADD CONSTRAINT "PrivateValuationRequest_parentRequestId_fkey"
    FOREIGN KEY ("parentRequestId") REFERENCES "PrivateValuationRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
