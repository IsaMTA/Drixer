import "dotenv/config";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import {
  AnalysisError,
  analyzeGarment,
  decodeImage,
  resolveInterpretation,
  DEFAULT_GEMINI_MODEL,
  requestWithTransientRetry,
} from "../src/modules/garment-analysis/garment-analysis.service.js";
import { ClothingItemService } from "../src/modules/clothing-items/clothing-item.service.js";
import { prisma } from "../src/config/prisma.js";
import app from "../src/app.js";

const sample = {
  recognizable: true,
  name: "Playera azul",
  type: "TOP",
  categoryName: "Playeras",
  color: "Azul",
  seasons: ["SUMMER"],
  styles: ["CASUAL"],
  explanation: "Prenda superior azul.",
  uncertainties: [],
};
const image =
  "data:image/png;base64," +
  readFileSync(
    process.argv.find((arg) => arg.endsWith(".png")) ??
      "scripts/vision-test.png",
  ).toString("base64");
const categories = [{ id: randomUUID(), name: "Playeras", type: "TOP" }];
const originalFetch = globalThis.fetch;
const originalKey = process.env.GEMINI_API_KEY;
let checks = 0;
const check = (condition: unknown) => {
  assert.ok(condition);
  checks++;
};
const response = (value: unknown = sample) =>
  new Response(
    JSON.stringify({
      candidates: [
        {
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify(value) }] },
        },
      ],
    }),
    { status: 200 },
  );
const mock = (handler: (input: any, init?: any) => Promise<Response>) =>
  handler as typeof fetch;

