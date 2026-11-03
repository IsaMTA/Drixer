import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const base = "http://localhost:3000/api"; // DESKTOP
//const base = 'http://192.168.0.92:3000/api'; // MOBILE

const tag = `DRIXER test ${randomUUID().slice(0, 8)}`;
const owned: { outfits: string[]; garments: string[]; categories: string[] } = {
  outfits: [],
  garments: [],
  categories: [],
};
let checks = 0;
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  expected = 200,
) {
  const response = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  assert.equal(response.status, expected, `${method} ${path}: ${text}`);
  checks++;
  return text ? JSON.parse(text) : null;
}

async function main() {
  try {
    await request("/health");
    await request("/outfits");
    const ids: string[] = [];
    for (const type of ["TOP", "BOTTOM", "FOOTWEAR", "ONE_PIECE"]) {
      const category = await request(
        "/categories",
        "POST",
        { name: `${tag} ${type}`, type },
        201,
      );
      owned.categories.push(category.id);
      const garment = await request(
        "/clothing-items",
        "POST",
        {
          name: `${tag} ${type}`,
          categoryId: category.id,
          color: "Azul",
          imageUrl: null,
          status: "CLEAN",
          seasons: ["SUMMER"],
          styles: ["CASUAL"],
        },
        201,
      );
      owned.garments.push(garment.id);
      ids.push(garment.id);
    }
    const input = {
      name: `  ${tag}  `,
      clothingItemIds: ids.slice(0, 3),
      season: "SUMMER",
      style: "CASUAL",
    };
    const outfit = await request("/outfits", "POST", input, 201);
    owned.outfits.push(outfit.id);
    assert.equal(outfit.name, tag);
    assert.deepEqual(
      outfit.items.map(
        (entry: { clothingItemId: string }) => entry.clothingItemId,
      ),
      ids.slice(0, 3),
    );
    const reloaded = await request(`/outfits/${outfit.id}`);
    assert.equal(reloaded.items[0].clothingItem.name, `${tag} TOP`);
    assert.ok(
      (await request("/outfits")).some(
        (item: { id: string }) => item.id === outfit.id,
      ),
    );
    const renamed = await request(`/outfits/${outfit.id}`, "PATCH", {
      name: `${tag} renombrado`,
    });
    assert.equal(renamed.name, `${tag} renombrado`);
    assert.equal((await request(`/outfits/${outfit.id}`)).name, renamed.name);

    await request("/outfits", "POST", { ...input, name: "   " }, 400);
    await request(
      "/outfits",
      "POST",
      { ...input, clothingItemIds: [ids[0], ids[0], ids[2]] },
      400,
    );
    await request(
      "/outfits",
      "POST",
      { ...input, clothingItemIds: [ids[0], ids[1]] },
      400,
    );
    await request("/outfits", "POST", { ...input, clothingItemIds: ids }, 400);
    await request(
      "/outfits",
      "POST",
      { ...input, clothingItemIds: [randomUUID(), ids[2]] },
      400,
    );
    await request("/outfits", "POST", { ...input, style: "FORMAL" }, 409);
    await request(`/outfits/${randomUUID()}`, "PATCH", { name: tag }, 404);
    await request(`/clothing-items/${ids[0]}`, "DELETE", undefined, 409);
    await request(`/clothing-items/${ids[0]}`, "PATCH", { status: "DIRTY" });
    const unavailable = await request(`/outfits/${outfit.id}`);
    assert.equal(unavailable.items[0].clothingItem.status, "DIRTY");
    await request("/outfits", "POST", input, 409);
    const dressOutfit = await request(
      "/outfits",
      "POST",
      { ...input, clothingItemIds: [ids[3], ids[2]] },
      201,
    );
    owned.outfits.push(dressOutfit.id);
    await request(`/outfits/${dressOutfit.id}`, "DELETE", undefined, 204);
    owned.outfits = owned.outfits.filter((id) => id !== dressOutfit.id);
    await request(`/outfits/${dressOutfit.id}`, "GET", undefined, 404);
    // Deleting a saved combination must never delete its clothing.
    await request(`/clothing-items/${ids[3]}`);
    console.log(
      `OK: ${checks} API checks (persistence, validation, availability and deletion).`,
    );
    if (process.argv.includes("--preview")) {
      console.log(`BROWSER_FIXTURE_NAME=${tag} UI`);
      console.log(
        "Temporary fixture ready. Send Enter to clean up after browser verification.",
      );
      process.stdin.resume();
      await new Promise<void>((resolve) =>
        process.stdin.once("data", () => resolve()),
      );
      process.stdin.pause();
    }
  } finally {
    const cleanupErrors: string[] = [];
    if (process.argv.includes("--preview")) {
      try {
        const outfits = await request("/outfits");
        for (const outfit of outfits) {
          if (
            outfit.name === `${tag} UI` &&
            outfit.items.every((entry: { clothingItemId: string }) =>
              owned.garments.includes(entry.clothingItemId),
            )
          ) {
            if (!owned.outfits.includes(outfit.id))
              owned.outfits.push(outfit.id);
          }
        }
      } catch (error) {
        cleanupErrors.push(`Browser fixture lookup: ${error}`);
      }
    }
    for (const [resource, ids] of [
      ["outfits", owned.outfits],
      ["clothing-items", owned.garments],
      ["categories", owned.categories],
    ] as const) {
      for (const id of ids) {
        try {
          await request(`/${resource}/${id}`, "DELETE", undefined, 204);
        } catch (error) {
          cleanupErrors.push(`${resource}/${id}: ${error}`);
        }
      }
    }
    assert.deepEqual(cleanupErrors, [], "Test data cleanup");
    console.log("OK: all temporary outfits, garments and categories removed.");
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
