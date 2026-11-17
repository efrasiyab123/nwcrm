-- 1) Offered properties can be placed on the map.
ALTER TABLE "CustomerPropertyOffer" ADD COLUMN "latitude" DOUBLE PRECISION, ADD COLUMN "longitude" DOUBLE PRECISION;

-- 2) New listings default to TRY (the form already sends the currency explicitly).
ALTER TABLE "Property" ALTER COLUMN "currency" SET DEFAULT 'TRY';

-- 3) Owners ("Malik") are merged into customers: they keep their record and get the OWNER role.
UPDATE "Customer" SET "roles" = array_append("roles", 'OWNER')
WHERE "tip" = 'Malik' AND NOT ('OWNER' = ANY("roles"));

-- The old owner form stored its listing links inside "talepler". Move them to the listing itself.
UPDATE "Property" p
SET "ownerCustomerId" = c."id",
    "ownerName" = COALESCE(NULLIF(p."ownerName", ''), c."adSoyad"),
    "ownerPhone" = COALESCE(NULLIF(p."ownerPhone", ''), NULLIF(c."telefon", ''))
FROM "Customer" c
CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(c."talepler") = 'array' THEN c."talepler" ELSE '[]'::jsonb END) AS link
WHERE c."tip" = 'Malik' AND link->>'propertyId' = p."id" AND p."ownerCustomerId" IS NULL;

-- Remove those links from "talepler"; real requests (they have "islemTipi") are kept.
UPDATE "Customer" c
SET "talepler" = COALESCE((SELECT jsonb_agg(e) FROM jsonb_array_elements(c."talepler") e WHERE e ? 'islemTipi'), '[]'::jsonb)
WHERE c."tip" = 'Malik' AND jsonb_typeof(c."talepler") = 'array';

UPDATE "Customer" SET "tip" = 'Kisi' WHERE "tip" = 'Malik';

-- 4) Listing owner becomes a real relation. Links to customers that no longer exist are cleared first.
UPDATE "Property" SET "ownerCustomerId" = NULL
WHERE "ownerCustomerId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Customer" c WHERE c."id" = "Property"."ownerCustomerId");

CREATE INDEX "Property_ownerCustomerId_idx" ON "Property"("ownerCustomerId");
ALTER TABLE "Property" ADD CONSTRAINT "Property_ownerCustomerId_fkey" FOREIGN KEY ("ownerCustomerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Everyone who owns a listing is listed under "Mal sahipleri".
UPDATE "Customer" SET "roles" = array_append("roles", 'OWNER')
WHERE NOT ('OWNER' = ANY("roles")) AND EXISTS (SELECT 1 FROM "Property" p WHERE p."ownerCustomerId" = "Customer"."id");
