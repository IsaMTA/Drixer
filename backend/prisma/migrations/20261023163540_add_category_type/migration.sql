CREATE TYPE "ClothingType" AS ENUM (
  'TOP',
  'BOTTOM',
  'OUTERWEAR',
  'FOOTWEAR',
  'ACCESSORY',
  'ONE_PIECE'
);

ALTER TABLE "categories"
ADD COLUMN "type" "ClothingType" NOT NULL DEFAULT 'TOP';
