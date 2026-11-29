import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { loadChannel, loadVideoFacts, searchUploads } from "./src/lib/youtube-channel.server";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

async function startServer() {
  const app = express();
  app.use(express.json());

  app.post("/api/youtube/sync", async (req, res) => {
    try {
      const force = Boolean(req.body && typeof req.body === "object" && req.body.force);
      const result = await loadChannel(force);
      if (!result.ok) {
        res.json({ ok: false, error: result.error });
        return;
      }
      res.json({
        ok: true,
        fetchedAt: result.fetchedAt,
        reported: result.reported,
        channel: result.channel,
        tracks: result.tracks,
      });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : "YouTube nicht erreichbar",
      });
    }
  });

  app.post("/api/youtube/facts", async (req, res) => {
    try {
      const rawId = req.body && typeof req.body === "object" ? String(req.body.id ?? "") : "";
      const id = /^[\w-]{6,20}$/.test(rawId) ? rawId : "";
      if (!id) {
        res.json({ ok: false, error: "Ungültige Video-ID" });
        return;
      }
      const result = await loadVideoFacts(id);
      res.json(result);
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : "YouTube nicht erreichbar",
      });
    }
  });

  app.post("/api/youtube/search", async (req, res) => {
    try {
      const rawQ = req.body && typeof req.body === "object" ? String(req.body.q ?? "") : "";
      const q = rawQ.replace(/\s+/g, " ").trim().slice(0, 80);
      const result = await searchUploads(q);
      if (!result.ok) {
        res.json({ ok: false, error: result.error });
        return;
      }
      res.json({ ok: true, tracks: result.tracks });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : "YouTube nicht erreichbar",
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
