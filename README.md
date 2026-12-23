# UTG Lost & Found Management System

A full-stack **MERN** (MongoDB, Express, React, Node.js) web application built for the **University of The Gambia (UTG)**. The system enables verified UTG students to report lost and found items, search and filter listings, and submit ownership claims, while empowering faculty officers and university administrators to verify claims and manage physical item handovers.

---

## Key Features

- **UTG Domain & Email Verification:** Student self-registration strictly enforces the `@utg.edu.gm` domain and requires email verification via a single-use, 24-hour expiring link before login or API access is permitted.
- **Role-Based Access Control (`student`, `faculty_officer`, `admin`):**
  - **Students:** Report lost/found items with photos, browse/search/filter/paginate listings, edit or delete pre-custody reports, schedule office drop-off, submit ownership claims with proof, and track claim status.
  - **Faculty Officers:** Provisioned and assigned to a specific campus and faculty by an administrator (officers cannot self-register). View reports scoped to their faculty, confirm Stage 1 physical intake (`finderHandover`), review claims (approve/reject), verify claimant IDs for Stage 2 owner release (`ownerHandover`), and view faculty workflow summaries.
  - **Administrators:** View system-wide statistics across all campuses and faculties, oversee all reports and handovers, and create/reassign/activate/deactivate `faculty_officer` accounts.
- **8-State Recovery Workflow:** `lost` → `reported_found` → `awaiting_handover` → `received` → `claim_pending` → `ready_for_collection` → `returned` → `closed`, with separated `finderHandover` (finder → faculty office) and `ownerHandover` (officer → verified owner) audit records.
- **Secure Image Uploads:** Multer memory upload with extension, MIME type, and binary magic-byte verification (JPEG, PNG, WebP only; max 3 images per item; max 3MB each), randomized UUID filenames stored outside `src/`, and `X-Content-Type-Options: nosniff` static serving.
- **Responsive Branded UI:** Built with React 19, React Router 7, and Tailwind CSS v4 featuring the official University of The Gambia crest across desktop, tablet, and mobile viewports.

---

## Initial UTG Campus & Academic Units Scope

The idempotent database seed (`backend/src/config/seedData.js`) currently seeds:

- **Campus (`1`):** `Faraba Campus` (`FARABA`)
- **Faculties / Schools (`5`, all linked to `FARABA`):**
  1. `ICT` — Information Technology and Communication
  2. `LAW` — Faculty of Law
  3. `BPA` — Business Administration
  4. `SAS` — School of Arts and Science
  5. `EDUCATION` — School of Education

---

## Technology Stack

- **Frontend:** React 19, Vite 8, React Router 7, Tailwind CSS v4
- **Backend:** Node.js (ESM), Express 5, Multer, Nodemailer
- **Database:** MongoDB Atlas / MongoDB with Mongoose 9
- **Authentication & Security:** `bcryptjs` password hashing, JSON Web Tokens (`jsonwebtoken`) with logout token revocation (`RevokedToken`), and SHA-256 hashed verification tokens

---

## Project Structure

