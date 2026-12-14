# AGENTS.md — UTG Lost & Found Management System

This file provides project context, structure, and development rules for contributors and AI coding agents working on the **UTG Lost & Found Management System**.

## 1. Project Overview

The UTG Lost & Found Management System is a MERN stack web application built for the University of The Gambia:
- **Students** will report lost and found items, search listings, and submit ownership claims.
- **Faculty Officers** will review claims, verify ownership, and manage item recovery.

### Technology Stack
- **Frontend:** React + Vite (Tailwind CSS to be added for styling)
- **Backend:** Node.js + Express
- **Database:** MongoDB + Mongoose (to be added in a later phase)
- **Auth:** JWT + `bcrypt` (to be added in a later phase)

## 2. Repository Structure

```text
UTG-Lost-and-Found/
├── frontend/               # React + Vite SPA
│   ├── src/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js      # Proxies /api -> http://localhost:5000
├── backend/                # Express REST API
│   ├── src/
│   │   ├── routes/         # Route modules (e.g., healthRoutes.js)
│   │   ├── app.js          # Express configuration & route mounting
│   │   └── server.js       # Environment loading & HTTP listener
│   ├── .env.example
│   └── package.json
├── AGENTS.md
├── README.md
└── .gitignore
```

As features are added, organize code cleanly by responsibility:
- **Backend:** `src/config/`, `src/models/`, `src/controllers/`, `src/routes/`, `src/middleware/`
- **Frontend:** `src/components/`, `src/pages/`, `src/services/`, `src/context/` (or `src/hooks/`)

## 3. Development Rules & Conventions

1. **Keep Frontend & Backend Decoupled:**
   - Do not mix frontend and backend dependencies in a root `package.json`.
   - Communicate strictly over `/api/*` JSON endpoints.

2. **Module System:**
   - Both `frontend/` and `backend/` use ES Modules (`"type": "module"`). Use `import`/`export` syntax consistently and include `.js` extensions on relative imports in `backend/`.

3. **Express App vs. Server Separation:**
   - Keep Express middleware and route registration in `backend/src/app.js`.
   - Keep `dotenv` initialization and `app.listen(...)` in `backend/src/server.js` so `app` can be imported directly for testing without binding a port.

4. **Environment & Secrets:**
   - Never commit `.env` files, credentials, JWT secrets, or MongoDB URIs.
   - Always document new environment variables in `backend/.env.example`.

5. **Scope & Incremental Delivery:**
   - Implement only the requested phase or feature. Do not add placeholder authentication, unused database models, or speculative dashboards ahead of schedule.
   - Inspect existing files before modifying or replacing them.

6. **Security & Validation (For Upcoming Phases):**
   - Hash passwords with `bcrypt` and verify JWTs in dedicated auth middleware.
   - Enforce role-based access control (`student` vs. `faculty_officer`) on protected endpoints.
   - Validate and sanitize request payloads before writing to MongoDB.

7. **Verification Before Finishing:**
   - Run `npm run build` in `frontend/` after frontend changes.
   - Start or import-check `backend/src/app.js` and verify `/api/health` (and any new endpoints) after backend changes.
   - Update `README.md` and `AGENTS.md` if scripts, endpoints, or folder layouts change.
