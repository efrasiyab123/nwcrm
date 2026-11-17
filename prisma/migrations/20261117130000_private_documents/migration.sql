-- Encrypted private documents remember who uploaded them (used for access checks).
ALTER TABLE "StoredMedia" ADD COLUMN "ownerUserId" TEXT;
