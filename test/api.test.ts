import {
  test,
  beforeAll as before,
  afterAll as after,
  beforeEach,
} from "vitest";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../server/app.ts";
if (
  !new URL(process.env.DATABASE_URL!).searchParams
    .get("schema")
    ?.startsWith("suite_")
)
  throw Error("Run via npm test in an isolated schema");
let now = Date.now();
const { app, db, createUser } = createApp(() => now);
after(async () => {
  await db.$disconnect();
});
const api = request(app),
  password = "a good password";
const person = { name: "Jane", email: "Jane@example.org", password };
let admin: string, user: string;
before(async () => {
  user =
    "Bearer " +
    (
      await api
        .post("/api/auth/register")
        .send({ ...person, email: "customer@example.org" })
        .expect(201)
    ).body.token;
  await createUser({ ...person, email: "team@test.com" }, "admin");
  admin =
    "Bearer " +
    (
      await api
        .post("/api/auth/login")
        .send({ email: "team@test.com", password })
        .expect(200)
    ).body.token;
});
test("register normalizes email and never accepts an elevated role", async () => {
  const { body } = await api
    .post("/api/auth/register")
    .send({ ...person, role: "admin" })
    .expect(201);
  assert.equal(body.user.role, "customer");
  assert.equal(body.token.split(".").length, 3);
  assert.equal(body.user.passwordHash, undefined);
  assert.equal(body.user.email, "jane@example.org");

  await api
    .post("/api/auth/register")
    .send({ ...person, email: "jane@example.org" })
    .expect(409);
});
test("login validates credentials and payload", async () => {
  await api
    .post("/api/auth/login")
    .send({ ...person, password: "incorrect" })
    .expect(401);
  await api
    .post("/api/auth/register")
    .send({ ...person, password: "short" })
    .expect(400);
  await api
    .post("/api/auth/login")
    .send({ ...person, email: "customer@example.org" })
    .expect(200);
});
test("events require login and only admins may change inventory", async () => {
  await api.get("/api/events").expect(401);
  await api.get("/api/events").set("Authorization", user).expect(200);
  for (const path of ["/api/events", "/api/events/1/add-seats"])
    await api.post(path).set("Authorization", user).expect(403);
  await api.put("/api/events/1").set("Authorization", user).expect(403);
  await api.delete("/api/events/1").set("Authorization", user).expect(403);
});
const future = new Date(now + 86400000).toISOString();
const event = {
  code: "LIVE",
  name: "Indie night",
  venue: "Town Hall",
  category: "Music",
  date: future,
  price: 10.01,
  seats: 3,
};
const post = (path: string, data: object = {}, token = admin) =>
  api
    .post("/api/" + path)
    .set("Authorization", token)
    .send(data);
const get = (path = "events", token = user) =>
  api.get("/api/" + path).set("Authorization", token);
const update = (id: number, data: object) =>
  api
    .put("/api/events/" + id)
    .set("Authorization", admin)
    .send(data);
const remove = (id: number) =>
  api.delete("/api/events/" + id).set("Authorization", admin);
const seats = async () =>
  (await get()).body.find((e: any) => e.code === "LIVE").seats;
let id: number;
const start = now;
beforeEach(async () => {
  now = start;
  await db.booking.deleteMany();
  await db.event.deleteMany();
  id = (await post("events", { ...event, seats: 5 }).expect(201)).body.id;
});
test("create and edit reject duplicate codes even with different case", async () => {
  await post("events", { ...event, code: " live " }).expect(409);
  const other = (await post("events", { ...event, code: "B" }).expect(201)).body
    .id;
  await update(other, { code: event.code }).expect(409);
  await update(other, { name: "Changed" }).expect(200);
  await remove(other).expect(204);
  await remove(other).expect(404);
});
test("search combines text, category, inclusive date and money boundaries", async () => {
  const results = await get("events/search")
    .query({
      name: "IND",
      venue: "hall",
      category: "music",
      from: future,
      to: future,
      minPrice: 10.01,
      maxPrice: 10.01,
    })
    .expect(200);
  assert.equal(results.body.length, 1);
  for (const query of [
    { name: "pop" },
    { venue: "arena" },
    { category: "comedy" },
    { minPrice: 11 },
    { maxPrice: 10 },
    { to: new Date(now).toISOString() },
  ])
    assert.deepEqual((await get("events/search").query(query)).body, []);
  await get("events/search?from=bad").expect(400);
});
test("inventory cannot be overwritten and increments are positive integers", async () => {
  await update(id, { seats: 999 }).expect(400);
  for (const count of [-1, 0, 1.5, "2"])
    await post("events/" + id + "/add-seats", { seats: count }).expect(400);
  await post("events/" + id + "/add-seats", { seats: 2 }).expect(200);
  assert.equal(await seats(), 7);
});
const book = (tickets: unknown) =>
  post("events/" + id + "/book", { tickets }, user);
const cancel = (booking: number, who = user) =>
  post("bookings/" + booking + "/cancel", {}, who);
