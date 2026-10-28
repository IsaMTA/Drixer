import "dotenv/config";
import { readFileSync } from "node:fs";
import {
  analyzeGarment,
  DEFAULT_GEMINI_MODEL,
} from "../src/modules/garment-analysis/garment-analysis.service.js";

async function main() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    console.log("GEMINI_API_KEY: missing");
    return;
  }
  if (process.argv.includes("--probe")) {
    const image =
      "data:image/png;base64," +
      readFileSync("scripts/vision-test.png").toString("base64");
    try {
      await analyzeGarment(image, [], async (url, init) => {
        const response = await fetch(url, init);
        if (!response.ok) {
          const payload = (await response.clone().json()) as {
            error?: { message?: string };
          };
          console.log("Generation HTTP status:", response.status);
          console.log(
            "Diagnostic:",
            (payload.error?.message ?? "")
              .replaceAll(key, "[REDACTED]")
              .replace(/AIza[A-Za-z0-9_-]+/g, "[REDACTED]")
              .slice(0, 1500),
          );
        }
        return response;
      });
      console.log("Generation: OK");
    } catch {
      process.exitCode = 1;
    }
    return;
  }
  const configured = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
    {
      headers: { "x-goog-api-key": key },
      signal: AbortSignal.timeout(20000),
    },
  );
  const body = (await response.json()) as {
    error?: { status?: string; details?: { reason?: string }[] };
    models?: { name: string; supportedGenerationMethods?: string[] }[];
  };
  // Print only known diagnostic codes and public model identifiers, never raw upstream text.
  console.log("Model discovery HTTP status:", response.status);
  console.log("Configured model:", configured);
  if (!response.ok) {
    const status = body.error?.status;
    console.log(
      "Error code:",
      status && /^[A-Z_]+$/.test(status) ? status : "UNKNOWN",
    );
    for (const detail of body.error?.details ?? [])
      if (detail.reason && /^[A-Z_]+$/.test(detail.reason))
        console.log("Reason:", detail.reason);
    process.exitCode = 1;
  } else {
    const models =
      body.models?.filter((model) =>
        model.supportedGenerationMethods?.includes("generateContent"),
      ) ?? [];
    console.log(
      "Configured model available:",
      models.some((model) => model.name === `models/${configured}`),
    );
    console.log(
      "Flash models:",
      models
        .map((model) => model.name)
        .filter((name) =>
          /^models\/gemini-[a-z0-9.-]*flash[a-z0-9.-]*$/.test(name),
        )
        .join(", "),
    );
  }
}
main().catch(() => {
  console.log("Model discovery failed: network or timeout.");
  process.exitCode = 1;
});
