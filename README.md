# RETRACE. The Lost & Found Detective

AI-assisted lost-and-found platform. Reports are analysed, matched with an explainable similarity score, ownership is verified server-side, and recovery ends with a single-use handover code.

**Stack:** React + Vite + Tailwind · Express · MongoDB Atlas (Mongoose, 2dsphere) · Gemini (REST, structured JSON) · Cloudinary · JWT in HTTP-only cookies · Framer Motion · Leaflet/OSM · Vitest · Docker / Cloud Run.

## Architecture

```
Browser (React SPA)  ──/api──►  Express (serves SPA + API on one Cloud Run service)
                                  ├─ middleware: helmet, CORS, rate limit, CSRF, Mongo-operator sanitiser, Zod
                                  ├─ routes → controllers/logic
                                  ├─ agents/ orchestrator + 5 agents (state in MongoDB `agentruns`)
                                  └─ services/ gemini · images (sharp + Cloudinary) · scoring · verification · mailer
MongoDB Atlas: users, items, matches, verificationsessions, notifications, conversations, messages, recoveries, agentruns, aicaches (TTL)
```

### Agent workflow
`Report → Vision → Candidate retrieval → Similarity ranking → Notification → Ownership verification → Secure handover → Recovered`

| Agent | Responsibility | Key guarantees |
|---|---|---|
| Vision | Extract category, colours, brand, material, shape, features (+ embedding) | Results cached by image hash; public attributes separated from private evidence suggestions |
| Matching | Indexed retrieval (type, status, category, time window, `$geoWithin`), then scoring | Weights image 40 / description 30 / location 20 / time 10; missing factors are dropped and weights renormalised; direct Gemini image comparison only for the top 3; score is a ranking, never a probability |
| Verification | 3–5 questions from the finder's private evidence | Expected answers are `select:false` and never serialised; leak guard; server-side grading; 3 attempts; uncertain cases go to the finder for human review; similarity never approves ownership |
| Notification | Persistent in-app notices, optional email | Unique `(user, dedupeKey)` index prevents duplicates; emails never contain private data |
| Recovery | Private chat, public meeting suggestions, OTP | 6-digit HMAC-hashed OTP, 30 min expiry, 5 attempts, atomic single use, both reports updated |

**Orchestrator** (`server/agents/orchestrator.js`): every step is an `AgentRun` with a unique idempotency key (`agent:scope`), timestamps, decision, attempts, events and errors. Duplicate or parallel triggers skip; failures retry with backoff; stale `running` rows are recovered. The pipeline runs **inside the request** so Cloud Run keeps CPU allocated; no in-memory queue or local disk is used. The dashboard shows the persisted timeline (polling).

### Demo fallbacks (always labelled in the UI and `/api/health`)
* No `GEMINI_API_KEY`: keyword-based extraction, attribute+token similarity (no embeddings, no image comparison).
* No Cloudinary config: photos re-encoded to 640px WebP and stored as data URIs in MongoDB.

### Privacy model
Only the report author receives the exact coordinates and place name. Public responses carry coordinates rounded to ~1 km (`publicLocation`). Stored private evidence stays on the server for ownership verification. Uploaded images are signature-checked, re-encoded (EXIF/GPS stripped) and treated as untrusted AI input.

## API (all under `/api`; mutating calls need `x-csrf-token` = `csrf` cookie)
| Method & path | Purpose |
|---|---|
| `GET /health`, `GET /stats` | Health + AI/storage mode; real database counts |
| `POST /auth/register · /login · /logout`, `GET/PATCH /auth/me` | Sessions (HTTP-only JWT cookie, bcrypt cost 12) |
| `POST /items/upload` | Image upload + cached AI extraction |
| `GET /items` (q, type, category, status, from, to, lat, lng, radiusKm, page, limit) | Discovery (public projection) |
| `POST /items`, `GET /items/mine`, `GET /items/:id`, `PATCH /items/:id/status`, `POST /items/:id/rerun` | Reports + pipeline |
| `DELETE /items/:id` | Owner-only report deletion, blocked during active recovery. Completed handovers retain the deleted report's case number and title. |
| `GET /matches/mine`, `GET /matches/:id`, `POST /matches/:id/dismiss` | Match comparison |
| `POST /verification`, `GET /verification/mine`, `GET /verification/:id`, `POST /verification/:id/answer`, `POST /verification/:id/review` | Ownership verification |
| `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all` | In-app notifications |
| `GET /recoveries/mine`, `GET /recoveries/:id`, `POST /recoveries/:id/otp`, `POST /recoveries/:id/confirm`, `GET/POST /recoveries/:id/messages` | Handover |
| `GET /agents/runs?itemId=` | Persisted agent timeline |

