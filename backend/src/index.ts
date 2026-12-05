import "dotenv/config";
import cors from "cors";
import express from "express";

const app = express();
const port = Number(process.env.PORT) || 4000;
const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";

app.use(
  cors({
    origin: frontendUrl,
    credentials: true,
  })
);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "tela-backend" });
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "tela-backend" });
});

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
