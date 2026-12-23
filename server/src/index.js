import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { autoSeedIfEmpty } from './seed/seedTours.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load single root .env regardless of whether started from repo root or server/.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  const connected = await connectDB();
  if (connected) {
    await autoSeedIfEmpty();
  } else {
    console.warn(
      '[Server] Starting in degraded mode (database disconnected). /api/health will report diagnostics.'
    );
  }

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[API] Travel World server listening on http://localhost:${PORT}`);
  });
}

start();
