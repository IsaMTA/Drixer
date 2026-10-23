CREATE UNIQUE INDEX "categories_name_normalized_unique"
ON "categories" (LOWER(BTRIM("name")));
