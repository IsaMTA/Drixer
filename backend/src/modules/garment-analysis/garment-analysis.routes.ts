import { Router } from "express";
import { CategoryService } from "../categories/category.service.js";
import { rateLimit } from "../auth/auth.middleware.js";
import {
  AnalysisError,
  analysisRequestSchema,
  analyzeGarment,
} from "./garment-analysis.service.js";

const router = Router();
const pending = new Set<string>();
const usage = new Map<string, { count: number; until: number }>();
router.post("/", rateLimit(30, 15 * 60_000), async (req, res) => {
  const { image } = analysisRequestSchema.parse(req.body);
  const userId = res.locals.userId as string;
  const now = Date.now();
  for (const [id, value] of usage) if (value.until <= now) usage.delete(id);
  const bucket = usage.get(userId) ?? { count: 0, until: now + 15 * 60_000 };
  if (
    bucket.count >= 10 ||
    pending.has(userId) ||
    pending.size >= 2 ||
    (!usage.has(userId) && usage.size >= 5000)
  ) {
    res.setHeader("Retry-After", "60");
    res
      .status(429)
      .json({
        code: bucket.count < 10 && pending.has(userId) ? "ANALYSIS_IN_PROGRESS" : undefined,
        message:
          "Hay varios análisis en curso o alcanzaste el límite temporal. Espera un momento.",
      });
    return;
  }
  pending.add(userId);
  bucket.count++;
  usage.set(userId, bucket);
  try {
    const categories = await CategoryService.findAll(userId);
    res.json(await analyzeGarment(image, categories));
  } catch (error) {
    if (error instanceof AnalysisError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    throw error;
  } finally {
    pending.delete(userId);
  }
});
export default router;
