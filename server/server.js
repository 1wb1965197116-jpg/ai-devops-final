const express = require("express");
const path = require("path");
const crypto = require("crypto");

require("dotenv").config();
const mongoose = require("./db");
const aiRoutes = require("./routes/ai");
const app = express();
const PORT = Number(process.env.PORT || 10000);

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "../client")));

app.get("/health", (_req, res) => res.status(200).json({
  ok: true,
  service: "ai-devops-final",
  database: mongoose.connection.readyState === 1 ? "connected" : "not_connected",
  automation: "disabled"
}));
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "../client", "index.html")));

function requireAdmin(req, res, next) {
  const expected = process.env.AI_DEVOPS_ADMIN_TOKEN || "";
  const supplied = req.get("authorization") || "";
  const token = supplied.startsWith("Bearer ") ? supplied.slice(7) : "";
  if (expected.length < 32 || !token) {
    return res.status(503).json({ error: "AI_DEVOPS_ADMIN_TOKEN (32+ characters) must be configured before using admin endpoints." });
  }
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Invalid admin token." });
  }
  next();
}

// All DevOps command, task, log, and bridge endpoints are private.
app.use("/ai", requireAdmin, aiRoutes);

// Scheduled automation remains disabled. No cron job is started by default.
console.log("Scheduled automation is disabled. Admin API is token-protected.");

app.listen(PORT, "0.0.0.0", () => {
  console.log("AI DevOps FINAL listening on " + PORT);
});
