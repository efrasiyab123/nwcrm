-- AlterTable (skip if AfterSalesSupport does not exist in shadow DB)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'AfterSalesSupport') THEN
    ALTER TABLE "AfterSalesSupport" ADD COLUMN IF NOT EXISTS "priority" TEXT NOT NULL DEFAULT 'Orta';
    ALTER TABLE "AfterSalesSupport" ADD COLUMN IF NOT EXISTS "adminTimeline" JSONB;
  END IF;
END $$;

