# Scroll-Driven Flight Profile Card

A full-stack **React.js + Node.js** personal profile card featuring an iOS-style frosted glassmorphism card that flips in 3D as you scroll through a custom WebGL2 flight animation.

---

## What It Does

1. **WebGL2 Scroll-Locked Flight Background (`FlightCanvas.jsx`)**
   - Uses `Plane window.mp4` (pre-cached into a 24-frame GPU `TEXTURE_2D_ARRAY`), `Image 1.jpg`, `Image 2.jpg`, and `Image 3.jpg`.
   - Advances **strictly as you scroll** (and rests completely still when you stop scrolling), flying from inside the airplane cabin window → through 3-layer sideways-parting night clouds → out above the illuminated Eiffel Tower.
   - Applies scroll-velocity radial motion blur, subtle 3D aircraft banking, and C² quintic `smootherstep` transitions.

2. **iOS-Style 3D Flippable Glassmorphism Card (`ProfileCard.jsx`)**
   - **Front Face**: Availability badge, initials avatar, name, role, location, and three core technical skills (`React.js`, `Node.js`, `TypeScript & WebGL`).
   - **Back Face** (revealed by scrolling down or clicking the flip button): Direct links to **GitHub**, **LinkedIn**, **Email** (with one-click copy), **Phone** (with one-click copy), **Save vCard (`.vcf`)**, and an interactive **Message** sheet.

3. **Dark & Light Mode Toggle (`ThemeToggle.jsx`, `useTheme.js`)**
   - Defaults to **Dark Mode** and toggles between translucent obsidian glass and bright frosted daylight glass (including subtle atmospheric sky brightening in the WebGL shader).

4. **Industrial-Grade Node.js / Express Backend (`backend/`)**
   - Serves the built React SPA and streams media assets with full HTTP `Range` (`206 Partial Content`) support.
   - Includes `helmet` security headers, CORS configuration, sliding-window rate limiting, input validation, and graceful shutdown (`SIGINT` / `SIGTERM`).

---

## Project Structure

```text
vefold-profile-card/
├── Image 1.jpg                    # Cabin window (6400x3360)
├── Image 2.jpg                    # Cloud bank transition layer (6400x3360)
├── Image 3.jpg                    # Eiffel Tower above clouds (6400x3360)
├── Plane window.mp4               # Cabin window motion clip
├── package.json                   # Workspace scripts
├── .gitignore
├── backend/
│   ├── .env                       # Local backend env (gitignored)
│   ├── .env.example               # Backend env template
│   ├── src/
│   │   ├── app.js                 # Express app, media streaming, SPA fallback
│   │   ├── server.js              # HTTP server & graceful shutdown
│   │   ├── config/env.js          # Zero-dependency .env loader & config
│   │   ├── data/profile.json      # Your profile, skills, and contact links
│   │   ├── middleware/            # Rate limiter & error handler
│   │   └── routes/                # /api/health, /api/profile, /api/contact
│   └── tests/api.test.js          # Node test runner API & media suite
└── frontend/
    ├── .env                       # Local frontend env (gitignored)
    ├── .env.example               # Frontend env template
    ├── vite.config.js             # Vite build & dev proxy
    └── src/
        ├── App.jsx
        ├── hooks/                 # useFlightScroll.js, useTheme.js
        ├── components/            # FlightCanvas, ProfileCard, ThemeToggle, ContactModal
        └── styles/index.css       # iOS glassmorphism, Dark/Light themes, 3D flip
```

---

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Personalize Your Details
Edit `backend/src/data/profile.json` with your real name, role, 3 skills, GitHub URL, LinkedIn URL, email, and phone number.

### 3. Configure Environment Files
Templates are already provided in `backend/.env.example` and `frontend/.env.example` (and copied to `.env` for local use):
- `backend/.env`:
  - `NODE_ENV=production`
  - `PORT=3000`
  - `HOST=127.0.0.1` (`0.0.0.0` in cloud/containers)
  - `CORS_ORIGIN=http://localhost:5173`
- `frontend/.env`:
  - `VITE_API_BASE_URL=` (leave empty when frontend and backend share one origin)

### 4. Build & Run Locally
```bash
npm run build
npm start
```
Open **http://localhost:3000**.

For hot-reloading development (two terminals):
```bash
npm run dev:backend
npm run dev:frontend
```

### 5. Run Tests
```bash
npm test
```

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Server health & uptime check |
| `GET` | `/api/profile` | Returns profile metadata, 3 skills, and links |
| `GET` | `/api/profile/vcard` | Downloads an RFC-3.0 `.vcf` contact card |
| `POST` | `/api/contact` | Validates & saves contact messages (`name`, `email`, `message`) |

---

## Recommended Deployment

Because this app serves a **Node.js Express backend**, **React SPA**, and **25 MB MP4 with HTTP `Range` streaming**, the cleanest deployment is a **single-service Node host**:

1. **Render Blueprint (Recommended — 1-Click via `render.yaml`)**
   - Push this repo to GitHub.
   - In Render Dashboard, click **New + → Blueprint** and select your repo (`render.yaml` automatically configures the build command, start command, Node 22, `/api/health` check, and `HOST=0.0.0.0`).
   - Or manually create a **Web Service** with:
     - **Build Command**: `npm run install:all && npm run build`
     - **Start Command**: `npm start`
     - **Environment Variables**: `NODE_ENV=production`, `HOST=0.0.0.0`, `NODE_VERSION=22` (`PORT` is injected automatically).
   - Serves the React app, `/api/*` endpoints, and video/images from one HTTPS URL with zero CORS issues.

2. **Performance Tip for Production**
   - `Image 1.jpg`, `Image 2.jpg`, and `Image 3.jpg` are `6400×3360` (~3.6–4.1 MB each), while the WebGL2 loader caps textures at `4096px`. Downscaling those 3 images to `3840×2016` (or serving the media via Cloudflare R2 / CDN) cuts initial page transfer dramatically while keeping identical visual sharpness.
   - On platforms with ephemeral filesystems (such as Render free tier), `backend/src/data/messages.json` resets on redeploy; swap `contact.routes.js` to send via Resend/SMTP or store in PostgreSQL/SQLite volume if you need permanent message history.
