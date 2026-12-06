import "dotenv/config";

import { run } from "probot";
import { createApp } from "./app.js";
import { loadApprovalConfig, type ApprovalConfig } from "./config.js";

// Probot silently falls back to the webhook secret "development" when
// WEBHOOK_SECRET is missing. Anyone who knows that default could then send
// forged events that the bot accepts. In production the bot must refuse to
// start instead.
if (process.env.NODE_ENV === "production") {
  const secret = process.env.WEBHOOK_SECRET;

  if (!secret?.trim() || secret.trim() === "development") {
    console.error("WEBHOOK_SECRET must be set to a secret value in production. Exiting.");
    process.exit(1);
  }
}

// Validate configuration before starting the webhook server.
let config: ApprovalConfig;

try {
  config = loadApprovalConfig();
} catch (error) {
  const message = error instanceof Error ? error.message : "Unknown configuration error";

  console.error(`Invalid configuration: ${message} Exiting.`);
  process.exit(1);
}

const server = await run(createApp(config));

// Probot only stops cleanly on SIGINT (Ctrl+C). `docker stop` and Kubernetes
// send SIGTERM, and Node running as PID 1 in a container ignores it unless a
// handler exists. Without this, a stop waits 10 seconds and then kills the
// process in the middle of a request.
process.once("SIGTERM", async () => {
  console.info("Received SIGTERM, stopping server...");

  try {
    await server.stop();
    console.info("Server stopped");
    process.exit(0);
  } catch (error) {
    console.error({ err: error }, "Error while stopping server");
    process.exit(1);
  }
});
