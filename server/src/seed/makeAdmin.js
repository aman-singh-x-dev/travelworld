import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const email = String(process.argv[2] || '').trim().toLowerCase();

if (!email || !email.includes('@')) {
  console.error('Usage: node src/seed/makeAdmin.js <email>');
  process.exit(1);
}

async function run() {
  const connected = await connectDB();
  if (!connected) {
    process.exitCode = 1;
    return;
  }

  try {
    const user = await User.findOneAndUpdate(
      { email },
      { $set: { role: 'admin' } },
      { new: true }
    ).select('name email role');

    if (!user) {
      console.error(`[Admin] No registered user found for email: ${email}`);
      console.error('[Admin] Register first at /register, then re-run make-admin.');
      process.exitCode = 1;
      return;
    }

    console.log(
      `[Admin] Promoted ${user.name} (${user.email}) to role: ${user.role}`
    );
  } finally {
    await mongoose.disconnect();
  }
}

run();
