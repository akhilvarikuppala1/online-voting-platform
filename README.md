# Votely

Votely is a premium React + Firebase online voting platform for colleges, clubs, organizations, and communities. It includes a responsive voter workspace, a full administrator control center, real-time-ready Firebase integration, a secure ballot flow, and a polished demo mode for product exploration.

## What is included

- Modern public landing page, animated sign-in/register screens, light/dark mode, responsive sidebar, mobile navigation, search, dialogs, skeleton-style loading, and toast feedback.
- Voter experience: election discovery, candidate details, secure three-step voting confirmation, optional biometric prompt, voting history with table/timeline views, profile editing, account settings, notifications, and administrator requests.
- Admin experience: community analytics, participation charts, election lifecycle workspace, candidate-aware election creator, member management, promotion/revocation workflow UI, request review, downloadable CSV results, printable PDF-ready results, and audit logs.
- Firebase Authentication (email/password and Google), Firestore profile hydration, Firebase Storage initialization, real-time listeners, and Cloud Function client wrappers.
- Production security scaffolding: Firestore and Storage rules, Firestore indexes, and callable Cloud Functions that protect voting, tallying, lifecycle actions, admin approval, custom claims, notifications, results, and audit logs.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL Vite prints. The product opens at the landing page. Use **Voter demo** or **Admin demo** on the landing/sign-in screen to explore every workflow without changing live data.

```bash
npm run build
```

## Firebase setup

1. Create a Firebase project and enable **Email/Password** and **Google** sign-in in Firebase Authentication.
2. Copy `.env.example` to `.env.local` and provide your Firebase web app settings. The existing fallback configuration is retained only so the current development project continues to load; environment variables should be used for deployed environments.
3. Install the Firebase CLI, authenticate, and select your project:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use <your-project-id>
   ```

4. Install function dependencies and deploy the secure backend:

   ```bash
   cd functions
   npm install
   cd ..
   firebase deploy --only firestore:rules,firestore:indexes,storage,functions
   ```

5. Enable **App Check** for your production web app before deploying. The callable Functions enforce App Check by default.

## Security model

The browser UI is intentionally not the authority for sensitive changes.

- Every new account is created as a **voter**. The old self-selectable administrator signup path has been removed.
- Firestore rules deny client writes to elections, votes, results, activity logs, notifications, and admin requests.
- `functions/index.js` uses the Admin SDK for trusted transactions. `castVote` validates account status, election schedule/status, candidate membership, and a deterministic one-vote-per-user/election document ID before atomically updating the tally.
- Admin approval changes both the Firestore profile role and Firebase custom claims. Clients must refresh their ID token after promotion to acquire the new claim.
- User profile edits are limited by rules to a strict safe-field allowlist.
- Activity logs are server-created and audit sensitive actions.
- Storage rules limit avatars and candidate/election images by owner/admin, content type, and size.

### Important privacy note

The supplied history UI stores a voter’s chosen candidate because that was part of the requested feature set. For a secret ballot, separate eligibility records from anonymous ballots and show only participation receipts in the voter history. Do not expose candidate selections to election administrators.

### WebAuthn note

The UI offers a device-biometric confirmation experience. For a legally binding biometric factor, add server-created WebAuthn challenges and server-side assertion verification (credential public key, counter, RP ID, and origin) in a dedicated Cloud Function. A browser-only prompt is not sufficient proof by itself.

## Project map

```text
src/
  App.jsx          Product routes, responsive UI, voter/admin workflows
  demoData.js      Rich local demo data used by the safe exploration mode
  firebase.js      Auth, profile, real-time subscription, callable-function API
  firebaseConfig.js Environment-aware Firebase web config
  styles.css       Tailwind-enabled premium design system and responsive UI
functions/
  index.js          Trusted callable Firebase backend
firestore.rules     Client Firestore authorization policy
storage.rules       Firebase Storage authorization policy
```

## Core collections

| Collection | Purpose |
| --- | --- |
| `users` | Profiles, account status, notification preferences, mirrored role |
| `elections` | Election definition, lifecycle state, candidates, aggregate count |
| `votes` | Deterministic per-voter ballot receipts written only by `castVote` |
| `adminRequests` | Administrator access applications and review record |
| `notifications` | Server-created user notifications |
| `activityLogs` | Immutable audit events |
| `results` | Published aggregate outcomes |

## Before a production launch

- Replace the development Firebase fallback with environment-only configuration and restrict the Firebase API key by allowed web origins.
- Deploy the supplied rules and Functions; do not use permissive starter rules or client-side tally writes.
- Configure App Check, authorized sign-in domains, Firebase backups, monitoring/alerts, and organization-specific data retention.
- Decide whether ballots are secret, then adapt the data model before collecting real votes.
- Perform an accessibility audit and independent security review appropriate to the election’s legal and organizational requirements.