## Local setup
```bash
cp .env.example .env            # fill MONGODB_URI and JWT_SECRET at minimum
npm install && npm --prefix client install
npm run seed                    # fictional demo reports + accounts (asha/ravi/meera@demo.retrace.test)
npm run dev:server              # http://localhost:8080
npm run dev:client              # http://localhost:5173 (proxies /api)
```
Seed password defaults to `Demo#Retrace2026` (override with `DEMO_PASSWORD`). Seeded data is flagged `isDemo` and replaced on each run.

**Try the full journey:** sign in as `asha@…` → open *Potential matches* → compare the wallet → *This is mine. Verify*. Answer with: `Asha V`, `dog on a beach`, `two 500 rupee notes`. Sign in as `ravi@…` to chat and enter the owner's code to complete.

## Tests, lint, build
```bash
npm test          # Vitest + Supertest (server) and Vitest + React Testing Library (client)
npm run lint
npm run build     # production client build
```
Server tests mock external APIs and the agent store; **they do not require a database**. The matching maths, OTP, verification, privacy projection, CSRF/auth/validation and orchestrator idempotency are covered. Flows that need a live MongoDB (geo queries, unique indexes, full pipeline) are verified manually against Atlas via the seed script.

## Deploy to Google Cloud Run
1. **MongoDB Atlas:** create a free cluster → Database Access user → Network Access: allow `0.0.0.0/0` (Cloud Run has no fixed egress IP; use a strong password) → copy the SRV string into `MONGODB_URI`.
2. **Gemini:** create a key at <https://aistudio.google.com/apikey>.
3. **Cloudinary:** copy cloud name, API key and secret from the dashboard.
4. **Secrets:**
```bash
export PROJECT_ID=your-project REGION=asia-south1
gcloud config set project $PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
printf '%s' 'mongodb+srv://…' | gcloud secrets create MONGODB_URI --data-file=-
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))" | tr -d '\n' | gcloud secrets create JWT_SECRET --data-file=-
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))" | tr -d '\n' | gcloud secrets create OTP_SECRET --data-file=-
printf '%s' 'GEMINI_KEY' | gcloud secrets create GEMINI_API_KEY --data-file=-
printf '%s' 'cloud-name' | gcloud secrets create CLOUDINARY_CLOUD_NAME --data-file=-
printf '%s' 'api-key'    | gcloud secrets create CLOUDINARY_API_KEY --data-file=-
printf '%s' 'api-secret' | gcloud secrets create CLOUDINARY_API_SECRET --data-file=-
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')
for s in MONGODB_URI JWT_SECRET OTP_SECRET GEMINI_API_KEY CLOUDINARY_CLOUD_NAME CLOUDINARY_API_KEY CLOUDINARY_API_SECRET; do
  gcloud secrets add-iam-policy-binding $s --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" --role=roles/secretmanager.secretAccessor
done
```
5. **Deploy** (one service, builds the multi-stage Dockerfile with Cloud Build):
```bash
./cloudrun.sh      # or: gcloud run deploy retrace --source . --region $REGION --allow-unauthenticated --port 8080 --set-env-vars NODE_ENV=production --set-secrets MONGODB_URI=MONGODB_URI:latest,JWT_SECRET=JWT_SECRET:latest,OTP_SECRET=OTP_SECRET:latest,GEMINI_API_KEY=GEMINI_API_KEY:latest,CLOUDINARY_CLOUD_NAME=CLOUDINARY_CLOUD_NAME:latest,CLOUDINARY_API_KEY=CLOUDINARY_API_KEY:latest,CLOUDINARY_API_SECRET=CLOUDINARY_API_SECRET:latest
```
6. **Verify:** `curl $(gcloud run services describe retrace --region $REGION --format 'value(status.url)')/api/health`. Seed demo data once from your machine with the same `MONGODB_URI` in `.env`: `npm run seed`.

Secrets are enabled with Secret Manager only; nothing is committed. The Cloud Run `--timeout 120` covers the in-request pipeline.

## GitHub constraints
```bash
git init -b main && git add . && git commit -m "RETRACE"
git remote add origin https://github.com/<you>/retrace.git && git push -u origin main
git branch -a                       # must list only main
git count-objects -vH               # size-pack + size must be well under 10 MB
git ls-files | xargs du -ch | tail -1
```
`.gitignore` excludes `node_modules`, builds, uploads and `.env`. The app ships no raster assets; item art is inline SVG and user photos live on Cloudinary. Submit the URL ending in `.git`.

## Known limitations
* Landing imagery uses inline SVG "evidence plates" and real user photos rather than stock photography (no unverified remote URLs); swap in optimised remote images in `Landing.jsx` if wanted.
* Agent timeline uses 1-shot fetch/refresh rather than SSE. Chat polls every 5 s.
* `bcryptjs` (pure JS bcrypt) is used instead of native `bcrypt` to avoid build toolchains in Docker.
* Gemini model names are configurable (`GEMINI_MODEL`, `GEMINI_EMBED_MODEL`); check current availability.
