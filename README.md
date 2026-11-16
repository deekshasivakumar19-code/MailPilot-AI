# MailPilot AI — Email Operations Workspace

MailPilot AI is a React + Vite frontend with an Express API for email organization, AI-assisted summaries and reply drafts, account sign-in, and a guided workspace tour.

## Run locally

Requirements: Node.js 18+ and npm.

1. Install dependencies: `npm run install:all`
2. Copy `server/.env.example` to `server/.env`.
3. In MongoDB Atlas, create a database user and allow the development machine's IP in Network Access. Set `MONGODB_URI` in `server/.env` to the Atlas connection string, including a database name such as `mailpilot`. URL-encode special characters in the database user's password.
4. Generate a secret (do not commit it), then set `AUTH_TOKEN_SECRET` in `server/.env`. For example:
   `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`
5. Start both apps: `npm run dev`

Open the frontend at http://localhost:5173. The Express API listens on port 5001 by default; its health endpoint is http://localhost:5001/api/health.

Set `VITE_API_URL` in the frontend environment if the API uses a different address. Set `CLIENT_ORIGINS` to the exact frontend origin(s) allowed to send credentialed requests.

## Render deployment

Deploy `client` as a Render Static Site (`npm run build`, publish directory `dist`) and `server` as a Render Web Service (`npm install`, start command `npm start`). Configure these service environment variables:

- **Client:** `VITE_API_URL=https://mailpilot-ai-qd64.onrender.com/api`
- **Server:** `CLIENT_ORIGINS=https://mailpilot-ai-client.onrender.com` and `NODE_ENV=production`

Keep the existing server-only `MONGODB_URI` and `AUTH_TOKEN_SECRET` values configured in Render; do not copy them to the client. `VITE_API_URL` is used at build time, so redeploy the client after changing it. The API allows credentials in CORS, and production session cookies use `SameSite=None; Secure` so browsers can send them with the cross-origin API requests. Local development keeps `SameSite=Lax` and does not require HTTPS.

Some browsers or privacy settings block third-party cookies even when `SameSite=None; Secure` is set. For those clients, use custom frontend and API hostnames under the same registrable domain (for example, `app.example.com` and `api.example.com`), then update `VITE_API_URL` and `CLIENT_ORIGINS` to those exact HTTPS URLs and redeploy both services.

If the machine's default DNS resolver cannot resolve the Atlas SRV record, optionally set `MONGODB_DNS_SERVERS` in `server/.env` to a comma-separated list of trusted DNS server IPs (for example, `8.8.8.8,1.1.1.1`). The backend uses a dedicated `dns.Resolver` instance for MongoDB SRV and TXT lookups only; it does not call `dns.setServers()` or change DNS behavior for other requests. With this override enabled, the SRV host list is resolved at startup and used as a standard MongoDB seed list. Restart the API to pick up later Atlas SRV membership changes. Leave this setting empty to use the MongoDB driver's normal SRV and DNS behavior.

## Authentication and account data

- Passwords are hashed with bcrypt; the browser receives an expiring JWT in an HttpOnly, SameSite cookie. “Remember me” extends the cookie lifetime.
- `MONGODB_URI` and `AUTH_TOKEN_SECRET` are read only by the Express backend from `server/.env`. The API refuses to start if either is missing, and waits for Atlas and the unique email index before listening.
- `MONGODB_DNS_SERVERS` is optional and is only used for the MongoDB SRV/TXT workaround described above. Startup errors report an error code or class, not the connection string or credentials.
- User records live in the MongoDB `users` collection. Each record contains its bcrypt hash, onboarding state, email data, connection flags, and drafts. Authenticated requests load the record by the MongoDB user ID in the signed session; application data is never queried across users.
- `email` is normalized to lowercase and protected by a unique database index. `passwordHash` is excluded from normal user queries and is only selected for credential verification.
- Keep `server/.env` private and out of source control. Never put `MONGODB_URI` or `AUTH_TOKEN_SECRET` in frontend variables such as `VITE_*`.
- Existing data in the former local JSON store is not imported automatically; accounts must be created in Atlas if migrating from a prior deployment.
- Email verification and password-reset email delivery are not configured. The Forgot Password link explains this limitation.
- Use Atlas IP allowlists, a least-privilege database user, HTTPS, secure backups, and operational monitoring for production.

## Optional Gemini setup

Add `GEMINI_API_KEY` to `server/.env` and restart the API. Without a key, email reply requests use a local, email-aware draft fallback; other AI actions use the existing demo assistant.

## Mailbox and sending limitations

- Gmail and Outlook connection buttons are demo states. Real OAuth consent, provider credentials, mailbox access, and secure provider-token storage are not configured.
- The composer saves drafts; email sending is not configured. AI replies are never sent automatically.
- New accounts start with an empty inbox. The **Load Demo Emails** action explicitly adds ten clearly marked sample messages to the signed-in account. Loading is safe to repeat: it adds only missing sample IDs, leaves existing emails unchanged, and never modifies another account's data.

## Main features

- Dashboard metrics, priority queue, unified inbox, ten opt-in sample emails, search and client/category/priority filters
- Per-account classification, read/unread state, archiving, and saved drafts
- AI summaries, reply drafts, and an inbox-aware assistant
- Client directory and client portal
- Dark and light themes, responsive layouts, and reduced-motion-aware transitions
- Email/password authentication, sign-out, and a beginner-friendly onboarding guide that can be reopened from the sidebar
