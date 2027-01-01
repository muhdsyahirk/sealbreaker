// Runs Wrangler with its logs kept inside this project folder (not in your user profile).
// Usage: npm run server:dev   (test on this computer)   |   npm run server:deploy   (put it online)
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const env = { ...process.env, WRANGLER_LOG_PATH: root + '.wrangler/logs', WRANGLER_SEND_METRICS: 'false' };
const bin = root + 'node_modules/wrangler/bin/wrangler.js';
const args = [bin, ...process.argv.slice(2), '--config', root + 'server/wrangler.jsonc'];
spawn(process.execPath, args, { stdio: 'inherit', env, cwd: root }).on('exit', c => process.exit(c ?? 0));
