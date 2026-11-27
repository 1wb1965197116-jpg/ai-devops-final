// Commands are intentionally limited to explicit, admin-authenticated actions.
function splitSteps(command) {
  return command.split(/then|and/i).map(step => step.trim()).filter(Boolean);
}

function classifyStep(step) {
  const lower = step.toLowerCase();
  if (/\bdeploy\b/.test(lower)) return { action: "deploy_render" };
  if (/\bpush\b/.test(lower)) return { action: "push_github" };
  if (lower.includes("update env")) {
    const match = step.match(/([A-Z][A-Z0-9_]*)\s*=\s*(.+)/);
    if (match) return { action: "update_env", key: match[1], value: match[2].trim() };
    return { action: "update_env" };
  }
  return { action: "unknown", raw: step };
}

async function deployRender() {
  const key = process.env.RENDER_API_KEY;
  const serviceId = process.env.RENDER_SERVICE_ID;
  if (!key || !serviceId) return { error: "RENDER_API_KEY and RENDER_SERVICE_ID are required." };
  const response = await fetch(`https://api.render.com/v1/services/${encodeURIComponent(serviceId)}/deploys`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }
  });
  if (!response.ok) return { error: `Render rejected the deployment request (HTTP ${response.status}).` };
  return { status: "deploy_triggered" };
}

async function updateEnv(key, value) {
  const apiKey = process.env.RENDER_API_KEY;
  const serviceId = process.env.RENDER_SERVICE_ID;
  if (!apiKey || !serviceId) return { error: "RENDER_API_KEY and RENDER_SERVICE_ID are required." };
  if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(key) || !value || value.length > 4000) {
    return { error: "Invalid environment variable name or value." };
  }
  const response = await fetch(`https://api.render.com/v1/services/${encodeURIComponent(serviceId)}/env-vars`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify([{ key, value }])
  });
  if (!response.ok) return { error: `Render rejected the environment update (HTTP ${response.status}).` };
  return { status: "env_updated", key };
}

async function executeStep(step) {
  if (step.action === "deploy_render") return deployRender();
  if (step.action === "update_env") {
    if (!step.key || !step.value) return { error: "An explicit KEY=value is required." };
    return updateEnv(step.key, step.value);
  }
  if (step.action === "push_github") return { error: "GitHub push is not implemented in this repository." };
  return { error: "Unsupported command.", step: step.raw };
}

async function runAICommand(command) {
  const results = [];
  for (const step of splitSteps(command)) {
    const result = await executeStep(classifyStep(step));
    results.push({ step, result });
  }
  return { workflow: results };
}

module.exports = { runAICommand };
