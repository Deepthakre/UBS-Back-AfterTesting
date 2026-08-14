# ubs Community Platform — Backend (Auth Module)

Production-grade **Node.js + TypeScript + Express + MongoDB** backend implementing
**Register, Login, OTP (Twilio SMS), JWT Access/Refresh Tokens, Role-based Access
(user/admin)**, built to pair with the existing React Native / Expo frontend.

---

## 1. Tech Stack

| Concern | Choice |
|---|---|
| Language | TypeScript (strict mode) |
| Framework | Express 4 |
| Database | MongoDB + Mongoose |
| Auth | JWT (access + refresh, rotation & revocation) |
| OTP delivery | Twilio SMS |
| Validation | Zod |
| Security | Helmet, CORS allow-list, mongo-sanitize, hpp, rate-limiting |
| Logging | Winston + Morgan |
| Password hashing / OTP hashing | bcryptjs |

---

## 2. Project Structure

```
backend/
├── src/
│   ├── config/          # env validation, db, logger, twilio client
│   ├── models/           # Mongoose schemas: User, Otp, RefreshToken
│   ├── validators/       # Zod schemas (mirrors frontend validators)
│   ├── middlewares/      # auth, role, validate, rate-limit, error handler
│   ├── services/         # otp, sms(twilio), token(jwt), user
│   ├── controllers/       # auth.controller, home.controller
│   ├── routes/            # auth.routes, home.routes, index
│   ├── scripts/           # seedAdmin.ts (bootstrap first admin)
│   ├── types/express/     # req.user type augmentation
│   ├── app.ts              # express app (middleware pipeline)
│   └── server.ts           # entrypoint, DB connect, graceful shutdown
├── .env.example
├── package.json
└── tsconfig.json
```

---

## 3. Setup

```bash
cd backend
npm install
cp .env.example .env       # then fill in real values (see below)
npm run dev                 # ts-node-dev, hot reload
```

Production:
```bash
npm run build
npm start
```

### Required `.env` values

