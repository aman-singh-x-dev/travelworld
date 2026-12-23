import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDB } from '../config/db.js';
import { Media } from '../models/Media.js';
import { Tour } from '../models/Tour.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ITERATIONS = 15;
const ATLAS_M0_LIMIT_BYTES = 512 * 1024 * 1024;

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.ceil((p / 100) * sorted.length) - 1
  );
  return sorted[idx];
}

function formatMs(val) {
  return `${val.toFixed(1)} ms`;
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

async function timeEndpoint(label, url) {
  // Warmup request (not counted) to prime connection/cache.
  await fetch(url);
  const samples = [];
  let status = 0;

  for (let i = 0; i < ITERATIONS; i++) {
    const t0 = performance.now();
    const res = await fetch(url);
    await res.arrayBuffer();
    const dt = performance.now() - t0;
    status = res.status;
    samples.push(dt);
  }

  samples.sort((a, b) => a - b);
  return {
    label,
    status,
    min: samples[0],
    p50: percentile(samples, 50),
    p95: percentile(samples, 95),
    max: samples[samples.length - 1],
  };
}

function collectBundleMetrics(distDir) {
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(assetsDir)) return [];

  const files = fs
    .readdirSync(assetsDir)
    .filter((f) => f.endsWith('.js') || f.endsWith('.css'));

  return files.map((file) => {
    const full = path.join(assetsDir, file);
    const buf = fs.readFileSync(full);
    const gz = zlib.gzipSync(buf);
    return {
      file,
      rawBytes: buf.length,
      gzipBytes: gz.length,
    };
  });
}

async function run() {
  dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

  const connected = await connectDB();
  if (!connected) {
    console.error('[Benchmark] Cannot run without MongoDB Atlas connection.');
    process.exitCode = 1;
    return;
  }

  const app = createApp();
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });

  let tempMediaId = null;

  try {
    const addr = server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const sampleTour = await Tour.findOne().select('_id title');
    if (!sampleTour) {
      console.error('[Benchmark] No tours in database. Run npm run seed first.');
      process.exitCode = 1;
      return;
    }

    let mediaDoc = await Media.findOne().select('_id size');
    if (!mediaDoc) {
      // Minimal 1x1 valid PNG buffer (67 bytes) cleaned up in finally.
      const tinyPng = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64'
      );
      mediaDoc = await Media.create({
        data: tinyPng,
        contentType: 'image/png',
        size: tinyPng.length,
      });
      tempMediaId = mediaDoc._id;
    }

    const futureDate = new Date(Date.now() + 14 * 86400 * 1000)
      .toISOString()
      .slice(0, 10);

    const endpoints = [
      ['GET /api/health', `${baseUrl}/api/health`],
      ['GET /api/tours', `${baseUrl}/api/tours`],
      [
        'GET /api/tours?search=Ladakh&category=Alpine',
        `${baseUrl}/api/tours?search=Ladakh&category=Alpine`,
      ],
      [
        'GET /api/tours/:id/availability',
        `${baseUrl}/api/tours/${sampleTour._id}/availability?date=${futureDate}`,
      ],
      ['GET /api/media/:id', `${baseUrl}/api/media/${mediaDoc._id}`],
    ];

    const latencyRows = [];
    for (const [label, url] of endpoints) {
      latencyRows.push(await timeEndpoint(label, url));
    }

    const dbStats = await mongoose.connection.db.stats();
    const mediaStats = await Media.aggregate([
      {
        $group: {
          _id: null,
          totalBytes: { $sum: '$size' },
          count: { $sum: 1 },
        },
      },
    ]);
    const mediaBytes = mediaStats[0]?.totalBytes || 0;
    const mediaCount = mediaStats[0]?.count || 0;
    const quotaPct = ((dbStats.storageSize / ATLAS_M0_LIMIT_BYTES) * 100).toFixed(
      3
    );

    const distDir = path.resolve(__dirname, '../../../client/dist');
    const bundleRows = collectBundleMetrics(distDir);

    console.log('\n### 1. API Endpoint Latency (15 iterations, warm pool)\n');
    console.log('| Endpoint | HTTP | Min | p50 | p95 | Max |');
    console.log('| :--- | :---: | :---: | :---: | :---: | :---: |');
    for (const r of latencyRows) {
      console.log(
        `| \`${r.label}\` | ${r.status} | ${formatMs(r.min)} | ${formatMs(r.p50)} | ${formatMs(r.p95)} | ${formatMs(r.max)} |`
      );
    }

    console.log('\n### 2. MongoDB Atlas Storage & Media Footprint\n');
    console.log('| Metric | Value |');
    console.log('| :--- | :--- |');
    console.log(`| Total Objects | ${dbStats.objects ?? 0} |`);
    console.log(`| Logical Data Size | ${formatKb(dbStats.dataSize ?? 0)} |`);
    console.log(`| Atlas Storage Size | ${formatKb(dbStats.storageSize ?? 0)} |`);
    console.log(
      `| Atlas M0 512 MB Quota Used | ${quotaPct}% |`
    );
    console.log(
      `| Media Binary Docs | ${mediaCount} doc(s), ${formatKb(mediaBytes)} |`
    );

    console.log('\n### 3. Production Frontend Bundle (`client/dist/assets`)\n');
    if (bundleRows.length === 0) {
      console.log('_`client/dist` not found. Run `npm run build` first._');
    } else {
      console.log('| Asset | Raw Size | Gzip Size |');
      console.log('| :--- | :---: | :---: |');
      for (const b of bundleRows) {
        console.log(
          `| \`${b.file}\` | ${formatKb(b.rawBytes)} | ${formatKb(b.gzipBytes)} |`
        );
      }
    }
    console.log('');
  } finally {
    if (tempMediaId) {
      await Media.findByIdAndDelete(tempMediaId).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
}

run();
