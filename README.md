# Nemo AI: personal finance companion
Track income and expenses, set budgets and savings goals, import bank statement PDFs, and chat with **Nemo**, a friendly AI that answers using your real numbers.

## Download Android APK
You can download and install the latest preview Android APK directly from Expo:
👉 [Download Nemo AI APK](https://expo.dev/accounts/themanish/projects/nemo-ai/builds/7068fec4-34bf-4976-929a-e227d0e9f936)
*(Open the link on an Android phone, tap **Install / Download APK**, allow **Install from unknown sources** if prompted, and install.)*
```
nemo-ai/
  backend/   Node + Express + TypeScript + MongoDB (Mongoose) + Gemini
  mobile/    React Native (Expo SDK 54) + Expo Router + NativeWind + TanStack Query + Zustand
  render.yaml   Render blueprint for the backend
```

## How it works (the important design choices)

- **All money maths is done on the server** from database records (`backend/src/services/finance.service.ts`). Nemo never calculates totals itself: each chat message gets a fresh JSON context (this month's income, spending, categories, budgets, goals, recent transactions and a pre-computed "can I afford X?" check). The system prompt forbids inventing numbers and tells Nemo to ask a clarifying question when data is missing (`ai.context.ts`, `ai.service.ts`).
- **Recorded vs estimated.** Values from onboarding are the user's own estimates. The dashboard labels them "Your estimate" and never mixes them into recorded totals.
- **The Gemini key stays on the server.** The mobile app only knows `EXPO_PUBLIC_API_URL`.
- **Every query is scoped to the logged-in user** (`user: req.userId` in every controller and service), and there are tests that try to cross that line.
- **PDF import never writes silently.** Upload, then parse, then you review/edit/remove rows, then confirm. Duplicate rows are flagged (per-user fingerprint, unique index) and left unticked.

## Quick start (local)

Requirements: Node 20+ (22 recommended), a MongoDB Atlas free cluster (or any MongoDB), a phone with Expo Go or an Android emulator.

### 1. Backend
```bash
cd backend
cp .env.example .env        # then fill in MONGODB_URI, JWT_SECRET, GEMINI_API_KEY
npm install
npm run dev                 # http://localhost:4000/health
```
- `JWT_SECRET`: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `GEMINI_API_KEY`: free key from https://aistudio.google.com/apikey. Without it everything works except Nemo chat, which returns a clear "not set up" message.
- Atlas: create a database user, allow your IP (or `0.0.0.0/0` for Render), copy the `mongodb+srv://` string.

### 2. Mobile
```bash
cd mobile
cp .env.example .env        # EXPO_PUBLIC_API_URL=http://<your-computer-LAN-IP>:4000/api
npm install
npx expo start
```
Use your computer's LAN IP, not `localhost`, so your phone can reach it. (Android emulator: `http://10.0.2.2:4000/api`.)

## Tests

```bash
cd backend
npm test            # parser/categoriser/validation tests run anywhere
```
The API integration suite (auth, onboarding, transactions, dashboard maths, budgets, goals, PDF import, AI context, chat history, notifications, account deletion, **user data isolation**) needs a real MongoDB:
```bash
TEST_MONGODB_URI="mongodb://127.0.0.1:27017/nemo_test" npm test      # any MongoDB; the DB is dropped afterwards
```
or just run `npm test` on a machine that can download the `mongodb-memory-server` binary (it starts one automatically). If neither is available the integration tests are skipped and say so in the output. **Use a throwaway database, never your real one.**
Gemini and email are mocked in tests.

```bash
npm run typecheck   # backend
cd ../mobile && npm run typecheck
```

## Deploy the backend to Render

1. Push this repo to GitHub.
2. Render dashboard: **New > Blueprint**, pick the repo (it reads `render.yaml`).
3. Set the secret env vars when prompted: `MONGODB_URI`, `GEMINI_API_KEY` (`JWT_SECRET` is generated for you).
4. In Atlas **Network Access**, allow Render's outbound IPs (simplest: `0.0.0.0/0`, with a strong DB password).
5. After deploy open `https://<service>.onrender.com/health`, which should return `{"status":"ok","db":"up"}`.

The server listens on Render's `PORT` automatically. Note: free instances sleep when idle (first request takes ~30 s) and **scheduled server notifications only run while the instance is awake**. Use a paid instance for dependable reminders. On-device daily reminders work regardless.

## Build the Android APK (EAS)

```bash
cd mobile
npm i -g eas-cli
eas login
eas init                                 # writes your projectId into app.json (needed for push tokens)
```
Edit `mobile/eas.json` and replace `https://YOUR-SERVICE.onrender.com/api` with your real Render URL in the `preview` and `production` profiles, then:
```bash
eas build -p android --profile preview   # produces an installable .apk
```
Download the APK from the link EAS prints and install it on a phone. If the URL is left as the placeholder, the app shows a clear "not connected to a server" error on login instead of silently failing, and it never falls back to localhost.

Android package: `com.nemoai.app`. Change it in `app.json` before publishing anywhere.

## Notifications

| Type | How |
|---|---|
| Daily reminder | Scheduled **on the device** (works offline) at the hour the user picks; the server also nudges only if nothing was added that day |
| Budget alerts | Server push when an expense takes a budget past 80% / over 100% (once per level per month) |
| Savings goal reminders | Weekly server push (Sundays) if a goal is unfinished |
| Unusual spending | Server push for an expense 4x+ the user's 90-day average (needs 10+ expenses) |
| Monthly summary | Server push on the 1st at 9 am |

Each type can be switched off in **Profile > Notifications**. Push needs a **real device** and an EAS `projectId`; emulators cannot receive them. See "What was not verified" below.

## Production checklist

- [ ] `JWT_SECRET` is long and random; `MONGODB_URI` uses a dedicated DB user with a strong password
- [ ] `NODE_ENV=production` on Render; `/health` returns ok
- [ ] Atlas backups on (M0 free tier has none: upgrade or export regularly)
- [ ] `GEMINI_API_KEY` set; check your Gemini quota/billing
- [ ] **Email provider for password reset** wired into `backend/src/services/mail.service.ts`. In production the reset code is **not** delivered until you do this (it is only logged in development)
- [ ] `CORS_ORIGINS` tightened if you add a web client
- [ ] `eas.json` URLs point to the deployed API (HTTPS only); `eas init` run; package name changed if needed
- [ ] Replace the placeholder Nemo mascot (`mobile/components/Mascot.tsx`) and icons with your final artwork
- [ ] Review the Privacy screen text with your legal advisor before public release
- [ ] Rotate any key that was ever pasted into chat or committed

## Security notes

Passwords: bcrypt (12 rounds). Sessions: JWT in the device keystore (`expo-secure-store`). Helmet headers, rate limits (global, stricter on auth and chat), Zod validation on every body/query, 10 MB PDF-only upload checked by MIME, extension **and** `%PDF-` magic bytes, in-memory parsing (files never touch disk), logs contain method/path/status only. This project does **not** claim bank-grade security or regulatory compliance; no independent audit has been done.

## Known limitations

- PDF parsing is heuristic and tuned for typical text-based Indian bank statements (date + narration + amount + balance). Unusual layouts may be missed or mis-split, which is why every import is reviewed first. Scanned PDFs are rejected with a message (no OCR).
- Currency is INR only in this version.
- Password-reset emails need an email provider (see checklist).
- Mascot art is original placeholder SVG; no mascot assets were supplied.
