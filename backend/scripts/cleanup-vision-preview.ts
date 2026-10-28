import "dotenv/config";
import { prisma } from "../src/config/prisma.js";

async function main() {
  const username = process.argv[2];
  if (!username || !/^vision_[a-f0-9]{12}$/.test(username))
    throw new Error("Expected exact synthetic preview username");
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) {
    console.log("Preview account already removed.");
    return;
  }
  if (user.email !== `${username}@example.test` || user.firstName !== "Vision")
    throw new Error("Not a synthetic preview account");
  await prisma.$transaction(async (tx) => {
    await tx.clothingItem.deleteMany({ where: { userId: user.id } });
    await tx.category.deleteMany({ where: { userId: user.id } });
    await tx.user.delete({ where: { id: user.id } });
  });
  console.log("Synthetic preview account and its records removed.");
}
main()
  .catch(() => {
    console.error("Could not clean preview account.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
