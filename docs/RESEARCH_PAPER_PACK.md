# Travel World — Research Paper Technical & Architecture Pack

## 1. System Overview

**Travel World (v2.0)** is a full-stack MERN (`MongoDB`, `Express.js`, `React.js`, `Node.js`) travel discovery, comparison, booking, and operations platform engineered around a **single-cloud-account deployment model**. Instead of splitting structured database records and binary media across separate cloud vendors, the system stores 24 curated destinations (across 8 categories and 6 regions), bookings, reviews, user profiles, and lossless uploaded image buffers (up to **8 MB**) inside a single free **MongoDB Atlas M0** cluster (512 MB tier), while keeping client-PC execution free of native C++ addons (`node-gyp`), local database daemons, and heavy client-side animation runtimes.

---

## 2. System Architecture & Single-Cloud Media Flow

```mermaid
flowchart LR
    Browser["Client Browser (React 18 + Vite)"] -->|"REST /api/* (Dev Proxy :5173 or Prod :5000)"| API["Express 4 API Server (7 Pure-JS Deps)"]
    Browser -->|"GET /api/media/:id (1y Immutable Cache) or HTTPS URLs"| API
    API -->|"Multipart <= 8 MB (Multer memoryStorage)"| MediaRoute["Media Store Handler"]
    MediaRoute -->|"Lossless Buffer + MIME (BSON)"| Atlas["MongoDB Atlas M0 (Collections + Media)"]
    API -->|"Mongoose ODM (TLS, IPv4 family: 4)"| Atlas
    API -->|"Static Assets + SPA Fallback"| Dist["client/dist Production Bundle"]
```

### Request & Media Lifecycle
1. **Unified Serving:** In production (`npm start`), a single Node/Express process serves `/api/*` endpoints alongside the static `client/dist` bundle and an SPA fallback (`index.html`).
2. **Lossless Disk-Free Binary Uploads:** `multer.memoryStorage()` buffers validated `JPG`, `PNG`, and `WebP` payloads (strictly `<= 8 MB`) byte-for-byte in RAM without destructive compression, persists them as `Media` documents in MongoDB Atlas, and exposes immutable HTTP delivery at `GET /api/media/:id` (`Cache-Control: public, max-age=31536000, immutable`).
3. **Resilient Degraded Mode:** If MongoDB Atlas is unreachable at startup, Express binds to `PORT` in degraded mode—exposing diagnostics at `GET /api/health` (`503`, reporting `maxUploadMb: 8`) and failing fast (`503` in milliseconds) on all API data routes (`/api/auth`, `/api/tours`, `/api/bookings`, `/api/reviews`, `/api/media`, `/api/admin`) rather than blocking requests on Mongoose's 10-second buffering timeout.

---

## 3. Database Entity-Relationship Schema

```mermaid
erDiagram
    USER ||--o{ BOOKING : places
    USER ||--o{ REVIEW : writes
    USER }o--o{ TOUR : shortlists
    USER }o--o| MEDIA : avatar
    TOUR ||--o{ BOOKING : receives
    TOUR ||--o{ REVIEW : collects
    TOUR }o--o| MEDIA : cover
    TOUR }o--o{ MEDIA : gallery
    REVIEW }o--o| MEDIA : photo

    USER {
        ObjectId _id
        string name
        string email
        string passwordHash
        string role
        string phone
        string homeCity
        string avatarUrl
        ObjectId avatarMediaId
        ObjectIdArray savedTours
        date createdAt
    }
    TOUR {
        ObjectId _id
        string title
        string destination
        string region
        string category
        number pricePerPerson
        number durationDays
        number maxGroupSize
        string bestSeason
        string startingPoint
        string summary
        string description
        stringArray highlights
        stringArray inclusions
        objectArray itinerary
        boolean featured
        string coverImageUrl
        ObjectId coverImageMediaId
        stringArray galleryUrls
        ObjectIdArray galleryMediaIds
        number ratingAvg
        number reviewsCount
        date createdAt
    }
    BOOKING {
        ObjectId _id
        string bookingCode
        ObjectId user
        ObjectId tour
        object tourSnapshot
        date travelDate
        number guests
        number totalPrice
        string contactPhone
        string specialRequests
        string status
        date createdAt
    }
    REVIEW {
        ObjectId _id
        ObjectId tour
        ObjectId user
        number rating
        string comment
        string photoUrl
        ObjectId photoMediaId
        date createdAt
    }
    MEDIA {
        ObjectId _id
        buffer data
        string contentType
        number size
        date createdAt
    }
```

