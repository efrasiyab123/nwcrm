-- Özel ekspertiz belgeleri: dosya içeriğini DB'de sakla (sunucu taşıma)
ALTER TABLE "PrivateValuationDocument" ADD COLUMN IF NOT EXISTS "fileData" BYTEA;
