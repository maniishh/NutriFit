# NutriFit — AI-Powered Personalized Health & Fitness Ecosystem

A full-stack wellness platform combining AI-generated diet and workout plans, daily health analytics, smart email reminders, an AI fitness chatbot, an admin console, and isolated Demo Mode.

## Live Links
- Live App: https://nutri-fit-blond.vercel.app
- Backend API: https://nutrifit-otfj.onrender.com
- Health Check: https://nutrifit-otfj.onrender.com/api/health-check
- GitHub: https://github.com/maniishh/NutriFit

## Core Features
- AI-powered personalized 7-day diet plans.
- Customized home, gym, and hybrid workout plans.
- Health tracking for weight, water, calories, sleep, mood and energy.
- Interactive analytics using Recharts.
- AI fitness chatbot powered by Google Gemini.
- Smart email reminders using Nodemailer and node-cron.
- One-click isolated guest Demo Mode with 24-hour cleanup.
- Admin dashboard with role-based access control.

## Technology Stack
| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS v4, React Router v7, Axios |
| Backend | Node.js, Express 5, Mongoose 9 |
| Database | MongoDB Atlas |
| AI | Google Gemini AI |
| Authentication | JWT, bcryptjs |
| Email | Nodemailer, Gmail SMTP |
| Scheduling | node-cron |
| Deployment | Vercel, Render |

## Project Structure
```text
NutriFit/
├── backend/
│   ├── controllers/
│   ├── cron/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## Local Development Setup

### Prerequisites
- Node.js 18+
- npm
- MongoDB or MongoDB Atlas

### 1. Clone the repository
```bash
git clone https://github.com/maniishh/NutriFit.git
cd NutriFit
```

### 2. Install backend dependencies
```bash
cd backend
npm install
```

### 3. Install frontend dependencies
```bash
cd ../frontend
npm install
```

### 4. Configure environment variables
Create `backend/.env`:
```env
MONGODB_URI=your_mongodb_uri
JWT_SECRET=your_jwt_secret
JWT_EXPIRE=7d
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_gmail_app_password
```

Create `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

### 5. Start the backend
```bash
cd backend
node server.js
```

### 6. Start the frontend
```bash
cd frontend
npm run dev
```

Open http://localhost:5173 in your browser.

## API Reference
All protected routes require:
```http
Authorization: Bearer <jwt_token>
```

| Module | Base Endpoint | Features |
|---|---|---|
| Authentication | `/api/auth` | Register, login, demo sessions, profile |
| Diet | `/api/diet` | Generate and manage diet plans |
| Exercise | `/api/exercise` | Generate and manage workouts |
| Health | `/api/health` | Health records, dashboard and progress |
| Chat | `/api/chat` | Gemini AI chat and history |
| Reminders | `/api/reminders` | Create, update and manage reminders |
| Admin | `/api/admin` | User management and analytics |

## Security Features
- JWT-based authentication and authorization.
- Password hashing using bcryptjs with 12 salt rounds.
- Helmet security headers.
- CORS origin restrictions.
- API rate limiting.
- User-specific data isolation.
- Role-based admin access.
- Automatic expiration and cleanup of demo accounts.

## Demo Mode
Users can explore NutriFit without registering.

- Each visitor gets an isolated demo account.
- Realistic sample data is automatically seeded.
- Demo sessions expire after 24 hours.
- Reset Demo restores the sample data.
- Demo users cannot access admin functionality or change account identity credentials.
- Expired demo data is automatically cleaned up.

## Deployment
- Frontend: Vercel
- Backend: Render
- Database: MongoDB Atlas
- Configure environment variables on the respective hosting platforms.

## Known Limitations
- Backend does not define a start/dev npm script; use `node server.js`.
- Render free-tier instances may take 30–50 seconds to start after inactivity.
- Optional health comparison and insights endpoints are not implemented yet.

---

**Built with care — NutriFit.**
