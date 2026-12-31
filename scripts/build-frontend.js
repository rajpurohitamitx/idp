// Build the React dashboard and copy it into public/ for the single-origin API deployment.
// A failed frontend build must fail the release build; silently deploying an API-only
// placeholder creates a broken product that looks successful to the hosting provider.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const frontend = path.join(root, 'frontend');
const isWindows = process.platform === 'win32';
const npm = isWindows ? 'npm.cmd' : 'npm';

function run(args) {
  const result = spawnSync(npm, args, {
    cwd: frontend,
    stdio: 'inherit',
    shell: isWindows,
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Frontend command failed (${npm} ${args.join(' ')}) with status ${result.status}`);
  }
}

if (!fs.existsSync(path.join(frontend, 'package.json'))) {
  throw new Error('frontend/package.json is missing; refusing to publish an API-only release.');
}
if (!fs.existsSync(path.join(frontend, 'package-lock.json'))) {
  throw new Error('frontend/package-lock.json is missing; reproducible npm ci is required.');
}

try {
  run(['ci', '--no-audit', '--no-fund']);
  run(['run', 'build:vercel']);
  const dist = path.join(frontend, 'dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    throw new Error('Frontend build completed without dist/index.html.');
  }
  fs.cpSync(dist, path.join(root, 'public'), { recursive: true, force: true });
  console.log('[build-frontend] Dashboard built and copied to public/.');
} catch (error) {
  console.error(`[build-frontend] FAILED: ${error.message}`);
  process.exit(1);
}
