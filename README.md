# Passline

[Live demo](https://passline-tau.vercel.app) · [Sign in](https://passline-tau.vercel.app/#/login) · [Create an account](https://passline-tau.vercel.app/#/register)

[![Check Passline](https://github.com/manishpatel00/Paasline/actions/workflows/check.yml/badge.svg)](https://github.com/manishpatel00/Paasline/actions/workflows/check.yml)

Passline lets people find events, reserve general admission tickets, and cancel before the start time. Organizers can publish events, adjust inventory and review attendee lists. A downloaded PDF carries a QR code that checks the current booking status, including after cancellation.

![Passline landing page](screenshots/landing.png)

The Bengaluru lineup is fictional. Prices use INR and the interface displays IST. **Demo checkout makes a real database reservation without charging money.** The QR represents the entire group. It verifies a reservation until the event starts and does not track admission or prevent a second scan.

## Deploy on Vercel

Import the repository with the Vite preset and Node.js 24. Configure encrypted production variables for `DATABASE_URL` (pooled PostgreSQL), `DIRECT_URL` (direct migration connection), `JWT_SECRET` (at least 32 random characters), `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Set `SEED=0` for an empty catalogue. Production builds apply migrations and provision the first admin and sample events. Use a separate database and secrets for previews and migrate those separately. Never expose these variables with the VITE_ prefix.

## Quick start

Clone the GitHub repository or replace the first command with `git clone Manish-Kumar.bundle passline`. The GitHub path is spelled **Paasline**. The product is **Passline**.

```sh
git clone https://github.com/manishpatel00/Paasline.git passline
cd passline
cp .env.example .env
openssl rand -hex 32
```

Set JWT_SECRET in .env to the generated value. For access to **Manage**, set ADMIN_PASSWORD to a unique local password (8–72 bytes). Keep the file private. Use Docker with the Compose v2 plugin.

```sh
docker compose up --build
```

Open [Passline](http://localhost:3000), [Swagger UI](http://localhost:3000/docs/) or the [OpenAPI document](http://localhost:3000/openapi.json). Compose waits for PostgreSQL, applies the migration and starts the app. Stop it with `docker compose down`. The named volume retains the data.

### Local Node development

Use Node 24.16+ and npm. Instead of starting the web container, run the following with the same .env.

```sh
docker compose up -d --wait db
npm ci
npm run migrate
npm run build
npm start
```

In another terminal, run `npm run dev` for Vite hot reload. Vite proxies the API to port 3000. Tests run against a real PostgreSQL instance, so keep the database running. A separate PostgreSQL 16 instance also works. Set DATABASE_URL and grant the test user permission to create disposable schemas.

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | Prisma connection string. Defaults in .env.example are for the local development database on port 5438. Compose uses its internal service name |
| JWT_SECRET | Required. At least 32 random characters, shared across app instances |
| ADMIN_EMAIL | Initial administrator email, default admin@passline.local |
| ADMIN_PASSWORD | Optional. Creates the first admin during startup. Subsequent restarts do not reset the password |
| SEED | Set to 0 to skip fixtures. An empty database otherwise receives nine upcoming events with relative dates |
| PORT | HTTP port, normally 3000 |

The new database starts independently of the prototype's SQLite file. Earlier demo users and bookings are not imported. The included Compose settings are for local development. Use managed credentials, TLS, backups and durable storage before operating a public service.

## Try the journeys

On the homepage, open any poster and use the arrows to browse designs. **Create a similar event** prefills an editable name, category and photo for admins. Publishing still requires the full event form.

1. Select **Discover Events** or scroll to the catalogue. Search by venue, filter by category, date, price and availability, or save an event in this browser.
2. Open an event and choose a ticket count. Sign in or register to review the total and confirm. Open **See your ticket**, then download the PDF.
3. Scan the QR on a device that can reach the same app origin. A localhost URL only works on the machine running the service. Open **My bookings**, cancel the reservation and check the same QR again.
4. Sign in with the configured admin identity. Open **Manage** for event counts, total bookings including cancellations, remaining upcoming inventory, attendee lists, editing, adding seats and deletion.

| Details | Review | Checkout | Confirmation |
| --- | --- | --- | --- |
| ![Details](screenshots/details.png) | ![Review](screenshots/review.png) | ![Checkout](screenshots/checkout.png) | ![Success](screenshots/confirmation.png) |

| Mobile home | Digital ticket | My bookings | Cancellation |
| --- | --- | --- | --- |
| ![Home](screenshots/landing-mobile.png) | ![Ticket](screenshots/ticket.png) | ![Bookings](screenshots/bookings.png) | ![Cancellation](screenshots/cancel.png) |

[Interactive invitations](screenshots/invitations.png) · [Poster preview](screenshots/invitation-preview.png) · [Discover](screenshots/discover.png) · [Sign in](screenshots/login.png) · [Registration](screenshots/register-tablet.png) · [Mobile registration](screenshots/register.png) · [Event directory](screenshots/directory.png) · [Mobile sign-in](screenshots/login-mobile.png) · [Desktop landing page](screenshots/landing.png) · [Organizer dashboard](screenshots/manage.png)

## Architecture

- **src/** contains a React SPA using TypeScript, Tailwind, Lucide, React Router, React Hook Form and Zod. TanStack Query handles organizer queries and live ticket verification. The small catalogue is filtered and paginated locally. The API can also filter and paginate for larger clients.
- **server/app.ts** configures Express, JWT verification, bcrypt, role checks and error responses. Sessions are revocable on logout and expire in seven days. Customer signup cannot assign an admin role. Guest tokens permit only catalogue reads.
- **server/events.ts** implements the catalogue, inventory and booking transactions. **prisma/** defines PostgreSQL relations, indexes, unique constraints and checks. Admin views include historical events. Public lists contain upcoming events only.
- **src/ticket.tsx** renders review, checkout, confirmation and PDF tickets. A UUID identifies each booking. The QR status endpoint returns event details, quantity and status without customer identity or price. Treat the QR as private. The verification page refreshes every ten seconds.

### Why the last seat is safe

Each booking transaction locks its event row, checks any previous checkout key, validates the start time and quote, and conditionally decrements inventory only when enough seats remain. The database writes the booking, unit price and total in the same transaction. Amounts are stored in integer paise. A failed insert rolls back the seat change. Repeating a successful request with the same customer, key and payload returns the original record.

Cancellation obtains the same event lock, then conditionally changes **CONFIRMED** to **CANCELLED**. Only the owner can perform that transition, and only before the event starts. Only one competing request can restore the seats. Available inventory cannot exceed capacity. Deletion is soft, preserves cancelled history, reserves the normalized event code and refuses events with confirmed tickets.

## HTTP API

Prefix paths with /api. Send JSON and use `Authorization: Bearer <token>`. Registration and login return a user and a token. The [interactive contract](http://localhost:3000/docs/) lists schemas and parameters.

| Route | Access and inputs |
| --- | --- |
| POST /auth/register · POST /auth/login | Email and password, plus name for registration |
| POST /auth/guest · POST /auth/logout | Read-only discovery token or revoke current account session |
| GET /events · GET /events/:id | Catalogue list and details |
| GET /events/search | q, name, venue, category, from, to, minPrice, maxPrice, page and limit. Use inclusive ISO timestamps with offsets and INR amounts |
| POST /events · PUT /events/:id | Admin create or partial update. Seats can only be set on creation |
| DELETE /events/:id · POST /events/:id/add-seats | Admin removal or capacity increase with a positive integer seats |
| POST /events/:id/book | Customer or admin. Positive integer tickets, optional expectedPrice and optional Idempotency-Key header |
| GET /bookings/me · POST /bookings/:id/cancel | Owner history and cancellation |
| GET /admin/overview · GET /events/:id/bookings | Admin metrics and attendee list |
| GET /tickets/:reference | Public status lookup by opaque UUID |

Example event body

```json
{"code":"BLR-MIC","name":"Open Mic","description":"An evening of new voices.","venue":"Town Hall, Bengaluru","category":"Comedy","date":"2030-12-18T19:00:00+05:30","price":349.50,"seats":80,"image":8}
```

The image index selects one of 15 bundled photos. Errors contain an error string. Validation returns 400, missing or expired authentication 401, permission failures 403, missing resources 404 and conflicts 409.

## Tests and delivery

```sh
npm test
npm run coverage
npm run build
npx playwright install chromium
npm run e2e
```

Use `CHROMIUM=/usr/bin/chromium` for a system browser. Set `SHOTS=1` to update screenshots. Set `CHECK_PDF=1` with Poppler's pdftoppm installed to compare the PDF's QR with the browser QR. Browser tests use their own server and random admin password. Each run migrates an isolated PostgreSQL schema and drops it on completion.

[Measured test output](docs/test-report.txt) · [Implementation plan and research](docs/plan.md) · [GitHub Actions](.github/workflows/check.yml)

Vitest measures modules imported by Supertest and React Testing Library. Browser-only screens and startup are exercised separately by Playwright and excluded from those percentages. CI builds the project and runs both suites. Successful main pushes also package the Docker image as a short-lived workflow artifact. Public hosting is not configured.

## My AI Usage

OpenAI Codex read the brief, researched event platforms, wrote tests and application code, ran PostgreSQL and browser checks, reviewed screenshots, fixed defects and prepared this repository. The original AI-generated poster sheet is archived in docs. The eleven interactive designs now use live text, CSS and inline SVG. The redesigned homepage uses custom SVG and Canvas artwork, drawing on the supplied reference images and [Owl-Listener’s typography and animation skills](https://github.com/Owl-Listener/designer-skills). This was substantial AI authorship across the stack. The prompts directory contains supplied text and a manual copy of the visible conversation because the workspace lacked a native export. Personal contact information and private preview identifiers are redacted for publication.

Running the generated tests against real services exposed mistakes that visual inspection missed. One early implementation let organizers increase available seats without counting previously sold tickets. Cancelling later could then exceed the limit. A regression test led to explicit capacity accounting. An early catalogue commit also claimed green before two failures were fixed in the following commit. Re-running tests provided stronger evidence than relying on the commit label.

The candidate should review the code and be able to explain these choices. Before a public rollout, prioritize rate limiting, stronger browser token storage, monitoring and a deployment-specific admission policy. Saved hearts are local to a browser profile. Community cards are category shortcuts.

The event catalogue uses [Unsplash](https://unsplash.com/license) photos. Line N in [photos.txt](docs/photos.txt) identifies public/N.jpg at https://images.unsplash.com/photo-{id}. The login image is [an Unsplash concert photo](https://images.unsplash.com/photo-1509824227185-9c5a01ceba0d). Anton, Caveat, Inter, Geist, Geist Mono and Fraunces are distributed through Fontsource. Research references are listed in the implementation plan.
