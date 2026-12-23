import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { signToken } from '../src/middleware/auth.js';
import { Booking } from '../src/models/Booking.js';
import { Media } from '../src/models/Media.js';
import { Review } from '../src/models/Review.js';
import { Tour } from '../src/models/Tour.js';
import { User } from '../src/models/User.js';
import { SEEDED_TOURS } from '../src/seed/seedTours.js';

function oid() {
  return new mongoose.Types.ObjectId();
}

function makeQueryMock(result) {
  const q = {
    _result: result,
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(this._result).then(resolve, reject);
    },
  };
  return q;
}

describe('Travel World Backend API & Validation Suite', () => {
  let server;
  let baseUrl;
  let originalReadyStateDescriptor;
  let testReadyState = 1;

  before(async () => {
    process.env.JWT_SECRET = 'test-secret-travel-world';
    originalReadyStateDescriptor = Object.getOwnPropertyDescriptor(
      mongoose.connection,
      'readyState'
    );
    Object.defineProperty(mongoose.connection, 'readyState', {
      configurable: true,
      get: () => testReadyState,
    });

    const app = createApp({
      clientDistPath: path.join(os.tmpdir(), 'nonexistent-dist-tw-test'),
      isDbReady: () => true,
    });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (originalReadyStateDescriptor) {
      Object.defineProperty(
        mongoose.connection,
        'readyState',
        originalReadyStateDescriptor
      );
    }
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    mock.restoreAll();
    testReadyState = 1;
  });

  it('GET /api/health returns 200 when connected and 503 when disconnected without leaking secrets', async () => {
    process.env.MONGO_URI = 'mongodb+srv://secretuser:secretpass@cluster.example.net/db';
    mock.method(Tour, 'countDocuments', async () => 8);

    const okRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.status, 'ok');
    assert.equal(okJson.db.connected, true);
    assert.equal(okJson.storage.provider, 'mongodb-atlas');
    assert.equal(okJson.storage.maxUploadMb, 8);
    assert.equal(okJson.toursCount, 8);
    assert.equal(JSON.stringify(okJson).includes('secretpass'), false);

    testReadyState = 0;
    const degRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(degRes.status, 503);
    const degJson = await degRes.json();
    assert.equal(degJson.status, 'degraded');
    assert.equal(degJson.db.connected, false);
    assert.equal(degJson.toursCount, 0);
    assert.equal(JSON.stringify(degJson).includes('secretpass'), false);
  });

  it('GET /api/media/:id validates ObjectId, handles missing docs, and sets 1-year immutable cache headers', async () => {
    const badRes = await fetch(`${baseUrl}/api/media/not-an-id`);
    assert.equal(badRes.status, 400);

    const missingId = oid();
    mock.method(Media, 'findById', async () => null);
    const missRes = await fetch(`${baseUrl}/api/media/${missingId}`);
    assert.equal(missRes.status, 404);

    mock.restoreAll();
    const validId = oid();
    const payload = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    mock.method(Media, 'findById', async () => ({
      _id: validId,
      data: payload,
      contentType: 'image/png',
      size: payload.length,
    }));

    const hitRes = await fetch(`${baseUrl}/api/media/${validId}`);
    assert.equal(hitRes.status, 200);
    assert.equal(hitRes.headers.get('content-type'), 'image/png');
    assert.equal(
      hitRes.headers.get('cache-control'),
      'public, max-age=31536000, immutable'
    );
    const bytes = Buffer.from(await hitRes.arrayBuffer());
    assert.deepEqual(bytes, payload);
  });

  it('POST /api/auth/register hardcodes role to user and maps duplicate 11000 to 409', async () => {
    let createdPayload;
    mock.method(User, 'create', async (doc) => {
      createdPayload = doc;
      return {
        _id: oid(),
        ...doc,
        avatarUrl: '',
        createdAt: new Date('2026-01-01T00:00:00Z'),
      };
    });

    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Sharma',
        email: 'PRIYA@Example.COM',
        password: 'password123',
        role: 'admin',
      }),
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(createdPayload.role, 'user');
    assert.equal(data.user.role, 'user');
    assert.equal(data.user.email, 'priya@example.com');
    assert.ok(data.token);

    mock.restoreAll();
    mock.method(User, 'create', async () => {
      const err = new Error('E11000 duplicate key error email');
      err.code = 11000;
      err.keyPattern = { email: 1 };
      throw err;
    });
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya',
        email: 'priya@example.com',
        password: 'password123',
      }),
    });
    assert.equal(dupRes.status, 409);
    const dupJson = await dupRes.json();
    assert.equal(dupJson.error, 'Email already registered');
  });

  it('Auth middleware rejects missing, invalid, and stale-user JWTs with 401', async () => {
    const noAuth = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(noAuth.status, 401);

    const badJwt = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer not.a.jwt' },
    });
    assert.equal(badJwt.status, 401);

    const staleToken = signToken({ _id: oid(), role: 'user' });
    mock.method(User, 'findById', () => makeQueryMock(null));
    const staleRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${staleToken}` },
    });
    assert.equal(staleRes.status, 401);

    mock.restoreAll();
    const userId = oid();
    const liveUser = {
      _id: userId,
      name: 'Live Traveler',
      email: 'live@travelworld.com',
      role: 'user',
      avatarUrl: '',
      createdAt: new Date(),
    };
    mock.method(User, 'findById', () => makeQueryMock(liveUser));
    const liveToken = signToken(liveUser);
    const liveRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${liveToken}` },
    });
    assert.equal(liveRes.status, 200);
    const liveJson = await liveRes.json();
    assert.equal(liveJson.user.email, 'live@travelworld.com');
  });

  it('POST /api/auth/login validates password via bcryptjs', async () => {
    const hash = await bcrypt.hash('demo1234', 4);
    mock.method(User, 'findOne', async () => ({
      _id: oid(),
      name: 'Demo',
      email: 'demo@travelworld.com',
      passwordHash: hash,
      role: 'user',
      avatarUrl: '',
      createdAt: new Date(),
    }));

    const badPass = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'demo@travelworld.com', password: 'wrong' }),
    });
    assert.equal(badPass.status, 401);

    const goodPass = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'demo@travelworld.com',
        password: 'demo1234',
      }),
    });
    assert.equal(goodPass.status, 200);
    const json = await goodPass.json();
    assert.ok(json.token);
  });

  it('PATCH /api/auth/avatar uploads valid image to Media, cleans up previous avatarMediaId, and rejects >2MB or invalid MIME', async () => {
    const userId = oid();
    const oldMediaId = oid();
    const newMediaId = oid();
    const userDoc = {
      _id: userId,
      name: 'Aarav',
      email: 'aarav@travelworld.com',
      role: 'user',
      avatarUrl: `/api/media/${oldMediaId}`,
      avatarMediaId: oldMediaId,
      createdAt: new Date(),
    };
    mock.method(User, 'findById', () => makeQueryMock(userDoc));
    mock.method(Media, 'create', async (doc) => ({ _id: newMediaId, ...doc }));
    mock.method(User, 'findByIdAndUpdate', (_id, update) =>
      makeQueryMock({ ...userDoc, ...update })
    );
    let deletedOldId = null;
    mock.method(Media, 'findByIdAndDelete', async (id) => {
      deletedOldId = String(id);
      return { _id: id };
    });

    const token = signToken(userDoc);

    // 1. Valid upload (< 2 MB PNG)
    const okForm = new FormData();
    okForm.append(
      'avatar',
      new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }),
      'avatar.png'
    );
    const okRes = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: okForm,
    });
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.user.avatarUrl, `/api/media/${newMediaId}`);
    assert.equal(deletedOldId, String(oldMediaId));

    // 2. Oversized (> 8 MB) rejected with 400
    const bigForm = new FormData();
    bigForm.append(
      'avatar',
      new Blob([Buffer.alloc(8 * 1024 * 1024 + 10)], { type: 'image/jpeg' }),
      'huge.jpg'
    );
    const bigRes = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: bigForm,
    });
    assert.equal(bigRes.status, 400);
    const bigJson = await bigRes.json();
    assert.match(bigJson.error, /8 MB/);

    // 3. Invalid MIME rejected with 400
    const badMimeForm = new FormData();
    badMimeForm.append(
      'avatar',
      new Blob(['plain text'], { type: 'text/plain' }),
      'note.txt'
    );
    const badMimeRes = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: badMimeForm,
    });
    assert.equal(badMimeRes.status, 400);

    // 4. Non-HTTPS URL rejected with 400
    const httpRes = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ avatarUrl: 'http://example.com/a.jpg' }),
    });
    assert.equal(httpRes.status, 400);
  });

  it('GET /api/tours escapes regex metacharacters safely and applies filters', async () => {
    let capturedFilter;
    mock.method(Tour, 'find', (filter) => {
      capturedFilter = filter;
      return makeQueryMock([]);
    });

    const res = await fetch(
      `${baseUrl}/api/tours?search=${encodeURIComponent('(Ladakh)[*')}&category=Alpine&maxPrice=40000&featured=true&sort=price_asc`
    );
    assert.equal(res.status, 200);
    assert.ok(capturedFilter.$or[0].title instanceof RegExp);
    assert.equal(capturedFilter.$or[0].title.source, '\\(Ladakh\\)\\[\\*');
    assert.equal(capturedFilter.category, 'Alpine');
    assert.deepEqual(capturedFilter.pricePerPerson, { $lte: 40000 });
    assert.equal(capturedFilter.featured, true);
  });

  it('POST /api/tours and DELETE /api/tours/:id enforce admin role, parse FormData JSON, and clean up Media', async () => {
    const regularUser = { _id: oid(), role: 'user' };
    const adminUser = { _id: oid(), role: 'admin' };
    mock.method(User, 'findById', (id) =>
      makeQueryMock(String(id) === String(adminUser._id) ? adminUser : regularUser)
    );

    const userRes = await fetch(`${baseUrl}/api/tours`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${signToken(regularUser)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Test' }),
    });
    assert.equal(userRes.status, 403);

    const mediaId = oid();
    const tourId = oid();
    mock.method(Media, 'create', async (doc) => ({ _id: mediaId, ...doc }));
    let savedTourDoc;
    mock.method(Tour, 'create', async (doc) => {
      savedTourDoc = { _id: tourId, ...doc };
      return savedTourDoc;
    });

    const form = new FormData();
    form.append('title', 'Spiti Winter Trail');
    form.append('destination', 'Spiti, Himachal, India');
    form.append('category', 'Alpine');
    form.append('pricePerPerson', '28000');
    form.append('durationDays', '6');
    form.append('maxGroupSize', '8');
    form.append('summary', 'High-altitude winter valleys.');
    form.append('description', 'Detailed expedition across Spiti.');
    form.append('featured', 'true');
    form.append('highlights', JSON.stringify(['Key Monastery', 'Kibber']));
    form.append(
      'itinerary',
      JSON.stringify([{ day: 1, title: 'Arrive Kaza', details: 'Rest.' }])
    );
    form.append(
      'coverImage',
      new Blob([Buffer.from([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }),
      'spiti.jpg'
    );

    const adminToken = signToken(adminUser);
    const createRes = await fetch(`${baseUrl}/api/tours`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(createRes.status, 201);
    assert.equal(savedTourDoc.pricePerPerson, 28000);
    assert.equal(savedTourDoc.featured, true);
    assert.deepEqual(savedTourDoc.highlights, ['Key Monastery', 'Kibber']);
    assert.equal(savedTourDoc.coverImageUrl, `/api/media/${mediaId}`);

    mock.method(Tour, 'findByIdAndDelete', async () => savedTourDoc);
    let deletedMediaId = null;
    mock.method(Media, 'findByIdAndDelete', async (id) => {
      deletedMediaId = String(id);
      return { _id: id };
    });
    mock.method(Review, 'find', () => makeQueryMock([]));
    mock.method(Review, 'deleteMany', async () => ({ deletedCount: 0 }));

    const delRes = await fetch(`${baseUrl}/api/tours/${tourId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal(deletedMediaId, String(mediaId));
  });

  it('POST /api/bookings validates future UTC date, group size, tourSnapshot, and computes totalPrice server-side', async () => {
    const userId = oid();
    const tourId = oid();
    const userDoc = { _id: userId, role: 'user' };
    const tourDoc = {
      _id: tourId,
      title: 'Ladakh High Passes & Pangong',
      destination: 'Leh & Nubra, Ladakh, India',
      coverImageUrl: 'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2',
      durationDays: 6,
      pricePerPerson: 34500,
      maxGroupSize: 10,
    };

    mock.method(User, 'findById', () => makeQueryMock(userDoc));
    mock.method(Tour, 'findById', async () => tourDoc);

    const token = signToken(userDoc);

    // Past date -> 400
    const pastRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tourId: String(tourId),
        travelDate: '2020-01-15',
        guests: 2,
      }),
    });
    assert.equal(pastRes.status, 400);

    // Exceeds maxGroupSize -> 400
    const futureDate = new Date(Date.now() + 30 * 86400 * 1000)
      .toISOString()
      .slice(0, 10);
    const overRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tourId: String(tourId),
        travelDate: futureDate,
        guests: 12,
      }),
    });
    assert.equal(overRes.status, 400);

    // Valid booking ignores client totalPrice and computes server-side
    mock.method(Booking, 'exists', async () => null);
    mock.method(Booking, 'aggregate', async () => []);
    let createdBooking;
    mock.method(Booking, 'create', async (doc) => {
      createdBooking = { _id: oid(), ...doc };
      return createdBooking;
    });
    const okRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tourId: String(tourId),
        travelDate: futureDate,
        guests: 3,
        totalPrice: 1,
      }),
    });
    assert.equal(okRes.status, 201);
    assert.equal(createdBooking.totalPrice, 34500 * 3);
    assert.equal(createdBooking.tourSnapshot.title, tourDoc.title);
    assert.match(createdBooking.bookingCode, /^TW-[A-F0-9]{6}$/);
  });

  it('PATCH /api/bookings/:id/cancel enforces ownership and confirmed status', async () => {
    const ownerId = oid();
    const otherId = oid();
    const bookingId = oid();
    mock.method(User, 'findById', (id) =>
      makeQueryMock({ _id: id, role: 'user' })
    );

    const bookingDoc = {
      _id: bookingId,
      user: ownerId,
      tour: oid(),
      status: 'confirmed',
      save: async function save() {
        return this;
      },
      populate: async function populate(field) {
        if (field === 'tour') {
          this.tour = {
            _id: this.tour,
            title: 'Ladakh High Passes & Pangong',
            destination: 'Leh & Nubra, Ladakh, India',
            coverImageUrl: 'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2',
            durationDays: 6,
            pricePerPerson: 34500,
          };
        }
        return this;
      },
    };
    mock.method(Booking, 'findById', async () => bookingDoc);

    const otherRes = await fetch(`${baseUrl}/api/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${signToken({ _id: otherId, role: 'user' })}` },
    });
    assert.equal(otherRes.status, 403);

    const ownerToken = signToken({ _id: ownerId, role: 'user' });
    const okRes = await fetch(`${baseUrl}/api/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.booking.status, 'cancelled');
    assert.equal(okJson.booking.tour.title, 'Ladakh High Passes & Pangong');

    const twiceRes = await fetch(`${baseUrl}/api/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(twiceRes.status, 400);
  });

  it('Reviews recalculate ratingAvg and reset to 0 on last-review deletion, mapping duplicate 11000 to 409', async () => {
    const userId = oid();
    const tourId = oid();
    const reviewId = oid();
    const photoMediaId = oid();
    const userDoc = { _id: userId, name: 'Aarav', role: 'user' };

    mock.method(User, 'findById', () => makeQueryMock(userDoc));
    mock.method(Tour, 'findById', async () => ({ _id: tourId }));

    let tourUpdatePayload;
    mock.method(Tour, 'findByIdAndUpdate', async (_id, update) => {
      tourUpdatePayload = update;
      return { _id: tourId, ...update };
    });

    mock.method(Review, 'create', async (doc) => ({
      _id: reviewId,
      ...doc,
      populate: async function populate() {
        return this;
      },
    }));
    mock.method(Review, 'aggregate', async () => [
      { _id: tourId, avg: 4.5, count: 2 },
    ]);

    const token = signToken(userDoc);
    const createRes = await fetch(`${baseUrl}/api/tours/${tourId}/reviews`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ rating: 5, comment: 'Wonderful mountain pace.' }),
    });
    assert.equal(createRes.status, 201);
    assert.deepEqual(tourUpdatePayload, { ratingAvg: 4.5, reviewsCount: 2 });

    // Duplicate review -> 409
    mock.restoreAll();
    mock.method(User, 'findById', () => makeQueryMock(userDoc));
    mock.method(Tour, 'findById', async () => ({ _id: tourId }));
    mock.method(Review, 'create', async () => {
      const err = new Error('E11000 duplicate key error tour_1_user_1');
      err.code = 11000;
      err.keyPattern = { tour: 1, user: 1 };
      throw err;
    });
    const dupRes = await fetch(`${baseUrl}/api/tours/${tourId}/reviews`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ rating: 4, comment: 'Second try' }),
    });
    assert.equal(dupRes.status, 409);
    const dupJson = await dupRes.json();
    assert.equal(dupJson.error, 'You have already reviewed this tour');

    // Delete last review -> ratingAvg: 0, reviewsCount: 0 + Media cleanup
    mock.restoreAll();
    mock.method(User, 'findById', () => makeQueryMock(userDoc));
    mock.method(Review, 'findById', async () => ({
      _id: reviewId,
      tour: tourId,
      user: userId,
      photoMediaId,
    }));
    mock.method(Review, 'findByIdAndDelete', async () => ({ _id: reviewId }));
    let cleanedPhotoId = null;
    mock.method(Media, 'findByIdAndDelete', async (id) => {
      cleanedPhotoId = String(id);
      return { _id: id };
    });
    mock.method(Review, 'aggregate', async () => []);
    mock.method(Tour, 'findByIdAndUpdate', async (_id, update) => {
      tourUpdatePayload = update;
      return { _id: tourId, ...update };
    });

    const delRes = await fetch(`${baseUrl}/api/reviews/${reviewId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal(cleanedPhotoId, String(photoMediaId));
    assert.deepEqual(tourUpdatePayload, { ratingAvg: 0, reviewsCount: 0 });
  });

  it('Global error handler maps CastError to 400 and unknown /api/* routes to 404 JSON', async () => {
    mock.method(Tour, 'find', () => {
      const err = new Error('Cast to ObjectId failed');
      err.name = 'CastError';
      throw err;
    });
    const castRes = await fetch(`${baseUrl}/api/tours`);
    assert.equal(castRes.status, 400);

    const notFoundRes = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
    const notFoundJson = await notFoundRes.json();
    assert.equal(notFoundJson.error, 'API endpoint not found');
  });

  it('Tour schema allows itinerary stops without details', async () => {
    const doc = new Tour({
      title: 'Test Tour',
      destination: 'Leh, India',
      category: 'Alpine',
      pricePerPerson: 15000,
      durationDays: 3,
      maxGroupSize: 8,
      summary: 'Summary line.',
      description: 'Description body.',
      itinerary: [{ day: 1, title: 'Arrival Day' }],
    });
    await doc.validate();
    assert.equal(doc.itinerary[0].details, '');
  });

  it('createApp fails fast with 503 on DB-backed routes when isDbReady() is false while keeping /api/health and 404 active', async () => {
    testReadyState = 0;
    const degradedApp = createApp({
      clientDistPath: path.join(os.tmpdir(), 'nonexistent-dist-tw-test'),
      isDbReady: () => false,
    });
    const degradedServer = await new Promise((resolve) => {
      const srv = degradedApp.listen(0, '127.0.0.1', () => resolve(srv));
    });

    try {
      const addr = degradedServer.address();
      const url = `http://127.0.0.1:${addr.port}`;

      const toursRes = await fetch(`${url}/api/tours`);
      assert.equal(toursRes.status, 503);
      const toursJson = await toursRes.json();
      assert.match(toursJson.message, /Database is not connected yet/);

      const healthRes = await fetch(`${url}/api/health`);
      assert.equal(healthRes.status, 503);
      const healthJson = await healthRes.json();
      assert.equal(healthJson.status, 'degraded');
      assert.equal(healthJson.db.connected, false);

      const unknownRes = await fetch(`${url}/api/unknown-route`);
      assert.equal(unknownRes.status, 404);
    } finally {
      await new Promise((resolve) => degradedServer.close(resolve));
    }
  });

  it('PATCH /api/auth/saved/:tourId toggles tour shortlist and validates tour existence', async () => {
    const userId = oid();
    const tourId = oid();
    const userDoc = {
      _id: userId,
      role: 'user',
      savedTours: [],
      save: async function save() {
        return this;
      },
    };
    mock.method(User, 'findById', () => makeQueryMock(userDoc));
    const token = signToken(userDoc);

    const badRes = await fetch(`${baseUrl}/api/auth/saved/invalid-id`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(badRes.status, 400);

    mock.method(Tour, 'exists', async () => null);
    const missRes = await fetch(`${baseUrl}/api/auth/saved/${tourId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(missRes.status, 404);

    mock.restoreAll();
    mock.method(User, 'findById', () => makeQueryMock(userDoc));
    mock.method(Tour, 'exists', async () => ({ _id: tourId }));

    const addRes = await fetch(`${baseUrl}/api/auth/saved/${tourId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(addRes.status, 200);
    const addJson = await addRes.json();
    assert.deepEqual(addJson.savedTours, [String(tourId)]);

    const remRes = await fetch(`${baseUrl}/api/auth/saved/${tourId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(remRes.status, 200);
    const remJson = await remRes.json();
    assert.deepEqual(remJson.savedTours, []);
  });

  it('PATCH /api/tours/:id enforces admin role, updates fields, and cleans up replaced coverImageMediaId', async () => {
    const regularUser = { _id: oid(), role: 'user' };
    const adminUser = { _id: oid(), role: 'admin' };
    const tourId = oid();
    const oldMediaId = oid();
    const newMediaId = oid();

    mock.method(User, 'findById', (id) =>
      makeQueryMock(String(id) === String(adminUser._id) ? adminUser : regularUser)
    );

    const forbiddenRes = await fetch(`${baseUrl}/api/tours/${tourId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${signToken(regularUser)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ pricePerPerson: 19000 }),
    });
    assert.equal(forbiddenRes.status, 403);

    const existingTour = {
      _id: tourId,
      title: 'Old Title',
      destination: 'Goa, India',
      category: 'Coastal',
      pricePerPerson: 16500,
      durationDays: 4,
      maxGroupSize: 12,
      summary: 'Old summary',
      description: 'Old description',
      coverImageUrl: `/api/media/${oldMediaId}`,
      coverImageMediaId: oldMediaId,
    };
    mock.method(Tour, 'findById', async () => existingTour);
    mock.method(Media, 'create', async (doc) => ({ _id: newMediaId, ...doc }));
    let updatedFields;
    mock.method(Tour, 'findByIdAndUpdate', async (_id, update) => {
      updatedFields = update.$set;
      return { ...existingTour, ...update.$set };
    });
    let deletedOldMediaId = null;
    mock.method(Media, 'findByIdAndDelete', async (id) => {
      deletedOldMediaId = String(id);
      return { _id: id };
    });

    const form = new FormData();
    form.append('title', 'Updated Goa Latitudes');
    form.append('pricePerPerson', '18500');
    form.append(
      'coverImage',
      new Blob([Buffer.from([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }),
      'goa.jpg'
    );

    const okRes = await fetch(`${baseUrl}/api/tours/${tourId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${signToken(adminUser)}` },
      body: form,
    });
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.tour.title, 'Updated Goa Latitudes');
    assert.equal(updatedFields.pricePerPerson, 18500);
    assert.equal(updatedFields.coverImageUrl, `/api/media/${newMediaId}`);
    assert.equal(deletedOldMediaId, String(oldMediaId));
  });

  it('GET /api/tours/:id/availability aggregates remainingSeats and rejects past dates', async () => {
    const tourId = oid();
    mock.method(Tour, 'findById', () => makeQueryMock({ _id: tourId, maxGroupSize: 10 }));

    const noDateRes = await fetch(`${baseUrl}/api/tours/${tourId}/availability`);
    assert.equal(noDateRes.status, 200);
    const noDateJson = await noDateRes.json();
    assert.deepEqual(noDateJson, {
      maxGroupSize: 10,
      bookedGuests: 0,
      remainingSeats: 10,
    });

    const pastRes = await fetch(
      `${baseUrl}/api/tours/${tourId}/availability?date=2020-01-01`
    );
    assert.equal(pastRes.status, 400);

    const futureDate = new Date(Date.now() + 20 * 86400 * 1000)
      .toISOString()
      .slice(0, 10);
    mock.method(Booking, 'aggregate', async () => [{ _id: null, totalGuests: 6 }]);
    const okRes = await fetch(
      `${baseUrl}/api/tours/${tourId}/availability?date=${futureDate}`
    );
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.deepEqual(okJson, {
      maxGroupSize: 10,
      bookedGuests: 6,
      remainingSeats: 4,
    });
  });

  it('POST /api/bookings enforces double-booking 409 and date-slot capacity 409', async () => {
    const userDoc = { _id: oid(), role: 'user' };
    const tourId = oid();
    const tourDoc = {
      _id: tourId,
      title: 'Ladakh High Passes & Pangong',
      destination: 'Leh, India',
      coverImageUrl: 'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2',
      durationDays: 6,
      pricePerPerson: 34500,
      maxGroupSize: 10,
    };
    const futureDate = new Date(Date.now() + 25 * 86400 * 1000)
      .toISOString()
      .slice(0, 10);

    mock.method(User, 'findById', () => makeQueryMock(userDoc));
    mock.method(Tour, 'findById', async () => tourDoc);
    mock.method(Booking, 'exists', async () => ({ _id: oid() }));

    const token = signToken(userDoc);
    const dupRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tourId: String(tourId),
        travelDate: futureDate,
        guests: 2,
      }),
    });
    assert.equal(dupRes.status, 409);
    const dupJson = await dupRes.json();
    assert.match(dupJson.error, /already have a confirmed booking/i);

    mock.restoreAll();
    mock.method(User, 'findById', () => makeQueryMock(userDoc));
    mock.method(Tour, 'findById', async () => tourDoc);
    mock.method(Booking, 'exists', async () => null);
    mock.method(Booking, 'aggregate', async () => [{ _id: null, totalGuests: 8 }]);

    const capRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tourId: String(tourId),
        travelDate: futureDate,
        guests: 4,
      }),
    });
    assert.equal(capRes.status, 409);
    const capJson = await capRes.json();
    assert.equal(capJson.error, 'Only 2 spot(s) remaining for this date');
  });

  it('GET /api/bookings enforces admin role and returns populated bookings ledger', async () => {
    const regularUser = { _id: oid(), role: 'user' };
    const adminUser = { _id: oid(), role: 'admin' };
    mock.method(User, 'findById', (id) =>
      makeQueryMock(String(id) === String(adminUser._id) ? adminUser : regularUser)
    );

    const userRes = await fetch(`${baseUrl}/api/bookings`, {
      headers: { Authorization: `Bearer ${signToken(regularUser)}` },
    });
    assert.equal(userRes.status, 403);

    const sampleLedger = [
      {
        _id: oid(),
        bookingCode: 'TW-ABC123',
        user: { _id: oid(), name: 'Priya', email: 'priya@example.com' },
        tour: { _id: oid(), title: 'Goa Coast & Heritage Latitudes' },
        guests: 2,
        totalPrice: 33000,
        status: 'confirmed',
      },
    ];
    mock.method(Booking, 'find', () => makeQueryMock(sampleLedger));

    const adminRes = await fetch(`${baseUrl}/api/bookings`, {
      headers: { Authorization: `Bearer ${signToken(adminUser)}` },
    });
    assert.equal(adminRes.status, 200);
    const adminJson = await adminRes.json();
    assert.equal(adminJson.bookings.length, 1);
    assert.equal(adminJson.bookings[0].bookingCode, 'TW-ABC123');
  });

  it('Seeder contains all 24 INR tours (16 India, 8 Global, 6 featured, 8 categories, 6 regions) with valid https cover images and zero demo credentials', () => {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const seedSource = fs.readFileSync(
      path.resolve(__dirname, '../src/seed/seedTours.js'),
      'utf8'
    );
    assert.equal(seedSource.includes('demo@travelworld.com'), false);
    assert.equal(seedSource.includes('admin@travelworld.com'), false);
    assert.equal(seedSource.includes('demo1234'), false);
    assert.equal(seedSource.includes('admin1234'), false);

    assert.equal(SEEDED_TOURS.length, 24);
    const featured = SEEDED_TOURS.filter((t) => t.featured);
    assert.equal(featured.length, 6);
    const categories = new Set(SEEDED_TOURS.map((t) => t.category));
    assert.equal(categories.size, 8);
    const regions = new Set(SEEDED_TOURS.map((t) => t.region));
    assert.equal(regions.size, 6);
    const globalCount = SEEDED_TOURS.filter((t) => t.region === 'Global').length;
    assert.equal(globalCount, 8);
    for (const tour of SEEDED_TOURS) {
      assert.ok(tour.pricePerPerson >= 15500);
      assert.ok(tour.coverImageUrl.startsWith('https://'));
      assert.equal(tour.coverImageUrl.includes('plus.unsplash.com'), false);
      assert.ok(tour.bestSeason.length > 0);
      assert.ok(tour.startingPoint.length > 0);
      assert.ok(tour.inclusions.length >= 3);
      assert.ok(tour.highlights.length >= 3);
      assert.equal(tour.itinerary.length, tour.durationDays);
    }
  });

  it('POST /api/media allows admin 8 MB upload and rejects non-admin with 403', async () => {
    const regularUser = { _id: oid(), role: 'user' };
    const adminUser = { _id: oid(), role: 'admin' };
    const mediaId = oid();
    mock.method(User, 'findById', (id) =>
      makeQueryMock(String(id) === String(adminUser._id) ? adminUser : regularUser)
    );
    mock.method(Media, 'create', async (doc) => ({ _id: mediaId, ...doc }));

    const form = new FormData();
    form.append(
      'image',
      new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }),
      'gallery.png'
    );

    const userRes = await fetch(`${baseUrl}/api/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${signToken(regularUser)}` },
      body: form,
    });
    assert.equal(userRes.status, 403);

    const adminForm = new FormData();
    adminForm.append(
      'image',
      new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }),
      'gallery.png'
    );
    const adminRes = await fetch(`${baseUrl}/api/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${signToken(adminUser)}` },
      body: adminForm,
    });
    assert.equal(adminRes.status, 201);
    const json = await adminRes.json();
    assert.equal(json.mediaId, String(mediaId));
    assert.equal(json.url, `/api/media/${mediaId}`);
  });

  it('Auth supports confirmPassword validation, PATCH /profile, PATCH /password, and DELETE /avatar', async () => {
    const mismatchRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Asha',
        email: 'asha@example.com',
        password: 'password123',
        confirmPassword: 'different123',
      }),
    });
    assert.equal(mismatchRes.status, 400);

    const userId = oid();
    const avatarMediaId = oid();
    const currentHash = await bcrypt.hash('oldpass123', 4);
    let savedNewHash = '';
    const fullUserDoc = {
      _id: userId,
      name: 'Asha Nair',
      email: 'asha@example.com',
      role: 'user',
      phone: '',
      homeCity: '',
      avatarUrl: `/api/media/${avatarMediaId}`,
      avatarMediaId,
      passwordHash: currentHash,
      savedTours: [],
      save: async function save() {
        savedNewHash = this.passwordHash;
        return this;
      },
    };
    mock.method(User, 'findById', () => makeQueryMock(fullUserDoc));
    mock.method(User, 'findByIdAndUpdate', (_id, update) =>
      makeQueryMock({ ...fullUserDoc, ...update })
    );
    let deletedAvatarId = null;
    mock.method(Media, 'findByIdAndDelete', async (id) => {
      deletedAvatarId = String(id);
      return { _id: id };
    });

    const token = signToken(fullUserDoc);

    const profileRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Asha Menon',
        phone: '+91 9876543210',
        homeCity: 'Kochi',
      }),
    });
    assert.equal(profileRes.status, 200);
    const profileJson = await profileRes.json();
    assert.equal(profileJson.user.name, 'Asha Menon');
    assert.equal(profileJson.user.phone, '+91 9876543210');
    assert.equal(profileJson.user.homeCity, 'Kochi');

    const badPassRes = await fetch(`${baseUrl}/api/auth/password`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        currentPassword: 'wrongpassword',
        newPassword: 'newpassword123',
      }),
    });
    assert.equal(badPassRes.status, 400);

    const goodPassRes = await fetch(`${baseUrl}/api/auth/password`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        currentPassword: 'oldpass123',
        newPassword: 'newpassword123',
      }),
    });
    assert.equal(goodPassRes.status, 200);
    assert.ok(await bcrypt.compare('newpassword123', savedNewHash));

    const delAvatarRes = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delAvatarRes.status, 200);
    const delAvatarJson = await delAvatarRes.json();
    assert.equal(delAvatarJson.user.avatarUrl, '');
    assert.equal(deletedAvatarId, String(avatarMediaId));
  });

  it('Tours support region/duration filters, GET /summary, relatedTours, and /api/media galleryUrls', async () => {
    let capturedFilter;
    mock.method(Tour, 'find', (filter) => {
      capturedFilter = filter;
      return makeQueryMock([]);
    });

    const filterRes = await fetch(
      `${baseUrl}/api/tours?region=${encodeURIComponent('North & Himalayas')}&duration=5-6d&category=Alpine`
    );
    assert.equal(filterRes.status, 200);
    assert.equal(capturedFilter.region, 'North & Himalayas');
    assert.deepEqual(capturedFilter.durationDays, { $gte: 5, $lte: 6 });
    assert.equal(capturedFilter.category, 'Alpine');

    mock.restoreAll();
    mock.method(Tour, 'countDocuments', async () => 24);
    let aggCalls = 0;
    mock.method(Tour, 'aggregate', async () => {
      aggCalls++;
      return aggCalls === 1
        ? [{ _id: 'North & Himalayas', count: 4 }]
        : [{ _id: 'Alpine', count: 4 }];
    });

    const summaryRes = await fetch(`${baseUrl}/api/tours/summary`);
    assert.equal(summaryRes.status, 200);
    const summaryJson = await summaryRes.json();
    assert.equal(summaryJson.totalTours, 24);
    assert.equal(summaryJson.regions.length, 6);
    assert.equal(summaryJson.categories.length, 8);

    mock.restoreAll();
    const tourId = oid();
    const relatedId = oid();
    mock.method(Tour, 'findById', async () => ({
      _id: tourId,
      title: 'Ladakh High Passes & Pangong',
      category: 'Alpine',
      region: 'North & Himalayas',
    }));
    mock.method(Review, 'find', () => makeQueryMock([]));
    mock.method(Tour, 'find', () =>
      makeQueryMock([{ _id: relatedId, title: 'Spiti Valley & Chandratal High Road' }])
    );

    const detailRes = await fetch(`${baseUrl}/api/tours/${tourId}`);
    assert.equal(detailRes.status, 200);
    const detailJson = await detailRes.json();
    assert.equal(detailJson.relatedTours.length, 1);
    assert.equal(detailJson.relatedTours[0].title, 'Spiti Valley & Chandratal High Road');
  });

  it('Bookings block past-date cancellation and support admin status updates; reviews support photo deletion', async () => {
    const userId = oid();
    const adminId = oid();
    const pastBookingId = oid();
    const reviewId = oid();
    const photoMediaId = oid();

    mock.method(User, 'findById', (id) =>
      makeQueryMock({
        _id: id,
        role: String(id) === String(adminId) ? 'admin' : 'user',
      })
    );

    mock.method(Booking, 'findById', async () => ({
      _id: pastBookingId,
      user: userId,
      status: 'confirmed',
      travelDate: new Date('2020-05-01T00:00:00Z'),
    }));

    const pastCancelRes = await fetch(`${baseUrl}/api/bookings/${pastBookingId}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${signToken({ _id: userId, role: 'user' })}` },
    });
    assert.equal(pastCancelRes.status, 400);
    const pastJson = await pastCancelRes.json();
    assert.match(pastJson.error, /Past departures cannot be cancelled/i);

    mock.restoreAll();
    mock.method(User, 'findById', (id) =>
      makeQueryMock({
        _id: id,
        role: String(id) === String(adminId) ? 'admin' : 'user',
      })
    );
    const adminBookingDoc = {
      _id: pastBookingId,
      user: userId,
      tour: oid(),
      status: 'confirmed',
      save: async function save() {
        return this;
      },
      populate: async function populate() {
        return this;
      },
    };
    mock.method(Booking, 'findById', async () => adminBookingDoc);

    const statusRes = await fetch(`${baseUrl}/api/bookings/${pastBookingId}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${signToken({ _id: adminId, role: 'admin' })}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.booking.status, 'completed');

    mock.restoreAll();
    mock.method(User, 'findById', () => makeQueryMock({ _id: userId, role: 'user' }));
    const reviewDoc = {
      _id: reviewId,
      user: userId,
      photoUrl: `/api/media/${photoMediaId}`,
      photoMediaId,
      save: async function save() {
        return this;
      },
      populate: async function populate() {
        return this;
      },
    };
    mock.method(Review, 'findById', async () => reviewDoc);
    let cleanedReviewMedia = null;
    mock.method(Media, 'findByIdAndDelete', async (id) => {
      cleanedReviewMedia = String(id);
      return { _id: id };
    });

    const delPhotoRes = await fetch(`${baseUrl}/api/reviews/${reviewId}/photo`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${signToken({ _id: userId, role: 'user' })}` },
    });
    assert.equal(delPhotoRes.status, 200);
    const delPhotoJson = await delPhotoRes.json();
    assert.equal(delPhotoJson.review.photoUrl, '');
    assert.equal(cleanedReviewMedia, String(photoMediaId));
  });

  it('Admin routes return stats/users/reviews and enforce self-demotion and last-admin guards', async () => {
    const adminId = oid();
    const otherUserId = oid();
    const regularUser = { _id: otherUserId, role: 'user' };
    const adminUser = { _id: adminId, role: 'admin' };

    mock.method(User, 'findById', (id) =>
      makeQueryMock(String(id) === String(adminId) ? adminUser : regularUser)
    );

    const forbiddenStats = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${signToken(regularUser)}` },
    });
    assert.equal(forbiddenStats.status, 403);

    mock.method(Tour, 'countDocuments', async () => 24);
    let bookingAggCall = 0;
    mock.method(Booking, 'aggregate', async () => {
      bookingAggCall++;
      if (bookingAggCall === 1) {
        return [{ _id: 'confirmed', count: 2, revenue: 69000 }];
      }
      return [{ bookedGuests: 4, maxGroupSize: 10 }];
    });
    mock.method(Media, 'aggregate', async () => [
      { _id: null, totalBytes: 1048576, count: 1 },
    ]);
    mock.method(Booking, 'find', () => makeQueryMock([]));

    const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${signToken(adminUser)}` },
    });
    assert.equal(statsRes.status, 200);
    const statsJson = await statsRes.json();
    assert.equal(statsJson.revenueInr, 69000);
    assert.equal(statsJson.seatOccupancyPct, 40);
    assert.equal(statsJson.storage.mediaMb, 1);
    assert.equal(statsJson.storage.atlasQuotaMb, 512);

    // Self-role change blocked
    const selfRes = await fetch(`${baseUrl}/api/admin/users/${adminId}/role`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${signToken(adminUser)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'user' }),
    });
    assert.equal(selfRes.status, 400);

    // Last-admin demotion blocked
    mock.restoreAll();
    const targetAdmin = {
      _id: otherUserId,
      role: 'admin',
      save: async function save() {
        return this;
      },
    };
    mock.method(User, 'findById', (id) =>
      makeQueryMock(String(id) === String(adminId) ? adminUser : targetAdmin)
    );
    mock.method(User, 'countDocuments', async () => 1);
    const lastAdminRes = await fetch(`${baseUrl}/api/admin/users/${otherUserId}/role`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${signToken(adminUser)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'user' }),
    });
    assert.equal(lastAdminRes.status, 400);
    const lastAdminJson = await lastAdminRes.json();
    assert.match(lastAdminJson.error, /last remaining admin/i);
  });
});
