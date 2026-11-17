-- A sale can be made by more than one advisor; each one's commission amount is kept with the deal.
ALTER TABLE "CrmDeal" ADD COLUMN "sellers" JSONB;
