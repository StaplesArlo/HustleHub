# Atlegang Part 3 Docker and Logging

## Scope and result

Atlegang's Part 3 lane supplies the container platform and structured security logging used by the rest of HustleHub+. The three-service Docker design keeps MongoDB and the API private and exposes only the nginx frontend over HTTPS. The logging design gives every request a correlation ID, records the security-relevant events required by the work split, and can forward the same JSON records to Axiom without recording passwords, tokens, request bodies, cookies or Authorization headers.

The Part 2 lecturer correction is included in this branch: a client creates a pending booking request, not a confirmed booking. Only the freelancer assigned to the gig can accept or reject it. A transaction is created only after acceptance. Gigs themselves remain freelancer-owned resources: clients may browse and book active gigs but cannot create, edit or delete them.

## Docker architecture

| Container | Purpose | Reachable from laptop |
| --- | --- | --- |
| `frontend` | Builds the React app and serves it with unprivileged nginx. Terminates TLS, applies CSP and security headers, and proxies `/api` to the backend. | Yes, HTTP redirect on `8080` and HTTPS on `8443` |
| `backend` | Runs the Express API as the non-root `node` user. It receives HTTP only from nginx on the private Compose network. | No |
| `mongo` | Stores users, gigs, bookings and transactions in the named `mongo-data` volume. | No |

Health checks and `depends_on` conditions prevent the frontend from being reported ready before MongoDB and the API are healthy. Neither certificate nor `.env` is copied into an image. Compose mounts `backend/config/ssl` read-only into nginx, and only nginx publishes ports.

## Run the container stack

1. Start Docker Desktop and wait until it reports that the engine is running.
2. Install the new Part 3 logging packages and update `backend/package-lock.json`:

   ```powershell
   cd backend
   npm install
   cd ..
   ```

   Commit the resulting lockfile with the Part 3 code. Do not edit a lockfile by hand.

3. Generate the local TLS certificate:

   ```powershell
   cd backend
   npm run generate-cert
   cd ..
   ```

4. Create the ignored root environment file and replace every placeholder:

   ```powershell
   Copy-Item .env.docker.example .env
   notepad .env
   ```

5. Build and start all three services:

   ```powershell
   docker compose up --build --wait
   docker compose ps
   ```

6. Open `https://localhost:8443`. The first visit may show a warning because the development certificate is self-signed.
7. Stop the stack without deleting MongoDB data:

   ```powershell
   docker compose down
   ```

   Add `-v` only when the group intentionally wants to delete the Docker database volume and all of its data.

## Structured logging

`backend/utils/logger.js` configures Pino and pino-http. `LOG_LEVEL` selects the minimum severity. A supplied `X-Request-Id` is accepted only when it matches a short safe character allow-list; otherwise the API creates a UUID. The selected ID is returned as `X-Request-Id`, included in request logs and attached to application events so one action can be followed across nginx, Express and Axiom.

The helper `logEvent(req, event, details)` is the shared interface for controllers and middleware. `hashEmail(email)` produces a keyed SHA-256 HMAC using `LOG_HASH_SECRET` (or the JWT secret as a fallback), so authentication events can be correlated without sending an address to the logging platform.

Events currently recorded:

| Event | When it is written |
| --- | --- |
| `gig.created`, `gig.updated`, `gig.deleted` | A freelancer changes one of their own gigs |
| `booking.created`, `booking.rejected`, `booking.cancelled` | A booking request changes state |
| `transaction.created`, `transaction.refunded` | A freelancer accepts a booking or a confirmed booking is cancelled |
| `access.denied` | Any API reply has status 401 or 403 |
| `rate_limit.hit` | General, authentication or booking limiter blocks a request |
| `admin.user.deactivated`, `admin.user.activated` | An administrator changes an account's active state |
| `error.unhandled` | An unexpected server error becomes the safe general 500 response |

Pino redaction removes common password, token, cookie and Authorization fields as a final safety net. Request serializers include only request ID, method, path and client IP. Query strings, headers and bodies are excluded. Error stacks are kept in the server/Axiom record but never returned to the browser.

## Axiom setup

1. Create an Axiom dataset for HustleHub+.
2. Create an ingest-only API token restricted to that dataset.
3. Put the values only in the ignored root `.env`:

   ```dotenv
   AXIOM_TOKEN=your-ingest-token
   AXIOM_DATASET=hustlehub-logs
   AXIOM_EDGE=eu-central-1.aws.edge.axiom.co
   ```

   Use `us-east-1.aws.edge.axiom.co` instead when the dataset is in the US region.

4. Restart the backend container. Logs remain on stdout and are also sent to Axiom when both token and dataset are configured.
5. Create dashboard panels for `auth.login.failed`, `booking.created` and `error.unhandled`, grouped into one-hour intervals.
6. Create a monitor that alerts when at least 10 `auth.login.failed` events occur within five minutes. The login event is added by Arlo through the same `logEvent` helper.