```text
UTG-Lost-and-Found/
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                  # MongoDB connection helper
│   │   │   ├── seed.js                # Idempotent campus/faculty/admin seeder
│   │   │   ├── seedData.js            # Confirmed Faraba Campus & 5 faculties
│   │   │   └── utgConfig.js           # Configurable UTG email domain helper
│   │   ├── controllers/
│   │   │   ├── adminController.js     # Officer creation, listing, reassignment
│   │   │   ├── authController.js      # Register, email verify, login, logout, me
│   │   │   ├── claimController.js     # Claim submission, listing, review
│   │   │   ├── handoverController.js  # Stage 1 intake, Stage 2 release, close
│   │   │   ├── itemController.js      # Item CRUD, search, filtering, pagination
│   │   │   ├── lookupController.js    # Public campus & faculty lookups
│   │   │   └── summaryController.js   # Officer & admin dashboard metrics
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js      # JWT protect + authorizeRoles guards
│   │   │   └── uploadMiddleware.js    # Multer + magic-byte image validator
│   │   ├── models/
│   │   │   ├── Campus.js
│   │   │   ├── Claim.js
│   │   │   ├── Faculty.js
│   │   │   ├── Item.js
│   │   │   ├── RevokedToken.js
│   │   │   └── User.js
│   │   ├── routes/
│   │   │   ├── adminRoutes.js
│   │   │   ├── authRoutes.js
│   │   │   ├── claimRoutes.js
│   │   │   ├── healthRoutes.js
│   │   │   ├── itemRoutes.js
│   │   │   ├── lookupRoutes.js
│   │   │   └── officerRoutes.js
│   │   ├── services/
│   │   │   └── emailService.js        # Nodemailer verification email sender
│   │   ├── utils/
│   │   │   ├── itemTransitions.js     # Allowed 8-state transition matrix
│   │   │   ├── scopeUtils.js          # Faculty scope & ID helpers
│   │   │   ├── tokenUtils.js          # JWT signing/verification & SHA-256 hashing
│   │   │   └── validateCampusFaculty.js
│   │   ├── app.js                     # Express app, middleware & route mounting
│   │   └── server.js                  # dotenv bootstrap, DB connect & HTTP listener
│   └── tests/
│       ├── auth.test.js
│       ├── claims.test.js
│       ├── handover.test.js
│       └── items.test.js
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js                 # Proxies /api and /uploads to port 5000
│   └── src/
│       ├── assets/
│       │   └── utg-crest.png          # Official UTG crest
│       ├── components/                # Navbar, Layout, ItemCard, ItemForm, Guards, etc.
│       ├── context/
│       │   └── AuthContext.jsx        # JWT persistence & user session state
│       ├── pages/                     # Landing, Register, VerifyEmail, Login, Dashboards, Item pages
│       ├── services/
│       │   └── api.js                 # Fetch wrapper for all /api endpoints
│       ├── utils/
│       │   └── constants.js           # Categories, statuses, validators, formatters
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── AGENTS.md
├── README.md
└── .gitignore
```

---

## Prerequisites (Windows)

- **Node.js** (v18+ or v20+/v22+; verified on v26.13.0) and **npm**
- **Git**
- A **MongoDB Atlas** cluster (with your current IP address allowed in **Network Access**) or local MongoDB instance
- An **SMTP account** (such as Gmail with 2-Step Verification and a 16-character App Password) for sending verification emails

---

## Setup & Installation (Windows PowerShell)

### 1. Clone the Repository

```powershell
git clone <repository-url>
cd UTG-Lost-and-Found
```

### 2. Configure the Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend\.env` and fill in your local values (never commit `.env` to Git):

| Variable | Purpose |
| :--- | :--- |
| `PORT` | Port the Express server listens on (default: `5000`). |
| `CLIENT_ORIGIN` | Frontend origin used for CORS and verification email links (e.g., `http://localhost:5173`). |
| `APP_BASE_URL` | Backend base URL (e.g., `http://localhost:5000`). |
| `MONGO_URI` | MongoDB connection string pointing to the `utg_lost_and_found` database. |
| `UTG_EMAIL_DOMAIN` | Allowed email domain for registration (`utg.edu.gm`, without leading `@`). |
| `JWT_SECRET` | Long random secret string used to sign and verify JWT tokens. |
| `JWT_EXPIRES_IN` | JWT expiration duration (e.g., `1d`). |
| `SMTP_HOST` | Outgoing SMTP server hostname (e.g., `smtp.gmail.com`). |
| `SMTP_PORT` | SMTP port (`587` for STARTTLS, `465` for SSL). |
| `SMTP_SECURE` | `false` for port `587` STARTTLS, `true` for port `465`. |
| `SMTP_USER` | SMTP login username / email address. |
| `SMTP_PASS` | SMTP password or Gmail App Password. |
| `EMAIL_FROM` | Sender email address shown on outgoing verification emails. |
| `SEED_ADMIN_NAME` | Full name for the initial `admin` user created by `npm run seed`. |
| `SEED_ADMIN_EMAIL` | `@utg.edu.gm` email for the initial `admin` user. |
| `SEED_ADMIN_ID` | Staff/Admin ID for the initial `admin` user (e.g., `ADMIN001`). |
| `SEED_ADMIN_PASSWORD` | Strong password (minimum 6 characters) for the initial `admin` user. |