async function main() {
  if (process.argv.includes("--live")) {
    const result = await analyzeGarment(image, categories);
    assert.equal(
      result.recognizable,
      true,
      "The synthetic shirt should be recognized",
    );
    assert.equal(result.type, "TOP");
    assert.equal(result.color, "Azul");
    console.log(
      JSON.stringify(
        {
          model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
          result,
        },
        null,
        2,
      ),
    );
    return;
  }
  check(decodeImage(image).mimeType === "image/png");
  let attempts = 0;
  const pauses: number[] = [];
  const recovered = await requestWithTransientRetry(
    mock(async () =>
      ++attempts < 3 ? new Response("", { status: 503 }) : response(),
    ),
    "https://example.test",
    {},
    async (ms) => {
      pauses.push(ms);
    },
  );
  check(recovered.status === 200 && attempts === 3);
  check(pauses.length === 2 && pauses[1] > pauses[0]);
  attempts = 0;
  const exhausted = await requestWithTransientRetry(
    mock(async () => {
      attempts++;
      return new Response("", { status: 503 });
    }),
    "https://example.test",
    {},
    async () => {},
  );
  check(exhausted.status === 503 && attempts === 3);
  attempts = 0;
  const quota = await requestWithTransientRetry(
    mock(async () => {
      attempts++;
      return new Response("", { status: 429 });
    }),
    "https://example.test",
    {},
    async () => {
      throw new Error("Must not retry quota");
    },
  );
  check(quota.status === 429 && attempts === 1);
  for (const invalid of [
    "https://example.com/a.png",
    "data:image/png;base64,AAAA",
    image.replace("image/png", "image/webp"),
  ]) {
    assert.throws(() => decodeImage(invalid), AnalysisError);
    checks++;
  }
  check(
    resolveInterpretation(sample, categories).categoryId === categories[0].id,
  );
  check(
    resolveInterpretation({ ...sample, type: "BOTTOM" }, categories)
      .categoryId === null,
  );
  check(resolveInterpretation(sample, []).categoryId === null);
  assert.throws(() =>
    resolveInterpretation({ ...sample, type: "EVIL" }, categories),
  );
  checks++;
  assert.throws(() =>
    resolveInterpretation(
      { ...sample, recognizable: true, name: null },
      categories,
    ),
  );
  checks++;
  process.env.GEMINI_API_KEY = "test-secret";
  const success = await analyzeGarment(
    image,
    categories,
    mock(async (_url, init) => {
      const body = JSON.parse(init.body);
      check(init.headers["x-goog-api-key"] === "test-secret");
      check(!init.body.includes(categories[0].id));
      check(body.contents[0].parts[1].inlineData.mimeType === "image/png");
      check(body.generationConfig.responseMimeType === "application/json");
      check(body.generationConfig.maxOutputTokens === 4096);
      check(body.generationConfig.thinkingConfig?.thinkingBudget === undefined);
      return response();
    }),
  );
  check(success.color === "Azul");
  for (const status of [400, 401, 403, 404, 429, 500, 503]) {
    await assert.rejects(
      () =>
        analyzeGarment(
          image,
          [],
          mock(async () => new Response("secret upstream body", { status })),
        ),
      (error: unknown) =>
        error instanceof AnalysisError && !error.message.includes("secret"),
    );
    checks++;
  }
  await assert.rejects(
    () =>
      analyzeGarment(
        image,
        [],
        mock(async () => new Response("", { status: 503 })),
      ),
    (error: unknown) =>
      error instanceof AnalysisError &&
      error.statusCode === 503 &&
      error.message.includes("alta demanda"),
  );
  checks++;
  await assert.rejects(
    () =>
      analyzeGarment(
        image,
        [],
        mock(async () => response({ color: "invalid" })),
      ),
    AnalysisError,
  );
  checks++;
  await assert.rejects(
    () =>
      analyzeGarment(
        image,
        [],
        mock(
          async () =>
            new Response(
              JSON.stringify({ candidates: [{ finishReason: "SAFETY" }] }),
            ),
        ),
      ),
    AnalysisError,
  );
  checks++;
  await assert.rejects(
    () =>
      analyzeGarment(
        image,
        [],
        mock(async () => {
          throw new DOMException("", "TimeoutError");
        }),
      ),
    (e: unknown) => e instanceof AnalysisError && e.statusCode === 504,
  );
  checks++;
  delete process.env.GEMINI_API_KEY;
  await assert.rejects(
    () => analyzeGarment(image, []),
    (e: unknown) => e instanceof AnalysisError && e.statusCode === 503,
  );
  checks++;
  process.env.GEMINI_API_KEY = "test-secret";

  const server = createServer(app);
  const users: string[] = [];
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}/api`;
  globalThis.fetch = mock(async (url, init) =>
    String(url).startsWith("https://generativelanguage.googleapis.com/")
      ? response()
      : originalFetch(url, init),
  );
  async function call(path: string, body: unknown, cookie = "", status = 200) {
    const result = await fetch(base + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Drixer-Client": "web",
        Cookie: cookie,
      },
      body: JSON.stringify(body),
    });
    assert.equal(result.status, status);
    checks++;
    return {
      body: await result.json(),
      cookie: result.headers.get("set-cookie")?.split(";")[0] ?? "",
    };
  }
  try {
    await call("/garment-analysis", { image }, "", 401);
    const tag = randomUUID().replaceAll("-", "").slice(0, 12);
    const a = await call(
      "/auth/register",
      {
        email: `vision_${tag}@example.test`,
        username: `vision_${tag}`,
        password: "Synthetic vision verification 2026!",
        firstName: "Vision",
        birthday: "1998-06-15",
        phone: "+52 5512345678",
      },
      "",
      201,
    );
    users.push(a.body.id);
    await call("/garment-analysis", { image, userId: "spoof" }, a.cookie, 400);
    await call(
      "/garment-analysis",
      { image: "https://example.com/image.png" },
      a.cookie,
      400,
    );
    const before = await prisma.clothingItem.count({
      where: { userId: a.body.id },
    });
    const analyzed = await call("/garment-analysis", { image }, a.cookie);
    check(analyzed.body.recognizable === true);
    check(
      before ===
        (await prisma.clothingItem.count({ where: { userId: a.body.id } })),
    );
    const item = {
      name: "Prueba",
      color: "Azul",
      imageUrl: image,
      status: "CLEAN",
      seasons: ["SUMMER"],
      styles: ["CASUAL"],
    };
    await call(
      "/clothing-items",
      { ...item, newCategory: { name: "Prueba visión", type: "TOP" } },
      a.cookie,
      201,
    );
    check(
      (await prisma.category.count({
        where: { userId: a.body.id, name: "Prueba visión" },
      })) === 1,
    );
    await call(
      "/clothing-items",
      { ...item, newCategory: { name: "Prueba visión", type: "TOP" } },
      a.cookie,
      201,
    );
    check(
      (await prisma.category.count({
        where: { userId: a.body.id, name: "Prueba visión" },
      })) === 1,
    );
    await call(
      "/clothing-items",
      { ...item, newCategory: { name: "Prueba visión", type: "BOTTOM" } },
      a.cookie,
      409,
    );
    const owned = await prisma.category.findFirstOrThrow({
      where: { userId: a.body.id },
    });
    await call(
      "/clothing-items",
      {
        ...item,
        categoryId: owned.id,
        newCategory: { name: "Ambigua", type: "TOP" },
      },
      a.cookie,
      400,
    );
    await call("/clothing-items", { ...item }, a.cookie, 400);
    await assert.rejects(() =>
      ClothingItemService.create(
        {
          ...item,
          status: "INVALID",
          newCategory: { name: "Rollback", type: "TOP" },
        } as any,
        a.body.id,
      ),
    );
    checks++;
    check(
      (await prisma.category.count({
        where: { userId: a.body.id, name: "Rollback" },
      })) === 0,
    );
    console.log(
      `OK: ${checks} visual-analysis and transactional-save checks passed.`,
    );
    if (process.argv.includes("--preview")) {
      console.log(`Preview username: vision_${tag}`);
      console.log("Preview password: Synthetic vision verification 2026!");
      console.log(
        "Press Enter after browser review to remove temporary records.",
      );
      await new Promise<void>((resolve) =>
        process.stdin.once("data", () => resolve()),
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
    for (const id of users) {
      await prisma.clothingItem.deleteMany({ where: { userId: id } });
      await prisma.category.deleteMany({ where: { userId: id } });
      await prisma.user.delete({ where: { id } });
    }
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}
main()
  .catch((error) => {
    console.error(error instanceof AnalysisError ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    await prisma.$disconnect();
  });
