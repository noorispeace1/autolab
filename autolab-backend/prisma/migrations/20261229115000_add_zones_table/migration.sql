-- CreateEnum
CREATE TYPE "ZoneType" AS ENUM ('DIVISION', 'CUSTOM');

-- CreateTable
CREATE TABLE "zones" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bnName" TEXT NOT NULL DEFAULT '',
    "code" TEXT NOT NULL,
    "districts" TEXT NOT NULL DEFAULT '',
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "deliveryCharge" DECIMAL(12,2) NOT NULL DEFAULT 120,
    "type" "ZoneType" NOT NULL DEFAULT 'CUSTOM',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "zones_code_key" ON "zones"("code");

-- CreateIndex
CREATE INDEX "zones_type_isActive_idx" ON "zones"("type", "isActive");

-- CreateIndex
CREATE INDEX "zones_isDefault_idx" ON "zones"("isDefault");
