const express = require("express");
const router = express.Router();
const mongoose = require("../db");
const Task = require("../models/Task");
const Log = require("../models/Log");
const { runAICommand } = require("../core/orchestrator");

let latestBridgeCommand = null;

router.post("/command", async (req, res) => {
  const command = typeof req.body?.command === "string" ? req.body.command.trim() : "";
  if (!command) return res.status(400).json({ error: "A command is required." });
  if (command.length > 2000) return res.status(413).json({ error: "Command is too long." });

  // Secrets must be managed in Render's encrypted environment settings, not in an in-memory vault.
  if (/store token|clear tokens/i.test(command)) {
    return res.status(400).json({ error: "Token storage is disabled. Use encrypted Render environment variables." });
  }

  try {
    const result = await runAICommand(command);
    await Log.create({ message: JSON.stringify({ command, result }) }).catch(() => {});
    res.json({ result });
  } catch (error) {
    console.error("DevOps command failed:", error.message);
    res.status(502).json({ error: "Command execution failed." });
  }
});

// Automatic execution is intentionally disabled. Use a reviewed command instead.
router.post("/run", (_req, res) => res.status(403).json({ error: "Unattended execution is disabled." }));

router.get("/tasks", async (_req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "Database is not connected." });
  try { res.json(await Task.find().limit(100)); }
  catch { res.status(500).json({ error: "Unable to load tasks." }); }
});

router.get("/logs", async (_req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "Database is not connected." });
  try { res.json(await Log.find().sort({ time: -1 }).limit(50)); }
  catch { res.status(500).json({ error: "Unable to load logs." }); }
});

router.post("/bridge/send", (req, res) => {
  latestBridgeCommand = req.body && typeof req.body === "object" ? req.body : null;
  res.json({ status: "sent" });
});

router.get("/bridge", (_req, res) => res.json(latestBridgeCommand || {}));

module.exports = router;