---

## 4. Key Engineering Contributions

### 4.1 Single-Cloud Atlas `Media` Storage vs. Dual-Vendor CDN Trade-offs
* **Operational Simplicity:** Traditional MERN deployments require provisioning two separate cloud accounts (database + object/image CDN) and managing multiple API secrets. Storing uploaded images (`<= 8 MB`) in MongoDB's `media` collection eliminates secondary credentials, CORS signing, and local filesystem temp files.
* **Lossless Fidelity & Quota Cleanup:** Files `<= 8 MB` pass through byte-for-byte untouched—preserving crisp photography well inside MongoDB's `16 MB` BSON document limit—with an optional client-side `2400px` high-DPI resize offered only when a file exceeds `8 MB`. Replacing or removing an avatar (`DELETE /api/auth/avatar`), replacing/deleting a tour cover or gallery media (`galleryMediaIds`), or deleting a review/review photo (`DELETE /api/reviews/:id/photo`) triggers `deleteMediaSafely(mediaId)` to prevent orphaned binary blobs inside Atlas M0's `512 MB` free tier, while `Cache-Control: public, max-age=31536000, immutable` offloads repeat image reads to browser caches.
* **Trade-off Boundary:** Best suited for academic, prototype, and boutique catalog workloads (`<= 512 MB`); high-volume multi-gigabyte media workloads can swap `/api/media/:id` behind an object-storage URL without changing frontend rendering contracts.

### 4.2 Date-Slot Capacity Aggregation & Double-Booking Prevention
* **Live Availability (`GET /api/tours/:id/availability?date=YYYY-MM-DD`):** Aggregates confirmed guest seats for a specific `{ tour, travelDate, status: 'confirmed' }` pair and returns `{ maxGroupSize, bookedGuests, remainingSeats }`.
* **Transactional Integrity Guards (`POST /api/bookings` & `PATCH /api/bookings/:id/cancel`):**
  1. **Double-Booking Guard:** Queries `Booking.exists({ user, tour, travelDate, status: 'confirmed' })` and rejects duplicate reservations on the same date with `409 Conflict`.
  2. **Capacity Guard:** Aggregates confirmed guests for that departure date and rejects bookings where `bookedGuests + guests > tour.maxGroupSize` with `409 Conflict`.
  3. **Past-Date Cancellation Guard:** Blocks user cancellations once `travelDate < today` (or when status is `completed`/`cancelled`) with `400 Bad Request`.

### 4.3 Server-Side INR Integrity, Role Guards & Regex Protections
* **Pricing & Receipt Immutability:** `totalPrice` is always calculated server-side (`tour.pricePerPerson * guests`) in INR (`₹`), ignoring client totals. Bookings persist an immutable `tourSnapshot` (`title`, `destination`, `coverImageUrl`, `durationDays`, `pricePerPerson`, `startingPoint`) alongside optional `contactPhone` and `specialRequests`, ensuring printable boarding-pass vouchers remain intact even if a tour is later edited or deleted.
* **Stale-JWT & Admin Role Guards:** `requireAuth` verifies the Bearer token and performs a live `User.findById(decoded.id).select('-passwordHash')` lookup, immediately returning `401` if the account was deleted or the database was reset. `PATCH /api/admin/users/:id/role` prevents self-demotion and blocks demoting the last remaining admin (`400`).
* **Regex & Error Normalization:** Query search inputs pass through `escapeRegex()` before `$regex` matching across title, destination, summary, and region, while global error middleware maps Mongo duplicate keys (`11000` -> `409`), invalid IDs (`CastError` -> `400`), and `MulterError` size/MIME violations (`400`, 8 MB ceiling).

