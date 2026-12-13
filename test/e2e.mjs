import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
const dir = mkdtempSync(tmpdir() + "/pass-browser-");
const password = randomBytes(16).toString("hex");
const server = spawn(process.execPath, ["--import", "tsx", "server/main.ts"], {
  env: {
    ...process.env,
    DB_FILE: dir + "/test.db",
    ADMIN_EMAIL: "admin@passline.local",
    ADMIN_PASSWORD: password,
    SEED: "1",
    PORT: "0",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  const [output] = await once(server.stdout, "data", {
    signal: AbortSignal.timeout(10000),
  });
  const port = output.toString().match(/ready (\d+)/)?.[1];
  if (!port) throw Error("Test server failed to start");
  process.env.BASE_URL = "http://127.0.0.1:" + port;
  process.env.ADMIN_PASSWORD = password;
  await import("./browser.mjs");
} finally {
  server.kill();
  if (server.exitCode === null && server.signalCode === null)
    await once(server, "exit");
  rmSync(dir, { recursive: true });
}
