
import "dotenv/config";
import { readFileSync } from "node:fs";
import { prisma } from "../src/config/prisma.js";

type BackupCategory = {
  id: string;
  name: string;
  type: string;
};

async function main() {
  const raw = readFileSync(
    "scripts/drixer-backup.json",
    "utf8",
  );

  const backup = JSON.parse(raw);

  const categories: BackupCategory[] = JSON.parse(
    backup.categories,
  );

  const existing = await prisma.category.findMany();

  const normalize = (name: string) =>
    name.trim().toLocaleLowerCase();

  const validTypes = new Set([
    "TOP",
    "BOTTOM",
    "OUTERWEAR",
    "FOOTWEAR",
    "ACCESSORY",
    "ONE_PIECE",
  ]);

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  for (const category of categories) {
    const name = normalize(category.name);

    if (
      !category.id ||
      !name ||
      !validTypes.has(category.type) ||
      seenIds.has(category.id) ||
      seenNames.has(name)
    ) {
      throw new Error(
        `Categoría inválida o duplicada: ${category.name}`,
      );
    }

    seenIds.add(category.id);
    seenNames.add(name);
  }

  const toCreate: BackupCategory[] = [];
  const conflicts: {
    backup: BackupCategory;
    database: (typeof existing)[number];
  }[] = [];

  for (const category of categories) {
    const match = existing.find(
      (item) =>
        item.id === category.id ||
        normalize(item.name) === normalize(category.name),
    );

    if (!match) {
      toCreate.push(category);
    } else if (
      match.id !== category.id ||
      match.name !== category.name ||
      match.type !== category.type
    ) {
      conflicts.push({
        backup: category,
        database: match,
      });
    }
  }

  console.log("Categorías del respaldo:", categories.length);
  console.log("Categorías en PostgreSQL:", existing.length);

  console.log("\nCategorías listas para importar:");
  console.table(toCreate);

  console.log("\nConflictos por resolver:");
  console.table(
    conflicts.map(({ backup, database }) => ({
      name: backup.name,
      backupId: backup.id,
      databaseId: database.id,
      backupType: backup.type,
      databaseType: database.type,
    })),
  );

  console.log("\nSimulación completada. No se modificaron datos.");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