| Variable | Notes |
|---|---|
| `MONGO_URI` | MongoDB connection string (Atlas or self-hosted) |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | **Different**, random, ≥32 chars. Generate: `openssl rand -hex 64` |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_PHONE_NUMBER` | From twilio.com console |
| `CORS_ORIGIN` | Comma-separated list of allowed origins for your Expo app / web build |

In development, if `TWILIO_PHONE_NUMBER` is not set, the OTP is logged to the
console instead of failing — so you can test the flow without a Twilio
account. **This fallback is disabled automatically in production.**

### Create the first admin

Public `/auth/register` always creates `role: "user"`. To create the first
admin account:

```bash
# Set ADMIN_NAME / ADMIN_EMAIL / ADMIN_PHONE in .env, then:
npm run seed:admin
```

This activates that phone number directly as an `admin` (skips OTP, since
it's a trusted one-time operational script, not a public endpoint).

---

## 4. Auth Flow (what the frontend calls)

The frontend's phone+OTP flow maps to these endpoints:

### Register (new user)
```
POST /api/v1/auth/register
Body: { "name": "Ravi Kumar", "email": "ravi@example.com", "phone": "9876543210" }
→ Creates a `pending` user, sends OTP via Twilio, returns 201.
```

### Send OTP (login OR resend for register)
```
POST /api/v1/auth/otp/send
Body: { "phone": "9876543210", "purpose": "login" }   // or "register"
```
Rate-limited: max `OTP_RATE_LIMIT_MAX` requests per `OTP_RATE_LIMIT_WINDOW_MIN`
minutes, keyed by phone+IP. Also enforces a `OTP_RESEND_COOLDOWN_SEC` cooldown
between sends.

### Verify OTP → get tokens
```
POST /api/v1/auth/otp/verify
Body: {
  "phone": "9876543210",
  "otp": "123456",
  "deviceId": "device-uuid-from-app",
  "purpose": "login"   // or "register"
}
→ 200 {
  user: { id, name, email, phone, role, status, ... },
  tokens: { accessToken, refreshToken, accessTokenExpiresIn, refreshTokenExpiresIn }
}
```
On `purpose: "register"`, this also activates the pending user (marks
`isPhoneVerified: true`, `status: "active"`).

### Refresh access token
```
POST /api/v1/auth/refresh
Body: { "refreshToken": "...", "deviceId": "device-uuid-from-app" }
→ 200 { tokens: { accessToken, refreshToken, ... } }
```
Refresh tokens **rotate** on every use: the old one is revoked and a brand
new one issued. If a *revoked* refresh token is ever reused (a strong signal
of token theft), **all sessions for that user are revoked** automatically.

### Logout
```
POST /api/v1/auth/logout
Body: { "refreshToken": "..." }
→ Revokes just that device's refresh token.
```

### Get own profile (protected)
```
GET /api/v1/auth/me
Header: Authorization: Bearer <accessToken>
```

### Home (protected — registered users only)
```
GET /api/v1/home
Header: Authorization: Bearer <accessToken>
→ 200 { greeting, role, profileCompletionPct, trustScore, isOnboarded }
```
Any unauthenticated request, expired token, or suspended account is
rejected with `401`/`403` **before** reaching this handler — this is what
gives you "only registered/logged-in users can reach the home screen."

### Admin-only example
```
GET /api/v1/home/admin
Header: Authorization: Bearer <accessToken>   (role must be "admin")
```

---

## 5. Security Measures Implemented

- **Password-less, OTP-based auth** — no passwords to leak; OTPs are
  bcrypt-hashed at rest, never stored in plaintext, single-use, expiring,
  attempt-limited (`OTP_MAX_ATTEMPTS`), cooldown-limited on resend.
- **JWT access (short-lived, 15m) + refresh (7d) tokens**, refresh tokens
  are hashed (SHA-256) before being stored in MongoDB — a DB leak alone
  never exposes a usable token.
- **Refresh token rotation + reuse detection** (see above).
- **Per-device sessions** — `deviceId` is bound to each refresh token, so
  logging out on one phone doesn't affect other devices, and admins /
  users can be extended later to list/revoke individual sessions.
- **Rate limiting**: global API limiter + a stricter phone+IP-keyed
  limiter specifically on OTP send/verify and auth endpoints.
- **Input validation** with Zod on every request body, mirroring the
  frontend's own Zod schemas so client and server never disagree about
  what a "valid phone number" or "valid OTP" looks like.
- **NoSQL injection protection** (`express-mongo-sanitize`), **HTTP
  parameter pollution protection** (`hpp`), **secure headers** (`helmet`),
  strict CORS allow-list, small JSON body size limit.
- **Role-based access control** — `requireAuth` + `authorize('admin')`
  middlewares, easily extended to more roles later.
- **Centralized error handling** — consistent JSON error shape, stack
  traces only in development, Mongoose/JWT errors normalized automatically.
- **Structured logging** (Winston) + HTTP access logs (Morgan), ready to
  ship to a log aggregator in production.
- **Graceful shutdown** on SIGINT/SIGTERM, TTL-indexed auto-expiry of OTP
  and refresh token documents in MongoDB (no manual cleanup cron needed).

---

## 6. What YOU need to edit / add

1. **`.env`** — fill in your real `MONGO_URI`, JWT secrets, and Twilio
   credentials (see table above).
2. **`CORS_ORIGIN`** — add your Expo dev URL / production app domain(s).
3. **Frontend**: replace `src/api/index.ts`'s token handling with the
   interceptor code provided separately (attaches `accessToken`, and
   auto-refreshes on `401` using the stored `refreshToken` + `deviceId`).
   You also need a `deviceId` — generate one on first app launch (e.g. with
   `expo-application`'s `getAndroidId()` / `getIosIdForVendorAsync()`, or a
   UUID persisted in SecureStore) and reuse it for OTP verify / refresh /
   logout calls.
4. **`npm run seed:admin`** — run once after deployment to create your
   first admin account.
5. As you build more features (jobs, kalyan, vyapar, etc. — matching the
   frontend's existing feature folders), add new Mongoose models +
   controllers + routes following the same pattern used here for auth;
   protect them with the same `requireAuth` / `authorize()` middlewares.
6. **Twilio Verify (optional upgrade)**: `src/services/sms.service.ts`
   already includes `sendOtpViaTwilioVerify` / `checkOtpViaTwilioVerify` as
   an alternative to the custom OTP-hash approach, if you'd rather let
   Twilio fully manage OTP generation/expiry — just set
   `TWILIO_VERIFY_SERVICE_SID` and swap the calls in `otp.service.ts`.

---

## 7. Testing it end-to-end (example with curl)

```bash
# 1. Register
curl -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Ravi Kumar","email":"ravi@example.com","phone":"9876543210"}'

# 2. Check server console for the OTP (dev mode without Twilio configured)

# 3. Verify OTP -> get tokens
curl -X POST http://localhost:5000/api/v1/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d '{"phone":"9876543210","otp":"123456","deviceId":"test-device-1","purpose":"register"}'

# 4. Call protected home route
curl http://localhost:5000/api/v1/home \
  -H "Authorization: Bearer <accessToken from step 3>"
```