The Axiom token must never appear in GitHub, screenshots, terminal history, Postman or the demonstration video.

## Verification and evidence

Run the automated checks:

```powershell
cd backend
npm test
npm run lint
cd ..\frontend
npm test
npm run build
```

### Verified integration result (6 November 2026)

The merged Part 3 working copy was verified locally before handoff:

- Backend lint passed; 10 Jest suites and all 85 backend tests passed.
- All 13 Vitest files and all 59 frontend tests passed; the Vite production build completed successfully.
- The combined six-part Newman collection completed 95 executed requests and 202 assertions with zero failures through `https://localhost:8443`.
- `npm audit --omit=dev` reported zero production dependency vulnerabilities in both backend and frontend.
- Compose reported MongoDB, backend and frontend healthy. The backend ran as UID 1000 (`node`) and nginx ran as UID 101 (`nginx`).
- MongoDB persistence verification found saved users, gigs, bookings and transactions. New client bookings remained `pending`, and a transaction existed only for the booking accepted by its assigned freelancer.
- The backend image contained neither `.env` nor the private TLS key.

Trivy is intentionally owned by the CI/CD lane in the team split. A local Trivy container was downloaded, but Docker Desktop did not expose its local image store to that scanner container; the pipeline must retain the two image scan commands and upload its successful report as the submission evidence.

Capture the following evidence after the Docker engine and Axiom account are available:

1. `docker compose ps` showing `mongo`, `backend` and `frontend` healthy.
2. HustleHub+ open at `https://localhost:8443`.
3. Browser developer tools showing CSP, HSTS and `X-Request-Id` response headers.
4. An Axiom stream entry for `booking.created` with a request ID but no sensitive headers or body.
5. The Axiom dashboard with failed logins, bookings and errors per hour.
6. The Axiom monitor configured for 10 failed logins in five minutes.
7. MongoDB evidence showing a pending booking, then the same booking confirmed with one transaction only after freelancer acceptance.

### Captured Docker and Axiom evidence (8 November 2026)

The following screenshots record the healthy container stack and the configured Axiom monitoring:

1. [Docker Compose services healthy](screenshots/p3-01-docker-compose-healthy.png) shows MongoDB, the backend and the frontend reporting healthy.
2. [Axiom incoming events](screenshots/p3-02-axiom-incoming-events.png) shows structured `/api/health` events arriving in the `hustlehub-logs` dataset with request IDs.
3. [Axiom security dashboard](screenshots/p3-03-axiom-security-dashboard.png) shows the HustleHub Security Monitoring dashboard.
4. [Axiom failed-login monitor](screenshots/p3-04-axiom-failed-login-monitor.png) shows the critical threshold of 10 failed logins within the monitoring window.

## Security review rows

| Threat | Control and location | Test or evidence | Remaining risk |
| --- | --- | --- | --- |
| Sensitive information disclosure through logs | Safe serializers and Pino redaction in `backend/utils/logger.js`; emails represented by keyed hashes | Logger tests, Axiom stream inspection and secret scan | A future developer could choose a misleading field name that is not on the redaction list; event reviews remain necessary |
| Missing detection and response | Named security events sent to Axiom, a dashboard and a failed-login monitor | Trigger an event and show it in Axiom within one minute; capture monitor configuration | Monitoring depends on Axiom availability and correct token configuration |
| Exposed internal services | Compose publishes only nginx; MongoDB and backend use the private application network | `docker compose ps`, host port scan and successful browser/API flow through nginx | A Docker host compromise can still reach container networks and volumes |
| Secret or certificate baked into an image | `.dockerignore` excludes `.env`, PEM files and SSL directories; certificate is mounted read-only at runtime | Inspect image history and run a secret scan | A secret can still leak if copied into a different tracked file |

## Team handoff

Arlo can import `logEvent` and `hashEmail` from `backend/utils/logger.js` for `auth.login.succeeded`, `auth.login.failed`, `auth.lockout` and `auth.register`. Khumo can run the root Compose stack in the pipeline, scan the `hustlehub-backend:local` and `hustlehub-frontend:local` images, run Newman through `https://localhost:8443`, and save `docker compose logs` as evidence.

## Before committing and pushing

1. Run `npm ci` in `backend` and `frontend`. The refreshed backend lockfile already contains the Part 3 logging dependencies and the available non-breaking production security updates. Do not edit either lockfile manually.
2. Confirm that `.env`, `backend/config/ssl/*.pem`, `node_modules`, `coverage` and Axiom tokens are not staged.
3. Run `npm test` and `npm run lint` in `backend`, then `npm test -- --run` and `npm run build` in `frontend`.
4. Run `docker compose config`, followed by `docker compose up --build --wait` and `docker compose ps`.
5. Capture the seven evidence items listed above. In particular, demonstrate MongoDB persistence and the corrected pending-to-accepted booking flow.
6. Review the staged diff before committing. The commit must contain source, tests, Docker configuration and documentation, but no secrets, generated certificate, coverage report or `node_modules`.
