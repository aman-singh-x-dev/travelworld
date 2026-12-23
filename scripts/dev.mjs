import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const children = [];
let shuttingDown = false;

function pipeWithPrefix(stream, prefix, target) {
  let buffer = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      target.write(`${prefix} ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      target.write(`${prefix} ${buffer}\n`);
      buffer = '';
    }
  });
}

function killChildTree(child) {
  if (!child || child.exitCode !== null || child.killed) return;
  if (isWin && child.pid) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
  } else {
    child.kill('SIGTERM');
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    killChildTree(child);
  }
  process.exit(exitCode);
}

function startProcess(label, command, args, cwd, useShell = false) {
  const child = spawn(command, args, {
    cwd,
    shell: useShell,
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  pipeWithPrefix(child.stdout, label, process.stdout);
  pipeWithPrefix(child.stderr, label, process.stderr);

  child.on('error', (err) => {
    console.error(`${label} Failed to start:`, err.message);
    shutdown(1);
  });

  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.log(`${label} Exited (${signal || `code ${code ?? 0}`})`);
      shutdown(code ?? 0);
    }
  });

  children.push(child);
  return child;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

startProcess('[API]', process.execPath, ['--watch', 'src/index.js'], path.join(rootDir, 'server'), false);
startProcess('[WEB]', npmCmd, ['run', 'dev'], path.join(rootDir, 'client'), isWin);
