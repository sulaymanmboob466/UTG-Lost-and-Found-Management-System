# UTG Lost & Found Management System

A MERN stack web application for the **University of The Gambia (UTG)** that enables students to report lost and found items, search item listings, and submit ownership claims, while allowing faculty officers to manage item verification and recovery.

## Current Project Status

This repository currently contains the **initial project scaffold** only:
- Separate `frontend/` (React + Vite) and `backend/` (Node.js + Express) applications
- A basic backend health-check endpoint at `GET /api/health`
- Root project documentation (`README.md` and `AGENTS.md`)

Authentication (JWT/bcrypt), MongoDB/Mongoose database connections, Tailwind CSS setup, dashboards, and lost/found workflows are **not implemented yet**.

## Planned Tech Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express
- **Database:** MongoDB with Mongoose
- **Authentication:** JSON Web Tokens (JWT) and bcrypt

## Project Structure

```text
UTG-Lost-and-Found/
├── frontend/               # React + Vite client application
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── backend/                # Node.js + Express API server
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js          # Express app, middleware, and routes
│       ├── server.js       # Server entry point
│       └── routes/
│           └── healthRoutes.js
├── AGENTS.md               # AI/developer project guide & coding rules
├── README.md
└── .gitignore
```

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **Git**

## Running the Applications Locally

### 1. Backend (Express API)

```bash
cd backend
npm install
```

Optionally copy `.env.example` to `.env` if you need custom environment values:

```bash
cp .env.example .env
```

Start the backend server:

```bash
# Development mode (auto-reloads on file changes)
npm run dev

# Or production start
npm start
```

The API server runs on `http://localhost:5000` by default.

Verify the health-check endpoint:

```bash
curl http://localhost:5000/api/health
```

Expected JSON response:

```json
{
  "status": "ok",
  "service": "utg-lost-and-found-api",
  "timestamp": "2026-12-14T09:20:46.000Z"
}
```

### 2. Frontend (React + Vite)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend development server runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:5000`.

To create a production build of the frontend:

```bash
cd frontend
npm run build
```
