CREATE TABLE "outfits" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "season" "ClothingSeason",
    "style" "ClothingStyle",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "outfits_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "outfit_items" (
    "outfitId" TEXT NOT NULL,
    "clothingItemId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "outfit_items_pkey" PRIMARY KEY ("outfitId", "clothingItemId")
);
CREATE INDEX "outfit_items_clothingItemId_idx" ON "outfit_items"("clothingItemId");
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "outfits"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_clothingItemId_fkey" FOREIGN KEY ("clothingItemId") REFERENCES "clothing_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
