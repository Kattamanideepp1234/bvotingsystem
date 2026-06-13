# Mini Project

A full-stack voting platform with a React frontend, an Express/MongoDB backend, and Ganache-backed blockchain vote recording.

## Overview

This project includes:

- Voter login and self-registration
- Admin approval for new voter registrations
- Election and candidate management
- One-vote-per-voter enforcement
- Email and phone OTP verification before login and voting
- Audit logs, notifications, and suspicious login tracking
- Blockchain vote recording through a Solidity smart contract deployed to Ganache

## Tech Stack

- Frontend: React, Vite, Tailwind CSS, React Router
- Backend: Node.js, Express, MongoDB, Mongoose, Zod, Nodemailer, Twilio
- Blockchain: Solidity, Ethers, Ganache, Solc

## Project Structure

```text
mini-project/
|- backend/
|  |- contracts/
|  |- models/
|  |- routes.js
|  |- server.js
|- frontend/
|  |- src/
|  |- public/
|  |- vite.config.js
|- package.json
```

## Prerequisites

Install these before running the app:

- Node.js 18+
- MongoDB running locally or a remote MongoDB connection string
- Ganache running locally on `http://127.0.0.1:7545`
- Gmail SMTP credentials for Nodemailer if you want real email delivery
- Twilio credentials if you want real SMS delivery

## Installation

Install dependencies for the root, frontend, and backend apps:

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

## Environment Variables

The backend reads environment variables from `backend/.env`. If you do not provide them, the app falls back to local defaults.

Create `backend/.env` with:

```env
PORT=4000
FRONTEND_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/mini_project
GANACHE_RPC_URL=http://127.0.0.1:7545
GANACHE_PRIVATE_KEY=0x4f3edf983ac636a65a842ce7c78d9aa706d3b113bce036f5c2d3b2f1c7f3b7f2
OTP_EXPIRY_MINUTES=10
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-gmail-address@gmail.com
SMTP_PASS=your-gmail-app-password
SMTP_FROM=your-gmail-address@gmail.com
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_FROM_NUMBER=+1234567890
MAX_LOGIN_ATTEMPTS=5
LOGIN_LOCK_MINUTES=15
```

The frontend can also use an optional `frontend/.env` file:

```env
VITE_API_URL=http://localhost:4000/api
```

## Running Locally

Start the backend:

```bash
npm run dev:backend
```

Start the frontend in another terminal:

```bash
npm run dev:frontend
```

Open:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`

## Available Scripts

From the repo root:

```bash
npm run dev:frontend
npm run dev:backend
npm run build:frontend
npm run start:backend
```

From `frontend/`:

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

From `backend/`:

```bash
npm run dev
npm run start
```

## Seed Data

On backend startup, the app seeds a default active election, sample candidates, and demo accounts if they do not already exist.

### Demo Accounts

- Admin: `ADMIN001` / `admin123`
- Voter: `VOTER001` / `pass123`
- Voter: `VOTER002` / `pass456`
- Voter: `VOTER003` / `pass789`

## Main Routes

Frontend pages:

- `/` home page
- `/login` voter login and registration
- `/voting` ballot page
- `/success` vote confirmation
- `/results` election results
- `/admin` admin dashboard
- `/verify` receipt verification
- `/verify-account` or `/verify-contacts` email and phone OTP verification

Backend API highlights:

- `POST /api/auth/login`
- `POST /api/auth/register`
- `POST /api/auth/verification/request`
- `POST /api/auth/verification/confirm`
- `GET /api/auth/me`
- `POST /api/votes`
- `GET /api/votes/verify/:verificationCode`
- `GET /api/results`
- `GET /api/blockchain`
- `GET /api/admin/dashboard`
- `POST /api/admin/registrations/:voterId/review`

## Notes

- The backend compiles and deploys the `VotingLedger.sol` contract automatically when needed.
- Contract deployment metadata is written to `backend/deployments/ganache-voting-ledger.json`.
- New voters receive a 6-digit email OTP and a 6-digit phone OTP during registration.
- Login and vote casting are blocked until both OTPs are confirmed.
- CORS currently allows localhost origins for local development.

## Troubleshooting

- If MongoDB is not running, the backend will fail to connect on startup.
- If SMTP or Twilio credentials are missing, OTP delivery falls back to dev previews and console warnings.
- If Ganache is not running or the private key does not match the configured account, blockchain initialization and vote recording will fail.
- If the frontend cannot reach the backend, verify `VITE_API_URL`, `PORT`, and `FRONTEND_ORIGIN`.