test("invalid counts and overselling leave inventory unchanged", async () => {
  for (const n of [0, -2, 1.5, "1", null]) await book(n).expect(400);
  await book(6).expect(409);
  assert.equal(await seats(), 5);
});
test("concurrent requests cannot sell the same seats; price is frozen", async () => {
  const results = await Promise.all([book(3), book(3)]);
  assert.deepEqual(results.map((x) => x.status).sort(), [201, 409]);
  assert.equal(await seats(), 2);
  await update(id, { price: 99 }).expect(200);
  const [b] = (await get("bookings/me")).body;
  assert.equal(b.total, 30.03);
  assert.equal(b.tickets, 3);
  assert.equal(b.status, "confirmed");
  assert.equal(b.bookedAt, new Date(now).toISOString());
  assert.deepEqual((await get("bookings/me", admin)).body, []);
  await remove(id).expect(409);
  await cancel(b.id, admin).expect(403);
  assert.equal(await seats(), 2);
  await cancel(b.id).expect(200);
  await cancel(b.id).expect(409);
  assert.equal(await seats(), 5);
  assert.equal((await get("bookings/me")).body[0].status, "cancelled");
});
test("sold out and exact start boundary are enforced by server clock", async () => {
  const b = (await book(5).expect(201)).body;
  await book(1).expect(409);
  now = Date.parse(future);
  assert.deepEqual((await get()).body, []);
  await cancel(b.id).expect(409);
  await post("events/" + id + "/add-seats", { seats: 1 });
  await book(1).expect(409);
});
test("guest access permits discovery only", async () => {
  const token =
    "Bearer " + (await api.post("/api/auth/guest").expect(200)).body.token;
  await get("events", token).expect(200);
  await post("events/1/book", { tickets: 1 }, token).expect(403);
  await get("bookings/me", token).expect(403);
});
test("price mismatch rejects without deducting seats", async () => {
  await post(
    "events/" + id + "/book",
    { tickets: 1, expectedPrice: 9 },
    user,
  ).expect(409);
  assert.equal(await seats(), 5);
});
test("capacity accounts for existing tickets even before they are returned", async () => {
  const b = await book(5).expect(201);
  await post("events/" + id + "/add-seats", { seats: 10000000 }).expect(409);
  await cancel(b.body.id).expect(200);
  assert.equal(await seats(), 5);
});
test("malformed prices and inverted search ranges are rejected", async () => {
  for (const price of [-1, 1.111, "10"])
    await update(id, { price }).expect(400);
  await get("events/search?minPrice=5&maxPrice=1").expect(400);
});
test("session survives reopening the database and logout revokes it", async () => {
  const token =
    "Bearer " +
    (await post("auth/login", { email: "customer@example.org", password })).body
      .token;
  const second = createApp(() => now);
  try {
    await request(second.app)
      .get("/api/events")
      .set("Authorization", token)
      .expect(200);
  } finally {
    await second.db.$disconnect();
  }
  await post("auth/logout", {}, token).expect(204);
  await get("events", token).expect(401);
  now += 7 * 86400000;
  await get().expect(401);
});
test("checkout retries return one booking and preserve the original price", async () => {
  const reserve = (tickets = 2) =>
    post("events/" + id + "/book", { tickets }, user).set(
      "Idempotency-Key",
      "order-1234",
    );
  const [a, b] = await Promise.all([reserve(), reserve()]);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  assert.equal(a.body.reference, b.body.reference);
  assert.equal(a.body.unitPrice, 10.01);
  assert.equal(await seats(), 3);
  await reserve(1).expect(409);
  assert.equal((await get("bookings/me")).body.length, 1);
});
test("only organizers can see attendees and a saved QR becomes invalid after cancellation", async () => {
  const { body: b } = await book(2).expect(201);
  assert.match(b.reference, /^[a-f0-9-]{36}$/);
  const path = "events/" + id + "/bookings";
  await get(path).expect(403);
  await get("admin/overview").expect(403);
  assert.equal((await get(path, admin)).body[0].reference, b.reference);
  assert.equal((await get("admin/overview", admin)).body.available, 3);
  const check = () => api.get("/api/tickets/" + b.reference);
  assert.equal((await check()).body.valid, true);
  const results = await Promise.all([cancel(b.id), cancel(b.id)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await seats(), 5);
  assert.equal((await check()).body.valid, false);
});
test("event descriptions and pagination survive a round trip", async () => {
  await update(id, { description: "Live in the park" }).expect(200);
  assert.equal(
    (await get("events/" + id)).body.description,
    "Live in the park",
  );
  assert.equal((await get("events/search?page=2&limit=1")).body.length, 0);
});
test("three requests for the last seat and ten duplicate cancels conserve inventory", async () => {
  await book(4).expect(201);
  const race = await Promise.all([book(1), book(1), book(1)]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409, 409]);
  const winner = race.find((r) => r.status === 201)!;
  const cancellations = await Promise.all(
    Array.from({ length: 10 }, () => cancel(winner.body.id)),
  );
  assert.equal(cancellations.filter((r) => r.status === 200).length, 1);
  assert.equal(await seats(), 1);
});
test("admin inventory changes cannot alter existing reservations", async () => {
  const { body: b } = await book(2).expect(201);
  await update(id, { price: 83 }).expect(200);
  await post("events/" + id + "/add-seats", { seats: 50 }).expect(200);
  const stored = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
  assert.equal(stored.unit, 1001);
  assert.equal(stored.total, 2002n);
  await cancel(b.id).expect(200);
  assert.equal(await seats(), 55);
});
test("Vercel rewrite metadata does not break strict search validation", async () => {
  const list = await get("events?path=events").expect(200);
  assert.equal(list.body.length, 1);
  const result = await get(
    "events/search?path=events%2Fsearch&venue=missing",
  ).expect(200);
  assert.deepEqual(result.body, []);
  await get("events/search?unknown=field").expect(400);
});
