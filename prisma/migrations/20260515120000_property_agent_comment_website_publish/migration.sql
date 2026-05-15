-- AlterTable: emlakçı iç notu ve web sitesi yayın anahtarı
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "agentComment" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "publishOnWebsite" BOOLEAN NOT NULL DEFAULT true;
