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
    "kmOnReturn" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleHandover_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CompanyVehicle_plate_idx" ON "CompanyVehicle"("plate");

-- CreateIndex
CREATE INDEX "VehicleHandover_vehicleId_idx" ON "VehicleHandover"("vehicleId");

-- CreateIndex
CREATE INDEX "VehicleHandover_userId_idx" ON "VehicleHandover"("userId");

-- CreateIndex
CREATE INDEX "VehicleHandover_returnedAt_idx" ON "VehicleHandover"("returnedAt");

-- AddForeignKey
ALTER TABLE "VehicleHandover" ADD CONSTRAINT "VehicleHandover_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "CompanyVehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
