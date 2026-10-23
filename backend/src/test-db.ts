
import { prisma } from "./config/prisma.js";

async function main() {
  const categories = await prisma.category.findMany();

  console.log("Conexión exitosa con PostgreSQL");
  console.log("Categorías encontradas:", categories);
}

main()
  .catch((error) => {
    console.error("Error de conexión:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
