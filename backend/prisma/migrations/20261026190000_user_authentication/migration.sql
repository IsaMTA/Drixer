-- Preserve existing demonstration records unassigned; they are never exposed to new accounts.
CREATE TABLE "users" (
  "id" TEXT NOT NULL, "email" TEXT NOT NULL, "username" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL, "firstName" TEXT NOT NULL, "lastName" TEXT,
  "birthday" DATE NOT NULL, "phone" TEXT NOT NULL, "avatarUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
CREATE TABLE "sessions" (
  "tokenHash" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sessions_pkey" PRIMARY KEY ("tokenHash")
);
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "categories" ADD COLUMN "userId" TEXT;
ALTER TABLE "clothing_items" ADD COLUMN "userId" TEXT;
ALTER TABLE "outfits" ADD COLUMN "userId" TEXT;
DROP INDEX IF EXISTS "categories_name_key";
DROP INDEX IF EXISTS "categories_name_normalized_unique";
CREATE UNIQUE INDEX "categories_userId_name_key" ON "categories"("userId", "name");
CREATE UNIQUE INDEX "categories_userId_name_normalized_unique" ON "categories"("userId", LOWER(BTRIM("name")));
CREATE INDEX "clothing_items_userId_idx" ON "clothing_items"("userId");
CREATE INDEX "outfits_userId_idx" ON "outfits"("userId");
ALTER TABLE "categories" ADD CONSTRAINT "categories_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "clothing_items" ADD CONSTRAINT "clothing_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "outfits" ADD CONSTRAINT "outfits_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
