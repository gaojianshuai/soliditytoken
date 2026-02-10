/**
 * Launchpad API Service (local)
 *
 * - Provides a tiny local HTTP API for indexing deployments and exposing them to the frontend.
 * - No external dependencies (Node built-in http/fs only).
 *
 * Run:
 *   node api/server.js
 *
 * Endpoints:
 *   GET /health
 *   GET /index
 *   GET /deployments
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT ? Number(process.env.PORT) : 8787;
const DATA_FILE = path.join(__dirname, "data", "launchpad-index.json");

function readJsonSafe() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return { deployments: [] };
  }
}

function writeJsonSafe(data) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    send(res, 200, { ok: true, service: "launchpad-api", dataFile: DATA_FILE });
    return;
  }

  if (req.method === "GET" && (url.pathname === "/index" || url.pathname === "/deployments")) {
    const data = readJsonSafe();
    send(res, 200, data);
    return;
  }

  if (req.method === "POST" && url.pathname === "/deployments") {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk.toString("utf8")));
    req.on("end", () => {
      try {
        const payload = JSON.parse(raw || "{}");
        const data = readJsonSafe();
        data.deployments = Array.isArray(data.deployments) ? data.deployments : [];
        data.deployments.unshift({
          id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          ...payload,
          createdAt: new Date().toISOString(),
        });
        data.deployments = data.deployments.slice(0, 500);
        writeJsonSafe(data);
        send(res, 200, { ok: true });
      } catch (e) {
        send(res, 400, { ok: false, error: "invalid json" });
      }
    });
    return;
  }

  send(res, 404, { ok: false, error: "not found" });
});

server.listen(PORT, () => {
  console.log(`[launchpad-api] listening on http://localhost:${PORT}`);
  console.log(`[launchpad-api] data file: ${DATA_FILE}`);
});

