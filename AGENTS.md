# AGENTS.md — UTG Lost & Found Management System

This file provides project context, structure, and development rules for contributors and AI coding agents working on the **UTG Lost & Found Management System**.

## 1. Project Overview

The UTG Lost & Found Management System is a MERN stack web application for the **University of The Gambia (UTG)**:
- **Students** register with `@utg.edu.gm` emails, verify their email, report lost and found items (with up to 3 validated images), search/filter listings, and submit ownership claims.
- **Faculty Officers** (provisioned and assigned by admins) confirm physical receipt of found items (`finderHandover`), review claims, verify claimant IDs before releasing items (`ownerHandover`), and monitor faculty workflow summaries.
- **Administrators (`admin`)** monitor system-wide statistics, oversee all reports/handovers, and create/assign/manage `faculty_officer` accounts.

### Current Scope
- **Campus:** `Faraba Campus` (`FARABA`)
- **Faculties / Schools:** `ICT`, `LAW`, `BPA`, `SAS`, `EDUCATION` (defined in `backend/src/config/seedData.js`)

### Technology Stack
- **Frontend:** React 19, Vite 8, React Router 7, Tailwind CSS v4
- **Backend:** Node.js (ESM), Express 5, Multer, Nodemailer
- **Database:** MongoDB + Mongoose 9
- **Auth & Security:** JWT (`jsonwebtoken`) + `bcryptjs` + `RevokedToken` logout revocation

## 2. Repository Structure

```text
UTG-Lost-and-Found/
├── frontend/
│   ├── src/
│   │   ├── assets/             # Official UTG crest (utg-crest.png)
│   │   ├── components/         # Navbar, Layout, ItemCard, ItemForm, UtgLogo, RouteGuards, etc.
│   │   ├── context/            # AuthContext.jsx
│   │   ├── pages/              # Landing, Register, VerifyEmail, Login, Dashboards, Item pages
│   │   ├── services/           # api.js
│   │   ├── utils/              # constants.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js          # Proxies /api and /uploads -> http://localhost:5000
├── backend/
│   ├── src/
│   │   ├── config/             # db.js, seed.js, seedData.js, utgConfig.js
│   │   ├── controllers/        # auth, admin, item, claim, handover, lookup, summary
│   │   ├── middleware/         # authMiddleware.js, uploadMiddleware.js
│   │   ├── models/             # Campus, Claim, Faculty, Item, RevokedToken, User
│   │   ├── routes/             # admin, auth, claim, health, item, lookup, officer
│   │   ├── services/           # emailService.js
│   │   ├── utils/              # itemTransitions, scopeUtils, tokenUtils, validateCampusFaculty
│   │   ├── app.js              # Express configuration & route mounting
│   │   └── server.js           # dotenv loading, DB connection & HTTP listener
│   ├── tests/                  # node --test integration suites (auth, items, claims, handover)
│   ├── .env.example
│   └── package.json
├── AGENTS.md
├── README.md
└── .gitignore
```

## 3. Development Rules & Conventions

1. **Keep Frontend & Backend Decoupled:**
   - Do not mix frontend and backend dependencies in a root `package.json`.
   - Communicate strictly over `/api/*` JSON (or `multipart/form-data` for image uploads) endpoints.

2. **Module System:**
   - Both `frontend/` and `backend/` use ES Modules (`"type": "module"`). Use `import`/`export` syntax consistently and include `.js` extensions on relative imports in `backend/`.

3. **Express App vs. Server Separation:**
   - Keep Express middleware and route registration in `backend/src/app.js`.
   - Keep `dotenv` initialization, `connectDB()`, and `app.listen(...)` in `backend/src/server.js` so `app` can be imported directly for testing without binding a port.

4. **Environment & Secrets:**
   - Never commit `.env` files, `backend/uploads/`, `frontend/dist/`, credentials, JWT secrets, SMTP passwords, or MongoDB URIs.
   - Document any new backend env vars in `backend/.env.example` and frontend env vars in `frontend/.env.example`.

5. **Security, Roles & Workflow Integrity:**
   - Enforce `@utg.edu.gm` (via `UTG_EMAIL_DOMAIN`) and email verification (`isVerified === true`) on student accounts; never allow self-registration as `faculty_officer` or `admin`.
   - Enforce three-role RBAC (`student`, `faculty_officer`, `admin`) and faculty scoping (`isAssignedToItemFaculty`) on protected endpoints.
   - Preserve separate `finderHandover` and `ownerHandover` records and validate transitions via `backend/src/utils/itemTransitions.js`.
   - Validate uploaded images via Multer + magic-byte checks (JPEG/PNG/WebP only, max 3 images, 3MB each).

6. **Development Commands & Verification:**
   - **Seed database (`backend/`):** `npm run seed`
   - **Run backend tests (`backend/`):** `npm test` (requires MongoDB Atlas access; uses isolated test DBs)
   - **Run dev servers:** `npm run dev` in `backend/` and `npm run dev` in `frontend/`
   - **Build frontend (`frontend/`):** `npm run build`
   - Update `README.md` and `AGENTS.md` whenever scripts, endpoints, env vars, or folder layouts change.
