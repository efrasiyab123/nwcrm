CREATE TABLE "StoredMedia" (
  "id" TEXT NOT NULL,
  "mediaKey" TEXT NOT NULL,
  "originalName" TEXT,
  "mimeType" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "content" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "StoredMedia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StoredMedia_mediaKey_key" ON "StoredMedia"("mediaKey");
CREATE INDEX "StoredMedia_createdAt_idx" ON "StoredMedia"("createdAt");
