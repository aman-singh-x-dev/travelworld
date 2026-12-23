import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const envExamplePath = path.join(rootDir, '.env.example');

function checkNodeVersion() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 18 || (major === 18 && minor < 18)) {
    console.error(
      `[setup] Node.js >= 18.18.0 is required (found ${process.versions.node}). Download LTS from https://nodejs.org/`
    );
    process.exit(1);
  }
  console.log(`[setup] Node.js ${process.versions.node} OK`);
}

function ensureEnvFile() {
  if (!fs.existsSync(envPath)) {
    if (!fs.existsSync(envExamplePath)) {
      console.error('[setup] Missing .env.example in project root.');
      process.exit(1);
    }
    fs.copyFileSync(envExamplePath, envPath);
    console.log('[setup] Created .env from .env.example');
  } else {
    console.log('[setup] Found existing .env');
  }

  const raw = fs.readFileSync(envPath, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);

  let hasSecretLine = false;
  let updated = false;

  const nextLines = lines.map((line) => {
    if (/^\s*JWT_SECRET\s*=/.test(line)) {
      hasSecretLine = true;
      const value = line.split('=').slice(1).join('=').trim();
      if (!value) {
        updated = true;
        return `JWT_SECRET=${crypto.randomBytes(32).toString('hex')}`;
      }
    }
    return line;
  });

  if (!hasSecretLine) {
    updated = true;
    nextLines.push(`JWT_SECRET=${crypto.randomBytes(32).toString('hex')}`);
  }

  if (updated) {
    fs.writeFileSync(envPath, nextLines.join(eol), 'utf8');
    console.log('[setup] Generated 64-char hex JWT_SECRET in .env');
  }

  return fs.readFileSync(envPath, 'utf8');
}

function resolveNpmRunner() {
  const nodeDir = path.dirname(process.execPath);
  const currentPath = process.env.PATH || '';
  if (!currentPath.toLowerCase().startsWith(nodeDir.toLowerCase())) {
    process.env.PATH = `${nodeDir}${path.delimiter}${currentPath}`;
  }

  // Invoke bundled npm-cli.js directly via node.exe so shadowed npm\bin\npm.cmd entries on Windows PATH never break setup.
  const bundledNpmCli = path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js');
  if (fs.existsSync(bundledNpmCli)) {
    return { cmd: process.execPath, prefixArgs: [bundledNpmCli], shell: false };
  }

  return {
    cmd: process.platform === 'win32' ? 'npm.cmd' : 'npm',
    prefixArgs: [],
    shell: process.platform === 'win32',
  };
}

function installWorkspace(name) {
  const cwd = path.join(rootDir, name);
  if (!fs.existsSync(path.join(cwd, 'package.json'))) {
    console.error(`[setup] Missing ${name}/package.json`);
    process.exit(1);
  }

  console.log(`[setup] Installing ${name}/ dependencies...`);
  const runner = resolveNpmRunner();
  const result = spawnSync(
    runner.cmd,
    [...runner.prefixArgs, 'install', '--no-audit', '--no-fund'],
    {
      cwd,
      stdio: 'inherit',
      shell: runner.shell,
    }
  );

  if (result.error) {
    console.error(`[setup] Failed to run npm install in ${name}/:`, result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`[setup] npm install in ${name}/ exited with code ${result.status}`);
    process.exit(result.status ?? 1);
  }
}

checkNodeVersion();
const envContent = ensureEnvFile();
installWorkspace('server');
installWorkspace('client');

console.log('\n[setup] Setup complete.');
if (envContent.includes('<username>') || envContent.includes('<password>')) {
  console.log('[setup] Next: paste your MongoDB Atlas M0 connection string into MONGO_URI in .env');
}
console.log('[setup] Run "npm run build && npm start" (or double-click start.bat) or "npm run dev".');
