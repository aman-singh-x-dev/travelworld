import mongoose from 'mongoose';

let lastDbError = null;

/**
 * Maps a raw MongoDB/Atlas connection error into a safe, actionable hint string
 * without exposing credentials or the connection URI.
 */
export function buildDbHint(err) {
  if (!err) return null;
  const msg = String(err.message || err);
  if (/ENOTFOUND|querySrv|ETIMEOUT|ESERVFAIL|ECONNREFUSED/i.test(msg)) {
    return 'Atlas DNS/network unreachable: whitelist 0.0.0.0/0 in Atlas Network Access, or switch to a standard mongodb:// host string if campus/corporate Wi-Fi blocks SRV DNS.';
  }
  if (/auth|AuthenticationFailed|bad auth|URI|unescaped/i.test(msg)) {
    return 'Atlas authentication or URI error: verify username/password and URL-encode special password characters (e.g. @ -> %40, # -> %23).';
  }
  return 'Check MONGO_URI in the root .env file, ensure Atlas Network Access allows 0.0.0.0/0, and verify internet connectivity.';
}

/**
 * Returns live connection status and safe diagnostic metadata for /api/health.
 */
export function getDbStatus() {
  const readyState = mongoose.connection.readyState;
  const stateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const connected = readyState === 1;
  return {
    connected,
    state: stateMap[readyState] || 'unknown',
    hint: connected
      ? null
      : lastDbError || 'MONGO_URI is not configured or Atlas is unreachable.',
  };
}

/**
 * Connects to MongoDB Atlas with IPv4 preference and a 5s server selection timeout.
 * Resolves to true on success, or false after logging actionable hints so the server
 * can stay alive in degraded mode.
 */
export async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri || uri.includes('<username>') || uri.includes('<password>')) {
    lastDbError =
      'MONGO_URI is missing or still contains <username>/<password> placeholders in the root .env file.';
    console.warn(`[DB] ${lastDbError}`);
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      family: 4,
    });
    lastDbError = null;
    console.log('[DB] Connected to MongoDB Atlas');
    return true;
  } catch (err) {
    lastDbError = buildDbHint(err);
    console.error(`[DB] Connection failed: ${err.message}`);
    console.error(`[DB] Hint: ${lastDbError}`);
    console.error(
      '[DB] Checklist: 1) Whitelist 0.0.0.0/0 in Atlas Network Access, 2) URL-encode special characters in password, 3) Try mobile hotspot or standard mongodb:// URI if campus Wi-Fi blocks DNS SRV.'
    );
    return false;
  }
}
