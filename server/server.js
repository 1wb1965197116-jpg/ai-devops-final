const express = require("express");
const path = require("path");

require("dotenv").config();
require("./db");

const aiRoutes = require("./routes/ai");
const app = express();
const PORT = Number(process.env.PORT || 10000);

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "../client")));

app.get("/health", (_req, res) => res.status(200).json({ ok: true, service: "ai-devops-final" }));
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "../client", "index.html")));
app.use("/ai", aiRoutes);

// Automation is disabled unless the owner explicitly enables it in the host environment.
if (process.env.ENABLE_AUTOMATION === "true") {
  const cron = require("node-cron");
  const { runAI } = require("./core/orchestrator");
  cron.schedule("*/5 * * * *", async () => {
    try {
      console.log("Scheduled AI DevOps run started");
      await runAI();
    } catch (error) {
      console.error("Scheduled AI DevOps run failed:", error.message);
    }
  });
} else {
  console.log("Scheduled automation is disabled. Set ENABLE_AUTOMATION=true only after reviewing the actions.");
}

app.listen(PORT, "0.0.0.0", () => {
  console.log("AI DevOps FINAL listening on " + PORT);
});
