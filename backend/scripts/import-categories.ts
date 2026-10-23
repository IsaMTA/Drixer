
import "dotenv/config";

import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

import { z } from "zod";

import { prisma } from "../src/config/prisma.js";

const categorySchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  type: z.enum([
    "TOP",
    "BOTTOM",
    "OUTERWEAR",
    "FOOTWEAR",
    "ACCESSORY",
    "ONE_PIECE",
  ]),
});

const backupSchema = z.object({
  categories: z.string(),
  items: z.string(),
});

type BackupCategory = z.infer<typeof categorySchema>;

type CategoryMapping = {
  oldId: string;
  newId: string;
  name: string;
  action: "created" | "reused";
};

const normalizeName = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

async function main() {
  const execute = process.argv.includes("--execute");

  const raw = readFileSync(
    "scripts/drixer-backup.json",
    "utf8",
  );

  const backup = backupSchema.parse(JSON.parse(raw));

  const categories = z.array(categorySchema).parse(
    JSON.parse(backup.categories),
  );

  const items = z.array(z.object({
    category: z.string(),
  }).passthrough()).parse(JSON.parse(backup.items));

  const existing = await prisma.category.findMany();

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  for (const category of categories) {
    const normalized = normalizeName(category.name);

    if (
      seenIds.has(category.id) ||
      seenNames.has(normalized)
    ) {
      throw new Error(
        `Categoría duplicada en el respaldo: ${category.name}`,
      );
    }

    seenIds.add(category.id);
    seenNames.add(normalized);
  }

  const categoryNames = new Set(
    categories.map((category) => normalizeName(category.name)),
  );

  for (const item of items) {
    if (!categoryNames.has(normalizeName(item.category))) {
      throw new Error(
        `La prenda tiene una categoría inexistente: ${item.category}`,
      );
    }
  }

  const mappings: CategoryMapping[] = [];

  const toCreate: {
    id: string;
    name: string;
    type: BackupCategory["type"];
  }[] = [];

  for (const category of categories) {
    const existingById = existing.find(
      (record) => record.id === category.id,
    );

    const existingByName = existing.find(
      (record) =>
        normalizeName(record.name) ===
        normalizeName(category.name),
    );

    if (
      existingById &&
      normalizeName(existingById.name) !==
        normalizeName(category.name)
    ) {
      throw new Error(
        `Conflicto de ID para ${category.name}`,
      );
    }

    if (
      existingById &&
      existingByName &&
      existingById.id !== existingByName.id
    ) {
      throw new Error(
        `Conflicto entre ID y nombre para ${category.name}`,
      );
    }

    const match = existingById ?? existingByName;

    if (match) {
      if (match.type !== category.type) {
        throw new Error(
          `Conflicto de tipo para ${category.name}`,
        );
      }

      mappings.push({
        oldId: category.id,
        newId: match.id,
        name: category.name,
        action: "reused",
      });

      continue;
    }

    const id = z.uuid().safeParse(category.id).success
      ? category.id
      : randomUUID();

    toCreate.push({
      id,
      name: category.name,
      type: category.type,
    });

    mappings.push({
      oldId: category.id,
      newId: id,
      name: category.name,
      action: "created",
    });
  }

  console.log("\n=== DRIXER CATEGORY IMPORT ===");
  console.log("Modo:", execute ? "EJECUCIÓN" : "SIMULACIÓN");
  console.log("Categorías del respaldo:", categories.length);
  console.log("Categorías existentes:", existing.length);
  console.log("Categorías por crear:", toCreate.length);

  console.table(mappings);

  if (!execute) {
    console.log(
      "\nSimulación completada. No se modificó PostgreSQL.",
    );
    return;
  }

  await prisma.$transaction(async (tx) => {
    for (const category of toCreate) {
      await tx.category.create({
        data: category,
      });
    }
  });

  // Guardar la correspondencia únicamente después
  // de confirmar la transacción.
  writeFileSync(
    "scripts/category-id-mapping.json",
    JSON.stringify(mappings, null, 2),
    "utf8",
  );

  const total = await prisma.category.count();

  console.log("\nImportación completada.");
  console.log("Total de categorías en PostgreSQL:", total);
  console.log(
    "Mapa de IDs guardado en scripts/category-id-mapping.json",
  );
}

main()
  .catch((error) => {
    console.error("Error durante la importación:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
