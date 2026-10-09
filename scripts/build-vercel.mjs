import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Use the genuine Next.js compiler so Vercel receives .next/routes-manifest.json.
// Keep the separate Vinext/Cloudflare build available through npm run build.
const cli = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url));
const result = spawnSync(process.execPath, [cli, 'build'], {
  stdio: 'inherit',
  env: { ...process.env, CARTLYST_TARGET: 'vercel', NEXT_TELEMETRY_DISABLED: '1' },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

