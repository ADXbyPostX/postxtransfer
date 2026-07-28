# postxtransfer

Cinema delivery portal. PostX operations send DCPs and packages; cinemas
download them as folder trees, ready to ingest.

Two ways in:

- **Registered clients** — an admin creates the client and issues an activation
  key; the client redeems it at `/activate` to create their login, and every
  delivery addressed to them appears in `/portal`.
- **Temporary links** — an admin mints a link from a delivery. It previews the
  files and downloads without any account, and expires in hours.

Content is stored and forwarded through S3 rather than sent peer to peer.
Browser P2P (WebRTC) can't background, resume, or beat its own throughput
ceiling, so a 300 GB DCP would mean both machines pinned online for hours.
There is a seam for it in the compose UI — `transport` on the delivery, and a
disabled "Direct send" option — for a later phase covering KDMs and trailers.

## Testing locally, with no cloud project

The repo ships configured against the Firebase emulator suite, so accounts,
clients, activation keys and share links all work offline. The `demo-` project
prefix in `.env.local` is what tells Firebase no real project exists — nothing
in that file is a credential and nothing reaches Google.

```bash
npm run emulators      # terminal 1 — needs JDK 21+ (JAVA_HOME=$(brew --prefix openjdk@21))
npm run dev            # terminal 2 — http://localhost:3001
npm run bootstrap:admin  # once, while the emulators are running
```

Emulator state is imported from and exported to `.emulator-data`, so accounts
survive a restart. Emulator UI: <http://127.0.0.1:4000>.

S3 is a separate concern — until a bucket is configured, browsing the library,
uploading and downloading report themselves unavailable while everything else
works. Compose is the one flow that needs storage, because it picks content
from it.

Port 3001 rather than 3000: the legacy PostBox Admin app already binds 3000 on
this machine. `APP_BASE_URL` must match wherever the app actually runs, or
share links will point at the wrong app.

## Setup (real project)

### 1. Firebase

Create a project, then:

- **Authentication** → enable **Email/Password**.
- **Firestore** → create a database (production mode; the rules in this repo
  replace whatever it starts with).
- **Project settings → Your apps → Web** → copy the config into `.env.local`.
- **Project settings → Service accounts** → generate a private key, then:

  ```bash
  base64 -i service-account.json | tr -d '\n'
  ```

  Paste the result into `FIREBASE_SERVICE_ACCOUNT_B64`.

### 2. S3

Create a dedicated bucket (nothing else should share it).

**CORS** — browser uploads read the `ETag` off each part response, so exposing
it is not optional; without it a multipart upload can never be completed:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

**Lifecycle** — abort incomplete multipart uploads after 3 days, so an
abandoned upload doesn't quietly accrue storage.

**IAM** — one user, scoped to this bucket only:
`GetObject`, `PutObject`, `ListBucket`, `AbortMultipartUpload`,
`ListBucketMultipartUploads`.

### 3. Configure and run

```bash
cp .env.local.example .env.local   # then fill it in
npm install
npm run deploy:rules               # needs firebase-tools + .firebaserc
npm run bootstrap:admin            # creates the first admin, once
npm run dev
```

`bootstrap:admin` is a script rather than a route on purpose: an endpoint that
can mint admins is a permanent liability. Clear `BOOTSTRAP_ADMIN_PASSWORD` from
`.env.local` once you've signed in.

`.firebaserc` isn't committed — create it with your project id:

```json
{ "projects": { "default": "your-project-id" } }
```

## How it fits together

| Area | Where |
|---|---|
| Session verification | `src/lib/auth/session.ts` — `getSession()`, `requireRole()` |
| Route pre-filter | `src/proxy.ts` (Next 16's renamed middleware) |
| Firestore/S3 clients | `src/lib/firebase/`, `src/lib/s3.ts` |
| Delivery model & reads | `src/lib/data/deliveries.ts` |
| Download engine | `src/lib/download-engine.ts` |
| Security rules | `firestore.rules` |

Every page and route handler calls `getSession()` itself. Layouts do too, but
only as defence in depth — they don't re-run on client-side navigation, so a
layout check alone is not a gate. `src/proxy.ts` checks only that a session
cookie *exists*; it never verifies one.

The data model keeps delivery content immutable and puts all mutable state in
`deliveries/{id}/recipients/{recipientId}`. A resend is a new delivery, so it
cannot overwrite what a client has already pulled down. Assets live in
`assetPages` subcollection chunks rather than an array on the delivery, because
a feature DCP is thousands of objects and Firestore documents stop at 1 MiB.

`/api/presign` is the only door to content, for signed-in clients and
temporary-link guests alike. It refuses any key the delivery doesn't contain,
and returns an absolute expiry so the download engine can re-sign before a URL
lapses instead of failing mid-transfer.

## Known limits

- **Folder downloads need Chrome or Edge.** Writing a folder tree to disk uses
  the File System Access API. Other browsers fall back to downloading files one
  at a time, which is fine for a KDM and impractical for a DCP.
- **Uploads don't survive a closed tab.** Individual parts retry, but the
  upload id lives in the page. Cross-session resume would mean persisting it in
  IndexedDB.
- **Verification checks sizes, not hashes.** Streaming SHA-1 isn't available in
  the browser, so PKL hash checking is a later phase — the UI says "checking
  file sizes" because that is what it does.
- **Revoking a link doesn't kill URLs already issued.** They die on S3's clock;
  guest presigns are deliberately short (15 minutes) to keep that window small.
- **Progress is self-reported** by the recipient, so treat it as a status
  indicator rather than a receipt.
- **Rate limiting is per process.** Fine behind one instance; put a WAF in front
  before exposing this widely.
- **Keys and links are distributed by hand.** Nothing sends email.

## Scripts

```bash
npm run dev              # dev server
npm run build            # production build
npm run typecheck        # tsc --noEmit
npm run lint             # eslint
npm run bootstrap:admin  # one-time first admin
npm run deploy:rules     # push firestore.rules + indexes
```
