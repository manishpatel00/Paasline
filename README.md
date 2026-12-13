# Passline

A Bengaluru event marketplace for the Incubyte ticket booking kata. Browse shows, save interesting events, reserve tickets and manage cancellations. Organizers can create and edit listings, release additional seats and remove events. The catalogue is fictional. Booking confirms a reservation without processing a payment.

![Passline home](docs/landing.png)

The dark homepage uses [Luma](https://luma.com/) as a design reference supplied by the user. Open **Discover Events** for the full catalogue, or select a category or community to start with filtered results. Community cards are curated category shortcuts. The organizer button requires admin access. Get the App explains how to add the website to a phone’s home screen.

[Mobile homepage](docs/landing-mobile.png) · [Event discovery](docs/discover.png)

## Run locally

Use Node.js 24.16+ (tested on 24.22.3) and npm. SQLite ships with Node. From the folder containing the bundle, run the following in a POSIX shell.

```sh
git clone Manish-Kumar.bundle passline
cd passline
npm ci
npm run build
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='replace-with-a-long-local-password' npm start
```

Visit http://localhost:3000. Express serves both the built SPA and the API. Sign in with the supplied admin details to see **Manage**. For a customer account select **Sign in → Create account**. You can also start with just `npm start` for customer use. The admin variables create the first administrator on startup only. Changing them later won't reset the existing account.

For hot reload keep the API running on port 3000 and use `npm run dev` in a second terminal. Open Vite's printed URL. It proxies /api to Express.

| Variable | Default | Meaning |
| --- | --- | --- |
| PORT | 3000 | HTTP port |
| DB_FILE | passline.db | Persistent SQLite file. Use a new path for a fresh catalogue |
| SEED | 1 | Set to 0 for an empty database. Fixtures load only when the events table is empty |
| ADMIN_EMAIL | admin@passline.local | Initial administrator email |
| ADMIN_PASSWORD | unset | At least eight characters. Omit to skip admin creation |

Sample shows start 3–18 days after initialization. The browser shows India time and INR. Saved hearts are shared by users of the same browser profile. Bookings belong to the authenticated account.

## Verification

```sh
npm test
npm run coverage
npm run build
npx playwright install chromium
npm run e2e
```

On Linux you can use `npx playwright install --with-deps chromium` or provide an installed executable with `CHROMIUM=/usr/bin/chromium npm run e2e`. Set SHOTS=1 to refresh the screenshots. Both suites use disposable disk databases. Browser tests start their own server on an ephemeral port. GitHub Actions runs these checks on push and pull request.

[Recorded test output](docs/test-report.txt) includes 14 passing HTTP tests, the production build and two passing Chromium journeys. The coverage figure applies to app.ts and events.ts. The browser suite exercises startup and UI separately. It checks mobile overflow at 390 pixels, account creation, two-ticket checkout, cancellation, search, favourites, price filtering and all four administrator actions.

## Contract

POST /api/auth/register accepts name, email and password. POST /api/auth/login accepts email and password. Both return a user and an opaque token. Send `Authorization: Bearer <token>` on protected requests. Registered sessions expire after seven days. POST /api/auth/logout revokes a session. POST /api/auth/guest supplies a read-only catalogue token for browsing before sign-in.

| Method and path under /api | Access | Inputs |
| --- | --- | --- |
| GET /events | Catalogue | Upcoming events by start time |
| GET /events/search | Catalogue | q, name, venue, category, from, to, minPrice, maxPrice. Bounds are inclusive ISO timestamps and INR amounts |
| POST /events | Admin | Event JSON below |
| PUT /events/:id | Admin | Any editable fields except seats and id |
| DELETE /events/:id | Admin | Removes a listing without confirmed bookings |
| POST /events/:id/add-seats | Admin | Positive integer seats |
| POST /events/:id/book | Account | Positive integer tickets, optional expectedPrice |
| GET /bookings/me | Account | Most recent first, including cancellations |
| POST /bookings/:id/cancel | Owner | Before the event begins, once |

```json
{
  "code": "BLR-DEMO",
  "name": "Open Mic",
  "venue": "Town Hall, Bengaluru",
  "category": "Comedy",
  "date": "2030-12-18T19:00:00+05:30",
  "price": 349.50,
  "seats": 80,
  "image": 8
}
```

Image is an optional index from 1 to 15. Errors have an error string. Validation returns 400, missing authentication 401, forbidden actions 403, missing records 404 and state conflicts 409.

## Engineering notes

- Express handles HTTP, Zod checks payloads, and prepared SQLite queries store accounts, sessions, inventory and booking history. Passwords use salted scrypt. Only token digests are persisted on the server.
- A booking acquires a SQLite write transaction, checks the start time and quoted price, decrements available seats conditionally, then writes the booking. An exception rolls back both changes. Totals are recorded in integer paise. Cancellation checks ownership, status and time under the same lock before restoring seats.
- Event codes are trimmed and uppercased. Soft deletion preserves history and reserves codes. Confirmed bookings block deletion. Capacity is capped at ten million seats including confirmed tickets. Clients cannot overwrite inventory through event edits.
- The SPA filters a small catalogue locally and refreshes every 30 seconds and after mutations. The API independently supports combined filters. For a larger catalogue, move the UI to paginated server queries. Before public production use, plan HTTPS, session storage hardening, throttling, backups, idempotent retries and operational monitoring. SQLite here targets a single persistent host.
- Git history records failing tests, implementations and corrections. The first catalogue implementation commit was labelled green prematurely. Two failures remained until the next fix removed the read-only ID from validation and isolated the duplicate-code test.

## Screenshots

| Mobile discovery | Ticket selector | Booking history |
| --- | --- | --- |
| ![Mobile](docs/mobile.png) | ![Reserve](docs/reserve.png) | ![History](docs/bookings.png) |

![Organizer controls](docs/manage.png)

## References

[SQLite transaction modes](https://sqlite.org/lang_transaction.html) informed the write-lock choice. [RETURNING](https://www.sqlite.org/lang_returning.html) supports returning the changed record without another lookup. The [W3C dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) informed the native modal implementation. [Eventbrite Bengaluru](https://www.eventbrite.com/d/india--bengaluru/events/) was a discovery reference. Photos come from [Unsplash](https://unsplash.com/license). Line N in [the photo list](docs/photos.txt) identifies public/N.jpg at https://images.unsplash.com/photo-{id}. Inter is distributed through Fontsource and icons through Lucide.

## My AI Usage

OpenAI image generation produced the homepage invitation artwork. OpenAI Codex was the development agent for this session. It read the supplied assessment, looked up references, wrote the tests and implementation, selected demo imagery, ran the browser checks, inspected screenshots, corrected defects, prepared documentation and created the commits. This was substantial AI authorship across the stack. The user provided the goals and assessment materials.

The most useful feedback came from running tests against a real database. One example was a capacity check that ignored previously reserved tickets. A failing regression test demonstrated why the constraint had to include both available and booked seats. The premature green commit also shows why a commit label alone is weak evidence. Review the diff and rerun the checks. A candidate should personally review and understand this work before submission.

The prompts directory contains the supplied texts and a manual copy of the user-facing Codex conversation. No native chat export was available in this workspace.