### 3. Seed the Database

Run the idempotent seed script from `backend/` to create Faraba Campus, the 5 academic units, and the initial `admin` account:

```powershell
cd backend
npm run seed
```

### 4. Configure & Install the Frontend

Open a second PowerShell terminal:

```powershell
cd frontend
npm install
```

Optionally copy `frontend\.env.example` to `frontend\.env` if pointing to a separate deployed backend URL:

```powershell
Copy-Item .env.example .env
```

| Variable | Purpose |
| :--- | :--- |
| `VITE_API_URL` | Optional backend base URL for production builds. Leave unset/empty in local development so Vite proxies `/api` and `/uploads` to `http://localhost:5000`. |

---

## Running Servers, Tests, and Builds

### Start Development Servers

1. **Backend (`backend/`):**
   ```powershell
   npm run dev
   ```
   Starts Express with `node --watch` on `http://localhost:5000`.
   Check `http://localhost:5000/api/health` — expected response includes `"status": "ok"` and `"database": "connected"`.

   For production start:
   ```powershell
   npm start
   ```

2. **Frontend (`frontend/`):**
   ```powershell
   npm run dev
   ```
   Starts Vite on `http://localhost:5173` (and LAN IP if `host: '0.0.0.0'` is enabled in `vite.config.js`).

### Run Automated Backend Tests

From `backend/` (uses isolated test databases derived from `MONGO_URI` and cleans them up automatically):

```powershell
npm test
```

Runs `node --test` across `tests/auth.test.js`, `tests/items.test.js`, `tests/claims.test.js`, and `tests/handover.test.js`.

### Build Frontend for Production

From `frontend/`:

```powershell
npm run build
```

Generates the static production bundle in `frontend/dist/`.

---

## Complete Item Recovery Workflow

1. **Report Submission:**
   - A verified user creates a `lost` item (initial status `lost`) or a `found` item (initial status `reported_found`) via `POST /api/items`, tagged to a valid campus and faculty with up to 3 validated images.
2. **Stage 1 — Finder Physical Handover to Faculty Office:**
   - The finder or officer can mark a found report as scheduled for drop-off (`PATCH /api/items/:id/await-handover` → `awaiting_handover`).
   - An authorized `faculty_officer` (for that campus/faculty) or `admin` confirms physical receipt (`PATCH /api/items/:id/receive` → `received`), recording `finderHandover` (`expectedOffice`, `handedOverBy`, `receivedByOfficer`, `receivedAt`, `intakeNotes`).
3. **Search & Ownership Claim:**
   - Verified students search/filter/paginate items (`GET /api/items`) and submit proof of ownership (`POST /api/claims` → item transitions to `claim_pending`, claim starts as `pending`).
4. **Claim Verification:**
   - The assigned `faculty_officer` or `admin` reviews claims (`PATCH /api/claims/:id/review`).
   - Approving marks the claim `approved`, moves the item to `ready_for_collection`, links `ownerHandover.approvedClaim`, and automatically rejects competing `pending` claims.
   - Rejecting all pending claims returns the item to `received` (if already received) or `reported_found`.
5. **Stage 2 — Officer Final Handover to Verified Owner:**
   - When the owner arrives at the faculty office, the `faculty_officer` or `admin` verifies their UTG Student/Staff ID (`PATCH /api/items/:id/release` with `verifiedIdNumber`) → item transitions to `returned` and logs `ownerHandover` (`approvedClaim`, `handedOverByOfficer`, `collectedBy`, `verifiedIdNumber`, `returnedAt`, `handoverNotes`).
