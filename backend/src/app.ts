import express from "express";
import cors from "cors";

import categoryRoutes from "./modules/categories/category.routes.js";
import clothingItemRoutes from './modules/clothing-items/clothing-item.routes.js';
import outfitRoutes from './modules/outfits/outfit.routes.js';

import { errorMiddleware } from "./middlewares/error.middleware.js";

const app = express();

app.use(cors({
  origin: "http://localhost:4200",
}));

app.use(express.json({ limit: '5mb' }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "DRIXER API funcionando correctamente",
  });
});

app.use("/api/categories", categoryRoutes);
app.use('/api/clothing-items', clothingItemRoutes);
app.use('/api/outfits', outfitRoutes);

app.use(errorMiddleware);

export default app;
