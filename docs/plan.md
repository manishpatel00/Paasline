# Passline delivery plan

Keep the fresh kata history and replace the SQLite prototype behind its tested HTTP contract. Do not overwrite existing SQLite files. Deploy to a fresh Postgres database.

1. Model Users, Sessions, Events and Bookings with Prisma, unique normalized codes, exact paise, capacity bounds and foreign keys. Run migrations on a separate schema per test process.
2. Extend the Supertest suite before migrating each route group. Register and log in with bcrypt and expiring, revocable JWTs. Permit guests to read upcoming events. Restrict event creation, editing, seat increases, deletion, totals and attendance lists to admins.
3. Lock the same event row first for every inventory mutation. Test racing reservations and cancellations, quote changes, replayed checkout keys and ticket validity after cancellation. Keep immutable unit and total amounts. Scope history and cancellations to the owner.
4. Retain the landing composition. Use forest green, high contrast actions, photography and ticket perforations across discovery, details, review, checkout, success, downloadable QR tickets and admin tables. Exercise these flows with RTL and Playwright.
5. Document OpenAPI and Compose, test a clean clone, verify the bundle and compare the published commit with the tested revision.

## Design research

- [Luma guest registration](https://help.luma.com/p/event-registration-process) separates the event page, registration and confirmation. Passline confirms on successful commit without collecting payment.
- [pretix orders](https://docs.pretix.eu/dev/api/resources/orders.html) and [idempotency](https://docs.pretix.eu/dev/api/fundamentals.html#idempotency) informed order references and retry testing. Verify invariants through HTTP and persisted state.
- [Hi.Events](https://github.com/HiEventsDev/Hi.Events) demonstrates PostgreSQL-backed event administration and ticketing. Both projects advertise AGPLv3. These are references only. No implementation or asset was imported.
