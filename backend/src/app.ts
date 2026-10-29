import stylistRoutes from './modules/stylist/stylist.routes.js';
import garmentAnalysisRoutes from './modules/garment-analysis/garment-analysis.routes.js';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import authRoutes from './modules/auth/auth.routes.js';
import { requireAuth } from './modules/auth/auth.middleware.js';
import express from "express";
import cors from "cors";

import categoryRoutes from "./modules/categories/category.routes.js";
import clothingItemRoutes from './modules/clothing-items/clothing-item.routes.js';
import outfitRoutes from './modules/outfits/outfit.routes.js';

import { errorMiddleware } from "./middlewares/error.middleware.js";

const app = express();
const webOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:4200';
app.disable('x-powered-by');
app.use(helmet());

app.use(cors({
  origin: webOrigin,
  credentials: true,
}));

app.use(cookieParser());
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)
    && (req.get('X-Drixer-Client') !== 'web' || (req.get('Origin') && req.get('Origin') !== webOrigin))) {
    res.status(403).json({message: 'Solicitud no autorizada.'});
    return;
  }
  next();
});
app.use(express.json({ limit: '5mb' }));
app.use('/api/auth', authRoutes);

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "DRIXER API funcionando correctamente",
  });
});

app.use("/api/categories", requireAuth, categoryRoutes);
app.use('/api/clothing-items', requireAuth, clothingItemRoutes);
app.use('/api/outfits', requireAuth, outfitRoutes);
app.use('/api/stylist', requireAuth, stylistRoutes);
app.use('/api/garment-analysis', requireAuth, garmentAnalysisRoutes);

app.use(errorMiddleware);

export default app;
