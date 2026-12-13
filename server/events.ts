import type { Express, RequestHandler } from "express";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import { z } from "zod";
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const date = z.iso
  .datetime({ offset: true })
  .transform((s) => new Date(s).toISOString());
const text = z.string().trim().min(1).max(120);
const count = z.number().int().positive().max(10000000);
const price = z
  .number()
  .min(0)
  .max(1000000)
  .refine(
    (v) => Math.round(v * 100) / 100 === v,
    "Use at most two decimal places",
  );
const details = z.strictObject({
  code: text.toUpperCase().regex(/^[A-Z0-9_-]{1,30}$/),
  name: text,
  venue: text,
  category: text,
  date,
  price,
  image: z.number().int().min(1).max(15),
});
const create = details.extend({
  seats: z.number().int().min(0).max(10000000),
  image: details.shape.image.default(4),
});
const filters = z
  .strictObject({
    q: text,
    name: text,
    venue: text,
    category: text,
    from: date,
    to: date,
    minPrice: z.coerce.number().pipe(price),
    maxPrice: z.coerce.number().pipe(price),
  })
  .partial();
const fields = "id,code,name,venue,category,date,cents/100.0 price,image,seats";
export function catalogue(
  app: Express,
  db: DatabaseSync,
  clock: () => number,
  admin: RequestHandler,
) {
  db.exec(`CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT,code TEXT UNIQUE NOT NULL,name TEXT,venue TEXT,category TEXT,date TEXT,cents INTEGER,image INTEGER,seats INTEGER CHECK(seats>=0),deleted INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS upcoming ON events(date) WHERE deleted=0;`);
  const now = () => new Date(clock()).toISOString();
  function find(id: string) {
    const row = db
      .prepare("SELECT " + fields + " FROM events WHERE id=? AND deleted=0")
      .get(id);
    if (!row) throw new Problem(404, "Event not found");
    return row;
  }
  app.get(["/api/events", "/api/events/search"], (req, res) => {
    const f = filters.parse(req.query);
    if (
      (f.from && f.to && f.from > f.to) ||
      (f.minPrice ?? 0) > (f.maxPrice ?? Infinity)
    )
      throw new Problem(400, "Invalid range");
    const terms = ["deleted=0", "date>?"],
      args: SQLInputValue[] = [now()];
    function where(term: string, value?: string | number) {
      if (value !== undefined) {
        terms.push(term);
        args.push(value);
      }
    }
    where("instr(lower(name||' '||venue||' '||category),lower(?))", f.q);
    where("instr(lower(name),lower(?))", f.name);
    where("instr(lower(venue),lower(?))", f.venue);
    where("category=? COLLATE NOCASE", f.category);
    where("date>=?", f.from);
    where("date<=?", f.to);
    where("cents>=round(?*100)", f.minPrice);
    where("cents<=round(?*100)", f.maxPrice);
    res.json(
      db
        .prepare(
          "SELECT " +
            fields +
            " FROM events WHERE " +
            terms.join(" AND ") +
            " ORDER BY date,id",
        )
        .all(...args),
    );
  });
  app.post("/api/events", admin, (req, res) => {
    const e = create.parse(req.body);
    const row = db
      .prepare(
        "INSERT INTO events(code,name,venue,category,date,cents,image,seats) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(code) DO NOTHING RETURNING " +
          fields,
      )
      .get(
        e.code,
        e.name,
        e.venue,
        e.category,
        e.date,
        Math.round(e.price * 100),
        e.image,
        e.seats,
      );
    if (!row) throw new Problem(409, "Event code already exists");
    res.status(201).json(row);
  });
  app.put("/api/events/:id", admin, (req, res) => {
    const patch = details.partial().parse(req.body);
    if (!Object.keys(patch).length)
      throw new Problem(400, "No fields to change");
    const { id, ...current } = find(req.params.id);
    const e = create.parse({ ...current, ...patch });
    const row = db
      .prepare(
        "UPDATE OR IGNORE events SET code=?,name=?,venue=?,category=?,date=?,cents=?,image=? WHERE id=? RETURNING " +
          fields,
      )
      .get(
        e.code,
        e.name,
        e.venue,
        e.category,
        e.date,
        Math.round(e.price * 100),
        e.image,
        req.params.id,
      );
    if (!row) throw new Problem(409, "Event code already exists");
    res.json(row);
  });
  app.post("/api/events/:id/add-seats", admin, (req, res) => {
    const { seats } = z.object({ seats: count }).parse(req.body);
    find(req.params.id);
    const row = db
      .prepare(
        "UPDATE events SET seats=seats+? WHERE id=? AND seats+?+(SELECT coalesce(sum(tickets),0) FROM bookings WHERE eventId=events.id AND status='confirmed')<=10000000 RETURNING " +
          fields,
      )
      .get(seats, req.params.id, seats);
    if (!row) throw new Problem(409, "Capacity limit exceeded");
    res.json(row);
  });
  app.delete("/api/events/:id", admin, (req, res) => {
    find(req.params.id);
    if (
      !db
        .prepare(
          "UPDATE events SET deleted=1 WHERE id=? AND NOT EXISTS(SELECT 1 FROM bookings WHERE eventId=events.id AND status='confirmed')",
        )
        .run(req.params.id).changes
    )
      throw new Problem(
        409,
        "Events with confirmed bookings cannot be deleted",
      );
    res.sendStatus(204);
  });
  db.exec(`CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY,userId INTEGER NOT NULL REFERENCES users,eventId INTEGER NOT NULL REFERENCES events,tickets INTEGER CHECK(tickets>0),totalCents INTEGER NOT NULL,bookedAt TEXT,status TEXT DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled')));
 CREATE INDEX IF NOT EXISTS byUser ON bookings(userId,id);
 CREATE INDEX IF NOT EXISTS byEvent ON bookings(eventId,status);`);
  // Keep all work synchronous while the connection owns the write lock.
  function transaction<T>(work: () => T) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      db.exec("COMMIT");
      return result;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  app.post("/api/events/:id/book", (req, res) => {
    const { tickets, expectedPrice } = z
      .object({ tickets: count, expectedPrice: price.optional() })
      .parse(req.body);
    const booking = transaction(() => {
      const id = req.params.id,
        e = find(id),
        at = now();
      if (String(e.date) <= at)
        throw new Problem(409, "Event has already started");
      if (expectedPrice !== undefined && e.price !== expectedPrice)
        throw new Problem(409, "Price changed. Please review the new price.");
      const row = db
        .prepare(
          "UPDATE events SET seats=seats-? WHERE id=? AND seats>=? RETURNING cents",
        )
        .get(tickets, id, tickets);
      if (!row) throw new Problem(409, "Not enough seats available");
      return db
        .prepare(
          "INSERT INTO bookings(userId,eventId,tickets,totalCents,bookedAt) VALUES(?,?,?,?,?) RETURNING id,tickets,totalCents/100.0 total,bookedAt,status",
        )
        .get(res.locals.user.id, id, tickets, Number(row.cents) * tickets, at);
    });
    res.status(201).json(booking);
  });
  app.get("/api/bookings/me", (_, res) => {
    res.json(
      db
        .prepare(
          `SELECT b.id,eventId,tickets,totalCents/100.0 total,bookedAt,status,name,venue,category,date,image,code FROM bookings b JOIN events e ON e.id=b.eventId WHERE userId=? ORDER BY b.id DESC`,
        )
        .all(res.locals.user.id),
    );
  });
  app.post("/api/bookings/:id/cancel", (req, res) => {
    const booking = transaction(() => {
      const row = db
        .prepare(
          "SELECT b.*,e.date FROM bookings b JOIN events e ON b.eventId=e.id WHERE b.id=?",
        )
        .get(req.params.id);
      if (!row) throw new Problem(404, "Booking not found");
      if (row.userId !== res.locals.user.id)
        throw new Problem(403, "Only the owner can cancel");
      if (row.status === "cancelled")
        throw new Problem(409, "Already cancelled");
      if (String(row.date) <= now())
        throw new Problem(409, "Event has already started");
      db.prepare("UPDATE events SET seats=seats+? WHERE id=?").run(
        row.tickets,
        row.eventId,
      );
      return db
        .prepare(
          "UPDATE bookings SET status='cancelled' WHERE id=? RETURNING id,status",
        )
        .get(row.id);
    });
    res.json(booking);
  });
}
