import express from "express";
import cors from "cors";

const app = express();

app.use(cors({
  origin: "http://localhost:4200"
}));

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "DRIXER API funcionando correctamente"
  });
});

export default app;
