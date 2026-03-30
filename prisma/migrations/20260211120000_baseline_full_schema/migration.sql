-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum (skip if already exists - e.g. from add_field_inspection)
DO $$ BEGIN
  CREATE TYPE "FieldInspectionStatus" AS ENUM ('NOT_REQUESTED', 'REQUESTED', 'ASSIGNED', 'IN_PROGRESS', 'NEEDS_INFO', 'COMPLETED', 'APPROVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN
  CREATE TYPE "InspectionItemStatus" AS ENUM ('OK', 'MINOR', 'MAJOR', 'NOT_CHECKED');
EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN
  CREATE TYPE "InspectionMediaType" AS ENUM ('photo', 'pdf', 'video');
EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN
  CREATE TYPE "InspectionAlertType" AS ENUM ('DEBT', 'LIEN', 'LEGAL', 'MAJOR_DAMAGE');
EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN
  CREATE TYPE "InspectionSeverity" AS ENUM ('LOW', 'MED', 'HIGH');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "birthDate" TIMESTAMP(3),
    "avatar" TEXT,
    "role" TEXT NOT NULL DEFAULT 'User',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Property" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL,
    "propertyType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "bedrooms" INTEGER,
    "bathrooms" INTEGER,
    "sqftGross" DOUBLE PRECISION,
    "sqftNet" DOUBLE PRECISION,
    "rooms" TEXT,
    "buildingAge" INTEGER,
    "floor" INTEGER,
    "totalFloors" INTEGER,
    "heating" TEXT,
    "facade" TEXT,
    "country" TEXT,
    "city" TEXT,
    "district" TEXT,
    "neighborhood" TEXT,
    "address" TEXT,
    "zipCode" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "mainimage" TEXT,
    "ownerName" TEXT,
    "ownerPhone" TEXT,
    "ownerEmail" TEXT,
    "deedStatus" TEXT,
    "legalNotes" TEXT,
    "price" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "commissionRate" DOUBLE PRECISION,
    "commissionAmount" DOUBLE PRECISION,
    "financialNote" TEXT,
    "extra" JSONB,
    "companyId" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Property_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "FieldInspection" (
    "id" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "status" "FieldInspectionStatus" NOT NULL DEFAULT 'REQUESTED',
    "assignedTo" TEXT,
    "requestedBy" TEXT,
    "approvedBy" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "locationLat" DOUBLE PRECISION,
    "locationLng" DOUBLE PRECISION,
    "addressVerified" BOOLEAN,
    "identityData" JSONB,
    "legalData" JSONB,
    "buildingData" JSONB,
    "systemsData" JSONB,
    "extrasData" JSONB,
    "resultData" JSONB,
    "totalIssuesCount" INTEGER NOT NULL DEFAULT 0,
    "riskScore" INTEGER NOT NULL DEFAULT 0,
    "riskLevel" TEXT NOT NULL DEFAULT 'LOW',
    "debtFlag" BOOLEAN NOT NULL DEFAULT false,
    "lienFlag" BOOLEAN NOT NULL DEFAULT false,
    "legalFlag" BOOLEAN NOT NULL DEFAULT false,
    "publishReady" BOOLEAN NOT NULL DEFAULT false,
    "requiresExtraApproval" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FieldInspection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspectionRoom" (
    "id" TEXT NOT NULL,
    "inspectionId" TEXT NOT NULL,
    "roomType" TEXT NOT NULL,
    "roomName" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InspectionRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspectionCheckItem" (
    "id" TEXT NOT NULL,
    "inspectionId" TEXT NOT NULL,
    "roomId" TEXT,
    "category" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "itemLabel" TEXT NOT NULL,
    "status" "InspectionItemStatus" NOT NULL DEFAULT 'NOT_CHECKED',
    "hasIssue" BOOLEAN NOT NULL DEFAULT false,
    "requiresPhoto" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InspectionCheckItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspectionMedia" (
    "id" TEXT NOT NULL,
    "inspectionId" TEXT NOT NULL,
    "checkItemId" TEXT,
    "roomId" TEXT,
    "mediaType" "InspectionMediaType" NOT NULL,
    "path" TEXT NOT NULL,
    "caption" TEXT,
    "itemKey" TEXT,
    "category" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InspectionMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspectionAlert" (
    "id" TEXT NOT NULL,
    "inspectionId" TEXT NOT NULL,
    "type" "InspectionAlertType" NOT NULL,
    "severity" "InspectionSeverity" NOT NULL,
    "message" TEXT NOT NULL,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InspectionAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspectionPublicReport" (
    "id" TEXT NOT NULL,
    "inspectionId" TEXT NOT NULL,
    "publicSlug" TEXT NOT NULL,
    "jsonPayload" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "visibilityRules" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InspectionPublicReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyImage" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,

    CONSTRAINT "PropertyImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyDocument" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "url" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,

    CONSTRAINT "PropertyDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyFeature" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isInternal" BOOLEAN NOT NULL DEFAULT true,
    "propertyId" TEXT NOT NULL,

    CONSTRAINT "PropertyFeature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "tip" TEXT,
    "adSoyad" TEXT NOT NULL,
    "firmaAdi" TEXT,
    "tcNo" TEXT,
    "vergiNo" TEXT,
    "vergiDairesi" TEXT,
    "durum" TEXT DEFAULT 'Aktif',
    "telefon" TEXT NOT NULL,
    "telefon2" TEXT,
    "email" TEXT NOT NULL,
    "ulke" TEXT,
    "sehir" TEXT,
    "ilce" TEXT,
    "mahalle" TEXT,
    "adres" TEXT,
    "kaynak" TEXT,
    "aralikMin" TEXT,
    "aralikMax" TEXT,
    "puan" INTEGER DEFAULT 0,
    "etiketler" TEXT,
    "sevmez" TEXT,
    "ozelNot" TEXT,
    "talepler" JSONB,
    "timeline" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AfterSalesSupport" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "ownerId" TEXT,
    "propertyId" TEXT,
    "complaintTitle" TEXT NOT NULL,
    "complaintText" TEXT NOT NULL,
    "complaintPhotos" JSONB,
    "complaintDocuments" JSONB,
    "priority" TEXT NOT NULL DEFAULT 'Orta',
    "adminTimeline" JSONB,
    "status" TEXT NOT NULL DEFAULT 'Açık',
    "soldAt" TIMESTAMP(3),
    "internalNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AfterSalesSupport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyVehicle" (
    "id" TEXT NOT NULL,
    "plate" TEXT NOT NULL,
    "brand" TEXT,
    "model" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyVehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleHandover" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "takenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "returnedAt" TIMESTAMP(3),
    "noteOnTake" TEXT,
    "noteOnReturn" TEXT,
    "conditionOnReturn" TEXT,
    "kmOnTake" INTEGER,
    "kmOnReturn" INTEGER,
    "returnPhotoPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleHandover_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpenseCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ExpenseCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpenseSubcategory" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ExpenseSubcategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonnelExpense" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expenseDate" TIMESTAMP(3) NOT NULL,
    "categoryId" TEXT NOT NULL,
    "subcategoryId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "hasVat" BOOLEAN NOT NULL DEFAULT false,
    "vatRate" DECIMAL(5,2),
    "hasReceipt" BOOLEAN NOT NULL DEFAULT false,
    "documentPath" TEXT,
    "projectRef" TEXT,
    "description" TEXT,
    "paymentType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "accountingAccountCode" TEXT,
    "vatDeductible" BOOLEAN,
    "closesAdvance" BOOLEAN,
    "reviewedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonnelExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "openingBalance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashCari" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'Diger',
    "vknTckn" TEXT,
    "vergiDairesi" TEXT,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CashCari_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashCategory" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CashCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashSubcategory" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CashSubcategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashTransaction" (
    "id" TEXT NOT NULL,
    "receiptNo" TEXT,
    "transactionType" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "targetAccountId" TEXT,
    "transactionDate" TIMESTAMP(3) NOT NULL,
    "valueDate" TIMESTAMP(3),
    "paymentMethod" TEXT NOT NULL,
    "cariType" TEXT,
    "customerId" TEXT,
    "cashCariId" TEXT,
    "categoryId" TEXT,
    "subcategoryId" TEXT,
    "documentType" TEXT,
    "documentNo" TEXT,
    "documentDate" TIMESTAMP(3),
    "vknTckn" TEXT,
    "description" TEXT,
    "projectRef" TEXT,
    "departmentRef" TEXT,
    "matrah" DECIMAL(14,2),
    "kdvAmount" DECIMAL(14,2),
    "brutAmount" DECIMAL(14,2),
    "tevkifatAmount" DECIMAL(14,2),
    "stopajAmount" DECIMAL(14,2),
    "damgaAmount" DECIMAL(14,2),
    "netAmount" DECIMAL(14,2) NOT NULL,
    "kdvEntryType" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT,
    "approvedById" TEXT,
    "postedAt" TIMESTAMP(3),
    "transferPairId" TEXT,
    "payrollSummaryId" TEXT,
    "receiptId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CashTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashTransactionTax" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "taxType" TEXT NOT NULL,
    "rate" DECIMAL(5,2),
    "baseAmount" DECIMAL(14,2),
    "amount" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "CashTransactionTax_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashTransactionAttachment" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "originalName" TEXT,

    CONSTRAINT "CashTransactionAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClosingPeriod" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClosingPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClosingRecord" (
    "id" TEXT NOT NULL,
    "periodId" TEXT,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT,
    "propertyId" TEXT,
    "saleAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "commissionAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netCommissionAmount" DECIMAL(14,2),
    "closingDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CLOSED_DEAL',
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClosingRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClosingRecordPerson" (
    "id" TEXT NOT NULL,
    "closingRecordId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sharePercent" DECIMAL(5,2) NOT NULL DEFAULT 100,
    "roleInDeal" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClosingRecordPerson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionRule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "whoApplies" TEXT NOT NULL DEFAULT 'ROLE_BASED',
    "whoAppliesConfig" JSONB,
    "validFrom" TIMESTAMP(3),
    "validTo" TIMESTAMP(3),
    "trigger" TEXT NOT NULL DEFAULT 'ON_CLOSING',
    "calculationType" TEXT NOT NULL DEFAULT 'PERCENT',
    "matrah" TEXT NOT NULL DEFAULT 'COMMISSION_AMOUNT',
    "value" DECIMAL(14,4),
    "tierConfig" JSONB,
    "applyStopaj" BOOLEAN NOT NULL DEFAULT false,
    "kdvDahil" BOOLEAN NOT NULL DEFAULT false,
    "splitType" TEXT NOT NULL DEFAULT 'SINGLE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CommissionRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionItem" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "closingRecordId" TEXT,
    "userId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "payrollSummaryId" TEXT,
    "matrahAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "rateOrFixed" DECIMAL(14,4),
    "amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "ruleName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CommissionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollSummary" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "totalBrut" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalDeductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "payableNet" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "isPersonnel" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollSummary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollDeduction" (
    "id" TEXT NOT NULL,
    "payrollSummaryId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollDeduction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "series" TEXT,
    "number" TEXT,
    "invoiceDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "cashCariId" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "vatIncluded" BOOLEAN NOT NULL DEFAULT true,
    "totalMatrah" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalDiscount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalVat" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalTevkifat" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "vknTckn" TEXT,
    "vergiDairesi" TEXT,
    "description" TEXT,
    "attachmentPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceLineItem" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "quantity" DECIMAL(14,4) NOT NULL DEFAULT 1,
    "unit" TEXT NOT NULL DEFAULT 'ADET',
    "unitPrice" DECIMAL(14,4) NOT NULL,
    "discountPercent" DECIMAL(5,2),
    "discountAmount" DECIMAL(14,2),
    "vatRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "tevkifatRate" DECIMAL(5,2),
    "lineMatrah" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lineVat" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvoiceLineItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Receipt" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "cashCariId" TEXT NOT NULL,
    "receiptNo" TEXT,
    "receiptDate" TIMESTAMP(3) NOT NULL,
    "accountId" TEXT NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "description" TEXT,
    "attachmentPath" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoicePayment" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "receiptId" TEXT NOT NULL,
    "allocatedAmount" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvoicePayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "FieldInspection_propertyId_status_idx" ON "FieldInspection"("propertyId", "status");

-- CreateIndex
CREATE INDEX "FieldInspection_assignedTo_idx" ON "FieldInspection"("assignedTo");

-- CreateIndex
CREATE INDEX "InspectionRoom_inspectionId_order_idx" ON "InspectionRoom"("inspectionId", "order");

-- CreateIndex
CREATE INDEX "InspectionCheckItem_inspectionId_status_idx" ON "InspectionCheckItem"("inspectionId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "InspectionCheckItem_inspectionId_roomId_itemKey_key" ON "InspectionCheckItem"("inspectionId", "roomId", "itemKey");

-- CreateIndex
CREATE INDEX "InspectionMedia_inspectionId_checkItemId_idx" ON "InspectionMedia"("inspectionId", "checkItemId");

-- CreateIndex
CREATE INDEX "InspectionMedia_inspectionId_roomId_idx" ON "InspectionMedia"("inspectionId", "roomId");

-- CreateIndex
CREATE INDEX "InspectionAlert_inspectionId_severity_idx" ON "InspectionAlert"("inspectionId", "severity");

-- CreateIndex
CREATE UNIQUE INDEX "InspectionPublicReport_inspectionId_key" ON "InspectionPublicReport"("inspectionId");

-- CreateIndex
CREATE UNIQUE INDEX "InspectionPublicReport_publicSlug_key" ON "InspectionPublicReport"("publicSlug");

-- CreateIndex
CREATE INDEX "CompanyVehicle_plate_idx" ON "CompanyVehicle"("plate");

-- CreateIndex
CREATE INDEX "VehicleHandover_vehicleId_idx" ON "VehicleHandover"("vehicleId");

-- CreateIndex
CREATE INDEX "VehicleHandover_userId_idx" ON "VehicleHandover"("userId");

-- CreateIndex
CREATE INDEX "VehicleHandover_returnedAt_idx" ON "VehicleHandover"("returnedAt");

-- CreateIndex
CREATE INDEX "ExpenseCategory_order_idx" ON "ExpenseCategory"("order");

-- CreateIndex
CREATE INDEX "ExpenseSubcategory_categoryId_idx" ON "ExpenseSubcategory"("categoryId");

-- CreateIndex
CREATE INDEX "PersonnelExpense_userId_idx" ON "PersonnelExpense"("userId");

-- CreateIndex
CREATE INDEX "PersonnelExpense_expenseDate_idx" ON "PersonnelExpense"("expenseDate");

-- CreateIndex
CREATE INDEX "PersonnelExpense_status_idx" ON "PersonnelExpense"("status");

-- CreateIndex
CREATE INDEX "PersonnelExpense_categoryId_idx" ON "PersonnelExpense"("categoryId");

-- CreateIndex
CREATE INDEX "Account_type_isActive_idx" ON "Account"("type", "isActive");

-- CreateIndex
CREATE INDEX "CashCari_type_idx" ON "CashCari"("type");

-- CreateIndex
CREATE INDEX "CashCategory_type_order_idx" ON "CashCategory"("type", "order");

-- CreateIndex
CREATE INDEX "CashSubcategory_categoryId_idx" ON "CashSubcategory"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "CashTransaction_receiptId_key" ON "CashTransaction"("receiptId");

-- CreateIndex
CREATE INDEX "CashTransaction_accountId_transactionDate_idx" ON "CashTransaction"("accountId", "transactionDate");

-- CreateIndex
CREATE INDEX "CashTransaction_transactionType_idx" ON "CashTransaction"("transactionType");

-- CreateIndex
CREATE INDEX "CashTransaction_status_idx" ON "CashTransaction"("status");

-- CreateIndex
CREATE INDEX "CashTransaction_customerId_idx" ON "CashTransaction"("customerId");

-- CreateIndex
CREATE INDEX "CashTransaction_transactionDate_idx" ON "CashTransaction"("transactionDate");

-- CreateIndex
CREATE INDEX "CashTransaction_payrollSummaryId_idx" ON "CashTransaction"("payrollSummaryId");

-- CreateIndex
CREATE INDEX "CashTransaction_receiptId_idx" ON "CashTransaction"("receiptId");

-- CreateIndex
CREATE INDEX "CashTransactionTax_transactionId_idx" ON "CashTransactionTax"("transactionId");

-- CreateIndex
CREATE INDEX "CashTransactionAttachment_transactionId_idx" ON "CashTransactionAttachment"("transactionId");

-- CreateIndex
CREATE INDEX "ClosingPeriod_status_idx" ON "ClosingPeriod"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ClosingPeriod_year_month_key" ON "ClosingPeriod"("year", "month");

-- CreateIndex
CREATE INDEX "ClosingRecord_periodId_idx" ON "ClosingRecord"("periodId");

-- CreateIndex
CREATE INDEX "ClosingRecord_closingDate_idx" ON "ClosingRecord"("closingDate");

-- CreateIndex
CREATE INDEX "ClosingRecord_sourceType_idx" ON "ClosingRecord"("sourceType");

-- CreateIndex
CREATE INDEX "ClosingRecordPerson_userId_idx" ON "ClosingRecordPerson"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ClosingRecordPerson_closingRecordId_userId_key" ON "ClosingRecordPerson"("closingRecordId", "userId");

-- CreateIndex
CREATE INDEX "CommissionRule_isActive_validFrom_validTo_idx" ON "CommissionRule"("isActive", "validFrom", "validTo");

-- CreateIndex
CREATE INDEX "CommissionItem_periodId_userId_idx" ON "CommissionItem"("periodId", "userId");

-- CreateIndex
CREATE INDEX "CommissionItem_payrollSummaryId_idx" ON "CommissionItem"("payrollSummaryId");

-- CreateIndex
CREATE INDEX "CommissionItem_ruleId_idx" ON "CommissionItem"("ruleId");

-- CreateIndex
CREATE INDEX "PayrollSummary_periodId_idx" ON "PayrollSummary"("periodId");

-- CreateIndex
CREATE INDEX "PayrollSummary_userId_idx" ON "PayrollSummary"("userId");

-- CreateIndex
CREATE INDEX "PayrollSummary_status_idx" ON "PayrollSummary"("status");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollSummary_periodId_userId_key" ON "PayrollSummary"("periodId", "userId");

-- CreateIndex
CREATE INDEX "PayrollDeduction_payrollSummaryId_idx" ON "PayrollDeduction"("payrollSummaryId");

-- CreateIndex
CREATE INDEX "Invoice_cashCariId_idx" ON "Invoice"("cashCariId");

-- CreateIndex
CREATE INDEX "Invoice_invoiceDate_idx" ON "Invoice"("invoiceDate");

-- CreateIndex
CREATE INDEX "Invoice_dueDate_idx" ON "Invoice"("dueDate");

-- CreateIndex
CREATE INDEX "Invoice_status_idx" ON "Invoice"("status");

-- CreateIndex
CREATE INDEX "Invoice_type_idx" ON "Invoice"("type");

-- CreateIndex
CREATE INDEX "InvoiceLineItem_invoiceId_idx" ON "InvoiceLineItem"("invoiceId");

-- CreateIndex
CREATE INDEX "Receipt_cashCariId_idx" ON "Receipt"("cashCariId");

-- CreateIndex
CREATE INDEX "Receipt_receiptDate_idx" ON "Receipt"("receiptDate");

-- CreateIndex
CREATE INDEX "Receipt_status_idx" ON "Receipt"("status");

-- CreateIndex
CREATE INDEX "Receipt_type_idx" ON "Receipt"("type");

-- CreateIndex
CREATE INDEX "InvoicePayment_invoiceId_idx" ON "InvoicePayment"("invoiceId");

-- CreateIndex
CREATE INDEX "InvoicePayment_receiptId_idx" ON "InvoicePayment"("receiptId");

-- CreateIndex
CREATE UNIQUE INDEX "InvoicePayment_invoiceId_receiptId_key" ON "InvoicePayment"("invoiceId", "receiptId");

-- AddForeignKey
ALTER TABLE "FieldInspection" ADD CONSTRAINT "FieldInspection_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionRoom" ADD CONSTRAINT "InspectionRoom_inspectionId_fkey" FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionCheckItem" ADD CONSTRAINT "InspectionCheckItem_inspectionId_fkey" FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionCheckItem" ADD CONSTRAINT "InspectionCheckItem_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "InspectionRoom"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionMedia" ADD CONSTRAINT "InspectionMedia_inspectionId_fkey" FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionMedia" ADD CONSTRAINT "InspectionMedia_checkItemId_fkey" FOREIGN KEY ("checkItemId") REFERENCES "InspectionCheckItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionMedia" ADD CONSTRAINT "InspectionMedia_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "InspectionRoom"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionAlert" ADD CONSTRAINT "InspectionAlert_inspectionId_fkey" FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionPublicReport" ADD CONSTRAINT "InspectionPublicReport_inspectionId_fkey" FOREIGN KEY ("inspectionId") REFERENCES "FieldInspection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyImage" ADD CONSTRAINT "PropertyImage_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyDocument" ADD CONSTRAINT "PropertyDocument_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyFeature" ADD CONSTRAINT "PropertyFeature_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AfterSalesSupport" ADD CONSTRAINT "AfterSalesSupport_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AfterSalesSupport" ADD CONSTRAINT "AfterSalesSupport_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AfterSalesSupport" ADD CONSTRAINT "AfterSalesSupport_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleHandover" ADD CONSTRAINT "VehicleHandover_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "CompanyVehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpenseSubcategory" ADD CONSTRAINT "ExpenseSubcategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonnelExpense" ADD CONSTRAINT "PersonnelExpense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonnelExpense" ADD CONSTRAINT "PersonnelExpense_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonnelExpense" ADD CONSTRAINT "PersonnelExpense_subcategoryId_fkey" FOREIGN KEY ("subcategoryId") REFERENCES "ExpenseSubcategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashSubcategory" ADD CONSTRAINT "CashSubcategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "CashCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_targetAccountId_fkey" FOREIGN KEY ("targetAccountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_cashCariId_fkey" FOREIGN KEY ("cashCariId") REFERENCES "CashCari"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "CashCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_subcategoryId_fkey" FOREIGN KEY ("subcategoryId") REFERENCES "CashSubcategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_payrollSummaryId_fkey" FOREIGN KEY ("payrollSummaryId") REFERENCES "PayrollSummary"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "Receipt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransactionTax" ADD CONSTRAINT "CashTransactionTax_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "CashTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashTransactionAttachment" ADD CONSTRAINT "CashTransactionAttachment_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "CashTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClosingRecord" ADD CONSTRAINT "ClosingRecord_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "ClosingPeriod"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClosingRecord" ADD CONSTRAINT "ClosingRecord_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClosingRecordPerson" ADD CONSTRAINT "ClosingRecordPerson_closingRecordId_fkey" FOREIGN KEY ("closingRecordId") REFERENCES "ClosingRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClosingRecordPerson" ADD CONSTRAINT "ClosingRecordPerson_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionItem" ADD CONSTRAINT "CommissionItem_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "CommissionRule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionItem" ADD CONSTRAINT "CommissionItem_closingRecordId_fkey" FOREIGN KEY ("closingRecordId") REFERENCES "ClosingRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionItem" ADD CONSTRAINT "CommissionItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionItem" ADD CONSTRAINT "CommissionItem_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "ClosingPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionItem" ADD CONSTRAINT "CommissionItem_payrollSummaryId_fkey" FOREIGN KEY ("payrollSummaryId") REFERENCES "PayrollSummary"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollSummary" ADD CONSTRAINT "PayrollSummary_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "ClosingPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollSummary" ADD CONSTRAINT "PayrollSummary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollDeduction" ADD CONSTRAINT "PayrollDeduction_payrollSummaryId_fkey" FOREIGN KEY ("payrollSummaryId") REFERENCES "PayrollSummary"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_cashCariId_fkey" FOREIGN KEY ("cashCariId") REFERENCES "CashCari"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceLineItem" ADD CONSTRAINT "InvoiceLineItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_cashCariId_fkey" FOREIGN KEY ("cashCariId") REFERENCES "CashCari"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoicePayment" ADD CONSTRAINT "InvoicePayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoicePayment" ADD CONSTRAINT "InvoicePayment_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "Receipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
