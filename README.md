# NutriFit — AI-Powered Personalized Health & Fitness Ecosystem

NutriFit is a full-stack wellness platform that combines **AI-generated diet and workout plans**, **daily health analytics**, **smart email reminders**, an **AI fitness chatbot**, an **admin console**, and **one-click isolated Demo Mode** — built with React 19, Express 5, MongoDB, and Google Gemini AI.

| Resource | Link |
| --- | --- |
| **Live Web App (Vercel)** | https://nutri-fit-blond.vercel.app |
| **Backend API (Render)** | https://nutrifit-otfj.onrender.com |
| **Health Check Endpoint** | https://nutrifit-otfj.onrender.com/api/health-check |
| **Repository** | https://github.com/maniishh/NutriFit |

> **Try it instantly:** Open the live app and click **Explore NutriFit as Guest** — no sign-up required. You get your own isolated, pre-populated 24-hour sandbox session with realistic meal plans, workouts, 30 days of health metrics, reminders, and AI chat.

---

## Table of Contents

- [Core Features](#core-features)
- [System Architecture](#system-architecture)
- [Isolated One-Click Demo Mode](#isolated-one-click-demo-mode)
- [Database Schema & Relationships](#database-schema--relationships)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Security & Rate Limiting](#security--rate-limiting)
- [Environment Variables](#environment-variables)
- [Local Development Setup](#local-development-setup)
- [Production Deployment](#production-deployment)
- [Notes & Known Limitations](#notes--known-limitations)

---

## Core Features

- **Personalized AI Diet Plans** — Generates 7-day meal plans (breakfast, mid-morning snack, lunch, evening snack, dinner) with calories, macronutrients (`protein`, `carbs`, `fat`), ingredients, instructions, and a categorized shopping list tailored to BMI, BMR, dietary restrictions, budget, and health conditions.
- **Customized Workout Plans** — Supports AI-generated and custom **home**, **gym**, and **hybrid** weekly schedules with warm-ups, main exercises, cooldowns, sets/reps, rest times, calories burned, and completion tracking.
- **Health Tracking & Analytics** — Logs daily weight, water intake, calories consumed/burned, sleep, mood, energy/stress levels, meals, exercises, and vitals. Renders interactive progress charts via **Recharts**.
- **AI Fitness Chatbot** — Context-aware assistant powered by **Google Gemini AI** using the user's health profile for actionable, concise guidance, plus quick suggestions and persistent chat history.
- **Smart Reminders & Cron Scheduling** — Configurable daily/weekly reminders (water, meal, exercise, sleep, medication, custom) checked every minute in `Asia/Kolkata` timezone with Gmail SMTP email delivery via Nodemailer.
- **One-Click Isolated Demo Access** — Instant guest onboarding with realistic seeded vegetarian lean-muscle data, session-scoped isolation, backend-enforced protection rules, in-app **Reset Demo**, **Create My Account** conversion, **Exit Demo**, and automatic 24-hour cleanup.
- **Admin Dashboard** — Protected role-based panel (`role: 'admin'`, inaccessible to demo accounts) for user management, system health checks, and analytics. Demo sessions are automatically excluded from real user metrics.

---

## System Architecture

```mermaid
flowchart LR
    Browser["User Browser"]
    FE["React 19 + Vite SPA (Vercel)"]
    API["Express 5 REST API (Render)"]
    Auth["JWT + Role + Demo Guards"]
    Cron1["Reminder Cron (Every 1m)"]
    Cron2["Demo Cleanup Cron (Every 30m)"]
    DB["MongoDB Atlas (Mongoose 9)"]
    Gemini["Google Gemini AI"]
    SMTP["Gmail SMTP (Nodemailer)"]

    Browser -->|"HTTPS + SPA Routing"| FE
    FE -->|"Axios + Bearer JWT"| API
    API --> Auth
    Auth --> DB
    API -->|"Diet / Exercise / Chat"| Gemini
    API -->|"Welcome / Test Emails"| SMTP
    Cron1 -->|"Skip Demo & Disconnected"| DB
    Cron1 --> SMTP
    Cron2 -->|"Cascade Delete Expired"| DB
```

### Key Backend Design Decisions
- **Startup DB Verification:** `server.js` attempts MongoDB connection before listening so `/api/health-check` accurately reports `database: "connected" | "disconnected"`, while database-backed routes return `503` if MongoDB is unavailable.
- **Resilient AI Client (`backend/utils/geminiAI.js`):** Implemented as a singleton with exponential-backoff retries (`1s`, `2s`, `4s`) for transient `429` / `503` responses, strict JSON extraction/validation, configurable `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), and graceful `503` handling when unconfigured.
- **Automated Calculations (`backend/models/User.js`):** Mongoose pre-save hooks compute **BMI**, **BMR** (Mifflin–St Jeor equation), and **password hashing** (`bcryptjs`, 12 salt rounds), while `user.getDailyCalorieNeeds()` applies lifestyle multipliers and goal calorie adjustments.
- **Connection-Aware Background Jobs:** Both `reminderCron.js` and `demoCleanupCron.js` check `mongoose.connection.readyState === 1` before running queries to avoid timeout noise during outages.

---

## Isolated One-Click Demo Mode

Every guest visitor gets a private, isolated sandbox — never a shared mutable account.

```mermaid
sequenceDiagram
    participant G as Guest Visitor
    participant UI as React App (Login / Navbar)
    participant API as Express Auth API
    participant DB as MongoDB Atlas

    G->>UI: Click "Explore NutriFit as Guest"
    UI->>API: POST /api/auth/demo-login
    alt Active valid demo Bearer token sent
        API->>DB: Verify unexpired demo user
        API-->>UI: 200 OK (reuse existing session)
    else New visitor
        API->>DB: Create temporary User (isDemo=true, role="user", TTL=24h)
        API->>DB: Seed 7d Diet, 2 Workouts, 30d Health, 5 Reminders, 2 Chats
        API-->>UI: 201 Created (24h JWT + user profile)
    end
    UI-->>G: Redirect to populated /dashboard with DEMO MODE badge

    Note over G,DB: Visitor experiments freely; changes stay isolated to their userId

    alt Visitor clicks "Reset Demo"
        UI->>API: POST /api/auth/demo-reset
        API->>DB: Reset profile & re-seed original snapshot
        API-->>UI: 200 OK (stay authenticated, refresh UI)
    else Visitor clicks "Exit Demo" or "Create My Account"
        UI->>API: POST /api/auth/demo-logout
        API->>DB: Cascade-delete User + all child records
        UI-->>G: Redirect to /login or /register
    end
```

### Demo Session Guarantees
| Aspect | Implementation |
| --- | --- |
| **Profile Seed** | *NutriFit Demo User* (Age `24`, `72 kg`, `175 cm`, BMI `23.5`, moderately active, vegetarian, lean muscle / weight management). |
| **Seeded Records** | 1 × 7-day Diet Plan, 2 × Exercise Plans (`hybrid` + `home`), 30 × Health Records, 5 × Daily Reminders (`email: false`), 2 × Chat Messages. |
| **Strict Isolation** | Every collection queries strictly by `req.user.id` from the verified JWT — never client-supplied user IDs. |
| **Protected Actions** | `POST /api/auth/change-password` (`403`), identity edits to `email`/`name`/`mobile` (`403`), test email reminders (`403`), password login into demo email (`401`), and all `/api/admin/*` routes (`403`). |
| **Expiry & Cleanup** | Dual enforcement: 24h JWT expiration + `auth` middleware immediate expiry purge (`demoExpired: true`) + `demoCleanupCron.js` sweeping every 30 minutes and once on startup. |

---

## Database Schema & Relationships

All application data is scoped to `User._id` with compound indexes for high-frequency lookups:

```mermaid
erDiagram
    USER ||--o{ DIET_PLAN : owns
    USER ||--o{ EXERCISE_PLAN : owns
    USER ||--o{ HEALTH_RECORD : logs
    USER ||--o{ REMINDER : schedules
    USER ||--o{ CHAT : sends

    USER {
        ObjectId _id PK
        string email UK
        string role
        object healthProfile
        boolean isDemo
        string demoSessionId
        date demoExpiresAt
    }
    DIET_PLAN {
        ObjectId _id PK
        ObjectId userId FK
        array weeklyPlan
        number targetCalories
        array shoppingList
        number adherenceScore
    }
    EXERCISE_PLAN {
        ObjectId _id PK
        ObjectId userId FK
        string planType
        array weeklySchedule
        array progress
        number adherenceScore
    }
    HEALTH_RECORD {
        ObjectId _id PK
        ObjectId userId FK
        date date
        number weight
        number waterIntake
        number caloriesConsumed
        number caloriesBurned
    }
    REMINDER {
        ObjectId _id PK
        ObjectId userId FK
        string type
        string time
        boolean isActive
        date nextScheduled
    }
    CHAT {
        ObjectId _id PK
        ObjectId userId FK
        string type
        string message
        date timestamp
    }
```

### Notable Indexes
- `DietPlan`: `{ userId: 1, createdAt: -1 }`
- `ExercisePlan`: `{ userId: 1, createdAt: -1 }`
- `HealthRecord`: `{ userId: 1, date: -1 }`
- `Reminder`: `{ userId: 1, isActive: 1 }` and `{ nextScheduled: 1, isActive: 1 }` (used by the per-minute reminder cron)
- `Chat`: `{ userId: 1, timestamp: -1 }`
- `User`: `isDemo`, sparse `demoSessionId`, `demoExpiresAt`

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router v7, Axios, Framer Motion, Recharts, React Hook Form, Lucide React, date-fns, React Hot Toast |
| **Backend** | Node.js, Express 5, Mongoose 9, `jsonwebtoken`, `bcryptjs`, Helmet, CORS, `express-rate-limit`, Morgan, `validator`, `dotenv` |
| **Database** | MongoDB / MongoDB Atlas |
| **AI Engine** | Google Gemini AI (`@google/generative-ai`, default `gemini-3.5-flash-lite`) |
| **Scheduling & Email** | `node-cron`, Nodemailer (Gmail SMTP) |
| **Deployment** | Vercel (Frontend SPA), Render (Persistent Node Web Service) |

---

## Project Structure

```text
NutriFit/
├── backend/
│   ├── controllers/
│   │   ├── adminController.js      # Admin analytics & user management (excludes demos)
│   │   ├── authController.js       # Register, login, profile, demo-login/reset/logout
│   │   ├── chatController.js       # Gemini chat, suggestions & history
│   │   ├── dietController.js       # AI diet generation, CRUD & feedback
│   │   ├── exerciseController.js   # AI/custom workouts, CRUD, library & progress
│   │   ├── healthController.js     # Daily records, dashboard stats & chart series
│   │   └── reminderController.js   # Reminder CRUD & test emails (disabled in demo)
│   ├── cron/
│   │   ├── demoCleanupCron.js      # Sweeps expired demo sessions every 30m
│   │   └── reminderCron.js         # Sends due reminder emails every 1m (IST)
│   ├── middleware/
│   │   ├── asyncHandler.js
│   │   ├── auth.js                 # JWT auth, demo expiry enforcement & adminAuth
│   │   ├── errorHandler.js
│   │   └── validation.js
│   ├── models/                     # User, DietPlan, ExercisePlan, HealthRecord, Reminder, Chat
│   ├── routes/                     # Express routers per domain
│   ├── utils/
│   │   ├── demoSeed.js             # Isolated demo profile, sample data seeder & cleanup
│   │   ├── emailService.js         # Nodemailer transactional email templates
│   │   ├── geminiAI.js             # Gemini singleton with retry & JSON validation
│   │   └── hashPassword.js         # CLI helper for generating bcrypt hashes
│   ├── package.json
│   └── server.js                   # Express app, Helmet, CORS, rate limits, DB bootstrap
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout/             # Layout (Outlet remount on demo reset), Navbar (DEMO MODE menu)
│   │   │   └── UI/                 # Button, Card, StatCard, LoadingSpinner
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # Auth + demoLogin, resetDemo, logout & demoRefreshKey
│   │   ├── pages/
│   │   │   ├── Admin/
│   │   │   ├── Auth/               # Login (with One-Click Demo button) & 3-step Register
│   │   │   ├── Chat/
│   │   │   ├── Dashboard/
│   │   │   ├── Diet/
│   │   │   ├── Exercise/
│   │   │   ├── Health/
│   │   │   ├── Profile/            # Demo-aware identity & password protection notices
│   │   │   └── Reminders/
│   │   ├── utils/
│   │   │   └── api.js              # Axios instance reading VITE_API_URL + interceptors
│   │   ├── App.jsx                 # Route tree & Protected/Admin/Public route guards
│   │   └── main.jsx
│   ├── package.json
│   ├── vercel.json                 # SPA catch-all rewrite for Vercel
│   └── vite.config.js
└── README.md
```

---

## API Reference

All protected endpoints expect `Authorization: Bearer <jwt_token>`.

### System (Public)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health-check` | Server uptime, environment, and live MongoDB status |
| `GET` | `/api/database-status` | Current MongoDB connection state |

### Auth & Demo Sessions (`/api/auth`)
| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/register` | Public | Rate-limited (`20/15m`), creates standard user (`isDemo: false`) |
| `POST` | `/login` | Public | Rate-limited (`20/15m`), rejects demo accounts |
| `POST` | `/demo-login` | Public | Rate-limited (`20/15m`), creates or reuses isolated 24h demo session |
| `POST` | `/demo-reset` | `auth` (demo) | Rate-limited (`10/15m`), restores original sample snapshot |
| `POST` | `/demo-logout` | `auth` (demo) | Deletes the visitor's demo user and all child records |
| `GET` | `/profile` | `auth` | Returns sanitized profile including `isDemo` & `demoExpiresAt` |
| `PUT` | `/profile` | `auth` | Demo users can update `healthProfile`/`preferences`; identity fields blocked (`403`) |
| `POST` | `/change-password` | `auth` | Blocked in Demo Mode (`403`) |

### Diet (`/api/diet`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/generate` | `auth` | AI-generated 7-day plan (demo limited to `10/15m`) |
| `GET` | `/` | `auth` | Paginated list of user's diet plans |
| `GET` | `/:id` | `auth` | Fetch single diet plan (scoped to `req.user.id`) |
| `PUT` | `/:id` | `auth` | Update diet plan |
| `DELETE` | `/:id` | `auth` | Delete diet plan |
| `POST` | `/:id/feedback` | `auth` | Append rating/comment and recalculate `adherenceScore` |

### Exercise (`/api/exercise`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/generate` | `auth` | AI-generated workout plan (demo limited to `10/15m`) |
| `POST` | `/create` | `auth` | Create custom workout plan |
| `GET` | `/` | `auth` | Paginated list of user's exercise plans |
| `GET` | `/library` | `auth` | Filterable sample exercise library |
| `GET` | `/:id` | `auth` | Fetch single exercise plan |
| `PUT` | `/:id` | `auth` | Update exercise plan |
| `DELETE` | `/:id` | `auth` | Delete exercise plan |
| `POST` | `/:id/progress` | `auth` | Log workout completion and update `adherenceScore` |

### Health Tracking (`/api/health`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/records` | `auth` | Create or update today's health record |
| `GET` | `/records` | `auth` | Query records (`startDate`, `endDate`, `limit`) |
| `GET` | `/today` | `auth` | Fetch (or initialize) today's record |
| `PUT` | `/today` | `auth` | Update today's metrics (water, calories, sleep, notes, etc.) |
| `GET` | `/dashboard` | `auth` | Aggregated today, weekly, BMI, and daily calorie target stats |
| `GET` | `/progress` / `/progress/:metric` | `auth` | Time-series data for Recharts visualizations |

### AI Chat (`/api/chat`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/message` | `auth` | Send message to Gemini AI (demo limited to `10/15m`) |
| `GET` | `/suggestions` | `auth` | Categorized quick prompt suggestions |
| `GET` | `/history` | `auth` | Paginated chat history |

### Reminders (`/api/reminders`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/` | `auth` | Create reminder (email preference forced `false` in demo) |
| `GET` | `/` | `auth` | List reminders (`type`, `isActive` filters) |
| `GET` | `/today` | `auth` | Active reminders due today |
| `PUT` | `/:id` | `auth` | Update reminder & recalculate `nextScheduled` |
| `DELETE` | `/:id` | `auth` | Delete reminder |
| `POST` | `/:id/test` | `auth` | Send test email (blocked in demo with `403`) |

### Admin (`/api/admin`) — requires `role === 'admin'` and `!isDemo`
`GET /dashboard`, `GET /users`, `GET /users/:id`, `PUT /users/:id/status`, `DELETE /users/:id`, `GET /system-health`, `GET /analytics`

---

## Security & Rate Limiting

- **HTTP Hardening:** `helmet()` security headers, `10mb` JSON/URL-encoded body limits, and `cors` origin allow-list with trailing-slash normalization and comma-separated `FRONTEND_URL` support.
- **Layered Rate Limiting (`express-rate-limit`):**
  - Global API limiter: `200 requests / 15 min` per IP
  - Auth (`/login`, `/register`) & Demo Login (`/demo-login`): `20 requests / 15 min` per IP
  - Demo Reset (`/demo-reset`): `10 requests / 15 min` per IP
  - Demo AI endpoints (`/diet/generate`, `/exercise/generate`, `/chat/message`): `10 requests / 15 min` per demo session (`req.user.id`)
- **Credential Safety:** Passwords hashed with `bcryptjs` (cost 12) and excluded from queries/responses (`select: false`). Demo identities, roles, and flags cannot be modified via profile updates.
- **Admin & Real-User Separation:** Demo users always carry `role: 'user'` and `isDemo: true`, are blocked by `adminAuth`, never receive SMTP emails, and are filtered out of admin user stats and analytics.

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `MONGODB_URI` | Yes | — | MongoDB / MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | — | Strong secret used to sign/verify JWTs |
| `JWT_EXPIRE` | No | `7d` | Expiration for normal user JWTs (demo JWTs use `24h`) |
| `PORT` | No | `5000` | Express server port |
| `NODE_ENV` | No | `development` | Set to `production` in deployed environments |
| `FRONTEND_URL` | Yes (prod) | — | Allowed CORS origin(s), comma-separated, no trailing slash |
| `GEMINI_API_KEY` | For AI | — | Google Gemini API key (backend-only) |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Optional Gemini model override |
| `EMAIL_USER` | Optional | — | Gmail address for welcome/reminder emails |
| `EMAIL_PASSWORD` | Optional | — | Gmail App Password for SMTP authentication |

### Frontend (`frontend/.env` / Vercel)
| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes (prod) | `http://localhost:5000/api` | Full backend API base URL including `/api` |

---

## Local Development Setup

### Prerequisites
- Node.js 18+ and npm
- MongoDB (local service or MongoDB Atlas cluster)

### 1. Clone & install dependencies
```bash
git clone https://github.com/maniishh/NutriFit.git
cd NutriFit

cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure `backend/.env`
Create `backend/.env` with the variables listed in [Environment Variables](#environment-variables) above (never commit `.env` files).

### 3. Run both servers
```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend
node server.js

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

Open http://localhost:5173/ and either register an account or click **Explore NutriFit as Guest**.

---

## Production Deployment

1. **Database (MongoDB Atlas):** Create an Atlas cluster and allow connections from your backend host under **Security → Network Access** (`0.0.0.0/0` for dynamic cloud IPs).
2. **Backend (Render Web Service):**
   - Root Directory: `backend`
   - Build Command: `npm install`
   - Start Command: `node server.js`
   - Add all required backend env vars (`NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRE`, `GEMINI_API_KEY`, `FRONTEND_URL`).
   - Verify `/api/health-check` reports `"database": "connected"`.
3. **Frontend (Vercel):**
   - Framework Preset: `Vite`, Root Directory: `frontend`
   - Build Command: `npm run build`, Output Directory: `dist`
   - Set `VITE_API_URL` to `https://<your-backend-domain>/api` and redeploy.
   - SPA routing is already configured via `frontend/vercel.json`.

---

## Notes & Known Limitations

- `backend/package.json` does not define a `start`/`dev` script — run the backend using `node server.js`.
- `backend/utils/hashPassword.js` is a standalone utility script containing a sample placeholder password (`'Admin123!'`) for generating a manual MongoDB hash; do not reuse that password in production.
- Free-tier Render instances spin down after inactivity, so the first request after idle may take 30–50 seconds to cold start.
- `frontend/src/pages/Health/HealthPage.jsx` currently calls two optional endpoints (`healthAPI.getComparison` / `healthAPI.getInsights`) that are not implemented yet and fail silently without affecting main tracking records or charts.

---

**Built with care for personalized, accessible wellness — NutriFit.**
