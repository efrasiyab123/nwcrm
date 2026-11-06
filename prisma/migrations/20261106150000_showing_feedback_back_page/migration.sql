-- Gösterim formu arka sayfası: ödeme / vade, takas teklifi, notlar
ALTER TABLE "ShowingFeedback" ADD COLUMN IF NOT EXISTS "paymentMethods" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ShowingFeedback" ADD COLUMN IF NOT EXISTS "downPayment" DECIMAL(18,2);
ALTER TABLE "ShowingFeedback" ADD COLUMN IF NOT EXISTS "termMonths" INTEGER;
ALTER TABLE "ShowingFeedback" ADD COLUMN IF NOT EXISTS "monthlyInstallment" DECIMAL(18,2);
ALTER TABLE "ShowingFeedback" ADD COLUMN IF NOT EXISTS "purchaseTimeline" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ShowingFeedback" ADD COLUMN IF NOT EXISTS "exchangeType" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ShowingFeedback" ADD COLUMN IF NOT EXISTS "exchangeDetails" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ShowingFeedback" ADD COLUMN IF NOT EXISTS "exchangeValue" DECIMAL(18,2);
ALTER TABLE "ShowingFeedback" ADD COLUMN IF NOT EXISTS "notes" TEXT NOT NULL DEFAULT '';
