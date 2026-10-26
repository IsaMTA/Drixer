-- CreateEnum
CREATE TYPE "ClothingStatus" AS ENUM ('CLEAN', 'DIRTY', 'WASHING');

-- CreateEnum
CREATE TYPE "ClothingSeason" AS ENUM ('SPRING', 'SUMMER', 'AUTUMN', 'WINTER');

-- CreateEnum
CREATE TYPE "ClothingStyle" AS ENUM ('CASUAL', 'FORMAL', 'SPORT');

-- CreateTable
CREATE TABLE "clothing_items" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "imageUrl" TEXT,
    "status" "ClothingStatus" NOT NULL DEFAULT 'CLEAN',
    "seasons" "ClothingSeason"[],
    "styles" "ClothingStyle"[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clothing_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "clothing_items_categoryId_idx" ON "clothing_items"("categoryId");

-- AddForeignKey
ALTER TABLE "clothing_items" ADD CONSTRAINT "clothing_items_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
