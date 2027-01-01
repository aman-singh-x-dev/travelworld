# Travel World

**Live Demo:** [travelworld-5oxh.onrender.com](https://travelworld-5oxh.onrender.com) · **Repository:** [github.com/aman-singh-x-dev/travelworld](https://github.com/aman-singh-x-dev/travelworld)

Editorial MERN travel discovery and booking application powered by a single free **MongoDB Atlas M0** cloud account (storing both application collections and lossless uploaded images up to 8 MB — zero credit card, zero local database install, and zero native C++ build tools), featuring Light/Dark themes, a Forest & Lake parallax hero with pure-CSS falling leaves, 24 curated INR (`₹`) destinations, and a dedicated `/admin` Operations Portal.

## 3-Step Client-PC Setup

### 1. Install Prerequisites & Create 1 Free Cloud Account
1. Install **Node.js LTS** (`>= 18.18.0`, 20/22 LTS recommended) from [nodejs.org](https://nodejs.org/) (default Next -> Next -> Finish).
2. Create a free **MongoDB Atlas M0** cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas) (no credit card required), create a database user, allow network access (`0.0.0.0/0`), and copy your connection string (`mongodb+srv://...`).

### 2. Run Setup & Configure `.env`
```powershell
npm run setup
```
This checks your Node version, creates the single root `.env` from `.env.example`, auto-generates a 64-character `JWT_SECRET`, and installs `server/` and `client/` dependencies.

Open `.env` and paste your Atlas connection string into `MONGO_URI`.

### 3. Launch the App
* **Windows One-Click Launcher:** Double-click `start.bat` (auto-runs setup/build if needed, opens `.env` if `MONGO_URI` is still a placeholder, opens `http://localhost:5000`, and starts the server).
* **Single-Process Mode (Command Line):**
  ```powershell
  npm run build
  npm start
  ```
  Open `http://localhost:5000`. On first boot with an empty database, the server automatically seeds **24 curated INR (`₹`) tours across 8 categories and 6 regions** (16 India + 8 international) along with initial traveler reviews (`AUTO_SEED=true`).
* **Development Mode (API + Vite Hot Reload):**
  ```powershell
  npm run dev
  ```
  Open `http://localhost:5173` (Vite proxies `/api` to `http://localhost:5000`).

---

## Account Registration & Admin Operations Portal

1. Open `/register` in the browser to create a standard traveler account.
2. To grant a registered user **Admin** access (unlocking the dedicated 4-tab **`/admin` Operations Portal**: `Overview`, `Tours Catalog`, `Bookings Ops`, and `Users & Reviews`), run:
   ```powershell
   npm run make-admin -- user@example.com
   ```

---

## Root Scripts

| Command | Description |
| :--- | :--- |
| `npm run setup` | Checks Node `>= 18.18.0`, creates `.env`, generates `JWT_SECRET`, installs `server/` and `client/` |
| `npm run dev` | Starts API (`node --watch`) and Vite dev server with `[API]` / `[WEB]` logs |
| `npm run build` | Builds `client/dist` production bundle |
| `npm start` | Starts Express on `:5000` serving `/api` and `client/dist` |
| `npm run seed` | Manually runs the idempotent database seeder (`npm --prefix server run seed -- --reset` to reset) |
| `npm run make-admin -- <email>` | Promotes an existing registered user to `admin` role |
| `npm run benchmark` | Runs live API/media latency, Atlas storage, and `client/dist` bundle size benchmarks |
| `npm test` | Runs backend `node --test` suite |

---

## MongoDB Atlas & Campus Wi-Fi Troubleshooting

* **IP Whitelist (`0.0.0.0/0`):** In MongoDB Atlas **Network Access**, add `0.0.0.0/0` ("Allow Access from Anywhere") so the app connects from any home, lab, or client Wi-Fi IP.
* **Special Characters in Password:** If your Atlas database password contains characters like `@`, `#`, `:`, `/`, or `?`, URL-encode them in `MONGO_URI` (for example `@` -> `%40`).
* **Campus / Corporate Wi-Fi Blocking `mongodb+srv://`:** Some restricted networks block DNS SRV lookups (`querySrv ETIMEOUT` or `ECONNREFUSED`). Switch temporarily to a mobile hotspot, or in Atlas **Connect -> Drivers** select an older Node driver version to copy the standard `mongodb://host1:27017,host2:27017,...` connection string instead of `mongodb+srv://`.
* **Health Diagnostics:** If Atlas is unreachable at startup, the server stays running and exposes status hints at `GET /api/health` and in the UI diagnostic banner.

---

## Project Structure

| Path | Responsibility |
| :--- | :--- |
| `client/` | React 18 + Vite + Tailwind CSS v4 frontend and 4-tab `/admin` Operations Portal |
| `server/` | Express.js REST API, Mongoose models, JWT auth, Multer image uploads, and `node --test` suite |
| `scripts/` | Setup, seeding, admin promotion, and live API/media benchmark scripts |
| `render.yaml` | Production single-process Render deployment blueprint |

---

## API Overview

| Prefix | Purpose |
| :--- | :--- |
| `/api/health` | Runtime, uptime, Atlas connection status, and tour count |
| `/api/auth` | Registration, login, and JWT session endpoints |
| `/api/tours` | Tour catalog discovery, filtering, and detail routes |
| `/api/bookings` | Authenticated booking creation and history management |
| `/api/reviews` | Traveler reviews with per-user duplicate protection |
| `/api/media` | Lossless image upload and retrieval backed by MongoDB Atlas |
| `/api/admin` | Role-guarded operations routes powering the `/admin` portal |
