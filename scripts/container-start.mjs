import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import "./sites-env.mjs";

await import("./local-database.mjs");

const runtimeKeys = [
  "ADMIN_PASSWORD",
  "ADMIN_SESSION_SECRET",
  "ICECAT_API_TOKEN",
  "ICECAT_CONTENT_TOKEN",
  "OPENAI_API_KEY",
  "VAPI_PRIVATE_API_KEY",
  "VAPI_PUBLIC_KEY",
  "TRUST_SITES_IDENTITY",
];
const vars = runtimeKeys.filter((key) => process.env[key]);
const args = [
  "node_modules/wrangler/bin/wrangler.js", "dev",
  "--config", "dist/server/wrangler.json",
  "--local", "--persist-to", ".wrangler/state",
  "--ip", "0.0.0.0", "--port", "5173", "--inspector-port", "0",
];
if (vars.length) {
  const directory = mkdtempSync(path.join(tmpdir(), "cartlyst-"));
  const envFile = path.join(directory, ".env");
  writeFileSync(envFile, vars.map((key) => key + "=" + JSON.stringify(process.env[key])).join("\n"), { mode: 0o600 });
  args.push("--env-file", envFile);
  process.once("exit", () => rmSync(directory, { recursive: true, force: true }));
}

const child = spawn(process.execPath, args, { stdio: "inherit", env: process.env });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => { process.exitCode = code ?? 1; });