6. **Closure:**
   - Students can close their own open `lost` reports, and assigned officers or admins can close eligible resolved/archived reports (`PATCH /api/items/:id/close` → `closed`).

---

## API Endpoint Reference

All protected routes require `Authorization: Bearer <token>` from a verified, active account.

### Health & Lookups
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API and MongoDB connection health check |
| `GET` | `/api/campuses` | Public | List active UTG campuses |
| `GET` | `/api/faculties` | Public | List active faculties (optional `?campus=<campusId>`) |

### Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Student-only registration (`@utg.edu.gm` required, sends verification email) |
| `GET` | `/api/auth/verify-email` | Public | Verify email using `?token=<rawToken>` |
| `POST` | `/api/auth/verify-email` | Public | Verify email using JSON `{ token }` (used by frontend page) |
| `POST` | `/api/auth/resend-verification` | Public | Resend verification email for unverified `@utg.edu.gm` accounts |
| `POST` | `/api/auth/login` | Public | Authenticate active, verified user and return JWT |
| `POST` | `/api/auth/logout` | Authenticated | Revoke current JWT `jti` in `RevokedToken` |
| `GET` | `/api/auth/me` | Authenticated | Get current authenticated user profile |

### Items & Handovers (`/api/items`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/items` | Authenticated | Create lost/found report (`multipart/form-data`, up to 3 images) |
| `GET` | `/api/items` | Authenticated | Search, filter (`q`, `reportType`, `category`, `status`, `campus`, `faculty`, `from`, `to`), and paginate (`page`, `limit`) items scoped by role |
| `GET` | `/api/items/my` | Authenticated | List items reported by the current user |
| `GET` | `/api/items/:id` | Authenticated | Get single item details (role-scoped) |
| `PATCH` | `/api/items/:id` | Owner / Officer / Admin | Update item details/images (students restricted to own pre-custody items) |
| `DELETE` | `/api/items/:id` | Owner / Officer / Admin | Delete item, associated claims, and stored image files |
| `PATCH` | `/api/items/:id/await-handover` | Owner / Officer / Admin | Mark found item `awaiting_handover` to faculty office |
| `PATCH` | `/api/items/:id/receive` | Officer (scoped) / Admin | Stage 1 intake: confirm physical receipt (`received`) |
| `PATCH` | `/api/items/:id/release` | Officer (scoped) / Admin | Stage 2 release: verify claimant ID & mark `returned` |
| `PATCH` | `/api/items/:id/close` | Owner (`lost`) / Officer / Admin | Close eligible item report (`closed`) |
| `GET` | `/api/items/:id/claims` | Officer (scoped) / Admin | List claims submitted for a specific item |

### Claims (`/api/claims`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/claims` | `student` | Submit ownership claim (`itemId`, `proofDescription`) |
| `GET` | `/api/claims/my` | `student` | List claims submitted by the current student |
| `GET` | `/api/claims` | Officer (scoped) / Admin | List claims (optional `?status=` and `?itemId=`) |
| `PATCH` | `/api/claims/:id/review` | Officer (scoped) / Admin | Approve or reject a pending claim with `reviewNotes` |

### Officer & Admin Dashboards (`/api/officer`, `/api/admin`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/officer/summary` | `faculty_officer` / `admin` | Workflow counts scoped to officer's faculty (or query filters for admin) |
| `GET` | `/api/admin/summary` | `admin` | System-wide workflow, campus/faculty, student, and officer counts |
| `POST` | `/api/admin/officers` | `admin` | Create and assign a `faculty_officer` account |
| `GET` | `/api/admin/officers` | `admin` | List faculty officers (optional `campus`, `faculty`, `isActive` filters) |
| `PATCH` | `/api/admin/officers/:id` | `admin` | Update officer name, campus/faculty assignment, or `isActive` status |
