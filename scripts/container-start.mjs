import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import "./sites-env.mjs";
import { startGateway } from "./container-gateway.mjs";

const railway = Boolean(process.env.RAILWAY_ENVIRONMENT_ID);
const password = process.env.CARTLYST_ACCESS_PASSWORD;
if ((railway || password) && (!password || password.length < 16)) {
  throw new Error("Set CARTLYST_ACCESS_PASSWORD to at least 16 characters for private hosting.");
}
const port = Number(process.env.PORT || 5173);
if (!Number.isInteger(port) || port < 1 || port > 65535 || port === 5199) {
  throw new Error("Invalid Cartlyst gateway port.");
}
process.env.CARTLYST_PUBLIC_ORIGIN ||= process.env.RAILWAY_PUBLIC_DOMAIN ? "https://"+process.env.RAILWAY_PUBLIC_DOMAIN : "";
const workerPort = 5199;

await import("./local-database.mjs");

const runtimeKeys = [
  "ADMIN_PASSWORD",
  "ADMIN_PASSWORD_HASH",
  "ADMIN_SESSION_SECRET",
  "ICECAT_API_TOKEN",
  "ICECAT_CONTENT_TOKEN",
  "OPENAI_API_KEY",
  "VAPI_PRIVATE_API_KEY",
  "VAPI_PUBLIC_KEY",
  "CARTLYST_PUBLIC_ORIGIN",
];
const vars = runtimeKeys.filter((key) => process.env[key]);
const args = [
  "node_modules/wrangler/bin/wrangler.js", "dev",
  "--config", "dist/server/wrangler.json",
  "--local", "--persist-to", ".wrangler/state",
  "--ip", "127.0.0.1", "--port", String(workerPort), "--inspector-port", "0",
];
if (vars.length) {
  const directory = mkdtempSync(path.join(tmpdir(), "cartlyst-"));
  const envFile = path.join(directory, ".env");
  writeFileSync(envFile, vars.map((key) => key + "=" + JSON.stringify(process.env[key])).join("\n"), { mode: 0o600 });
  args.push("--env-file", envFile);
  process.once("exit", () => rmSync(directory, { recursive: true, force: true }));
}

const child = spawn(process.execPath, args, { stdio: "inherit", env: process.env });
const gateway = startGateway({port,workerPort,password});
gateway.on("error", () => { child.kill(); process.exitCode = 1; });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("error", (error) => {
  console.error(error.message);
  gateway.close();
  process.exitCode = 1;
});
child.on("exit", (code) => { gateway.close(); process.exitCode = code ?? 1; });