### 4.4 Dual-Theme CSS Token System & 0 KB CSS Motion
* **Light & Dark Theme Architecture:** Semantic CSS custom properties switch cleanly between *Morning Mist* (`#FBF9F5` / `#F3EFE7` / `#FFFFFF` / `#15201B`) and *Emerald Night* (`#0D1411` / `#141F1A` / `#1A2721` / `#F3EFE7`) with a synchronous `<head>` anti-FOUC script (`tw_theme`) and a forced white-paper `@media print` override for boarding passes.
* **Zero Runtime Overhead:** Rather than shipping a JS animation library (e.g., `framer-motion` / `motion`), the Forest & Emerald Lake parallax hero (`rAF`-throttled `±14px`), pure-CSS `.tw-leaves-layer` (`@keyframes twLeafFall` & `twLeafSway`), and all 7 UI transitions (`hero-editorial-entrance`, `staggered-card-reveal`, `photo-ken-burns-hover`, `sticky-header-glass`, `filter-tab-indicator`, `booking-drawer-and-price-tick`, `editorial-skeleton-shimmer`) run on GPU-composited CSS (`transform`, `opacity`, `backdrop-filter`) paired with a ~25-line `IntersectionObserver` hook (`useRevealOnScroll.js`) and an explicit `Ambient motion` toggle + `@media (prefers-reduced-motion: reduce)` disablement.

---

## 5. System Capabilities Summary

| Module | Implemented Capabilities |
| :--- | :--- |
| **Authentication & Profile** | Registration (`confirmPassword`), password visibility toggle, role-aware login redirect, profile editing (`phone`, `homeCity`), password change, lossless `<= 8 MB` avatar upload & removal (`DELETE /api/auth/avatar`), `make-admin` CLI |
| **Discovery & Comparison** | 24 tours across 8 categories & 6 regions, `GET /api/tours/summary` landscape showcase, escaped search, region/duration/price/sort filters, saved shortlist (`?saved=true`), top-Navbar `Compare (N)` 3-way `CompareModal` |
| **Booking & Capacity** | Live per-date seat availability, contact phone & special requests, double-booking & past-date cancel guards, `@media print` white-paper boarding pass |
| **Reviews & Ratings** | One review per user per tour (compound unique index), optional `<= 8 MB` photo + removal (`DELETE /api/reviews/:id/photo`), automatic `ratingAvg` & `reviewsCount` aggregation |
| **Admin Operations Portal (`/admin`)** | Dedicated 4-tab `AdminLayout` (`Overview` KPIs + 512 MB Atlas Media meter, `Tours Catalog` with featured toggle + gallery/inclusions CRUD, `Bookings Ops` status updates + CSV export, `Users & Reviews` role guard + moderation) |

---

## 6. Empirical Benchmarks

Measured on **2026-12-10** (Node.js `v22.20.0`, 15-iteration warm pool against live **MongoDB Atlas M0** via `npm run benchmark`, following a clean `npm run build` and `npm --prefix server run seed` with the 24-tour v2.0 production catalog).

### 6.1 API & Media Endpoint Latency (15 Iterations, Warm Pool)

| Endpoint | HTTP | Min | p50 | p95 | Max |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `GET /api/health` | 200 | 43.8 ms | 59.1 ms | 118.5 ms | 118.5 ms |
| `GET /api/tours` | 200 | 70.9 ms | 99.8 ms | 147.7 ms | 147.7 ms |
| `GET /api/tours?search=Ladakh&category=Alpine` | 200 | 44.2 ms | 50.1 ms | 110.7 ms | 110.7 ms |
| `GET /api/tours/:id/availability` | 200 | 86.3 ms | 108.9 ms | 397.7 ms | 397.7 ms |
| `GET /api/media/:id` | 200 | 53.2 ms | 69.8 ms | 366.6 ms | 366.6 ms |

### 6.2 MongoDB Atlas M0 Storage & Media Footprint

| Metric | Measured Value |
| :--- | :--- |
| Total Objects | 45 |
| Logical Data Size | 93.38 KB |
| Atlas Storage Size | 1776.00 KB |
| Atlas M0 512 MB Quota Used | 0.339% |
| Media Binary Docs | 1 doc(s), 34.49 KB |

### 6.3 Production Frontend Bundle (`client/dist/assets`)

| Asset | Raw Size | Gzip Size |
| :--- | :---: | :---: |
| `index-BvRxf1lk.js` | 343.89 KB | 89.86 KB |
| `index-0F4ZLVbI.css` | 36.32 KB | 7.83 KB |
