import type { Express, RequestHandler } from "express";
import {
  Prisma,
  type PrismaClient,
  type Event,
  type Booking,
} from "@prisma/client";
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
  description: z.string().trim().max(1500).optional(),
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
    page: z.coerce.number().int().positive().max(1000000),
    limit: z.coerce.number().int().positive().max(100),
    name: text,
    venue: text,
    category: text,
    from: date,
    to: date,
    minPrice: z.coerce.number().pipe(price),
    maxPrice: z.coerce.number().pipe(price),
  })
  .partial();
const parseId = (raw: string) =>
  z.coerce.number().int().positive().max(2147483647).parse(raw);
function show({
  id,
  name,
  description,
  venue,
  code,
  date,
  category,
  image,
  cents,
  seats,
}: Event) {
  return {
    id,
    name,
    description,
    venue,
    code,
    date,
    category,
    image,
    seats,
    price: cents / 100,
  };
}
function ticket(b: Booking & { event: Event }) {
  const { name, description, venue, code, date, category, image } = b.event;
  return {
    name,
    description,
    venue,
    code,
    date,
    category,
    image,
    id: b.id,
    eventId: b.eventId,
    reference: b.reference,
    unitPrice: b.unit / 100,
    total: Number(b.total) / 100,
    tickets: b.tickets,
    bookedAt: b.bookedAt,
    status: b.status.toLowerCase(),
  };
}
// Inventory writers acquire the event row first, even during cancellation.
async function lock(tx: Prisma.TransactionClient, id: number) {
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id=${id} FOR UPDATE`;
  return tx.event.findUniqueOrThrow({ where: { id, deleted: false } });
}
export function catalogue(
  app: Express,
  db: PrismaClient,
  clock: () => number,
  admin: RequestHandler,
) {
  const now = () => new Date(clock());
  app.get(["/api/events", "/api/events/search"], async (req, res) => {
    // Vercel includes its rewrite capture in the original query.
    const { path: routeCapture, ...query } = req.query;
    const f = filters.parse(query);
    if (
      (f.from && f.to && f.from > f.to) ||
      (f.minPrice ?? 0) > (f.maxPrice ?? Infinity)
    )
      throw new Problem(400, "Invalid range");
    const contains = (s?: string) =>
      s
        ? {
            contains: s.replace(/[\\%_]/g, "\\$&"),
            mode: "insensitive" as const,
          }
        : undefined;
    const range = {
      gte: f.minPrice === undefined ? undefined : Math.round(f.minPrice * 100),
      lte: f.maxPrice === undefined ? undefined : Math.round(f.maxPrice * 100),
    };
    const q = contains(f.q);
    const rows = await db.event.findMany({
      where: {
        deleted: false,
        date: { gt: now(), gte: f.from, lte: f.to },
        name: contains(f.name),
        venue: contains(f.venue),
        category: { equals: f.category, mode: "insensitive" },
        cents: range,
        OR: q ? [{ name: q }, { category: q }, { venue: q }] : undefined,
      },
      orderBy: [{ date: "asc" }, { id: "asc" }],
      take: f.limit ?? (f.page ? 12 : undefined),
      skip: ((f.page ?? 1) - 1) * (f.limit ?? 12),
    });
    res.json(rows.map(show));
  });
  app.get("/api/events/:id", async (req, res) => {
    res.json(
      show(
        await db.event.findUniqueOrThrow({
          where: { id: parseId(req.params.id), deleted: false },
        }),
      ),
    );
  });
  app.post("/api/events", admin, async (req, res) => {
    const { price, ...e } = create.parse(req.body);
    res.status(201).json(
      show(
        await db.event.create({
          data: { ...e, cents: Math.round(price * 100), capacity: e.seats },
        }),
      ),
    );
  });
  app.put("/api/events/:id", admin, async (req, res) => {
    const { price, ...patch } = details.partial().parse(req.body);
    if (price === undefined && !Object.keys(patch).length)
      throw new Problem(400, "No fields to change");
    res.json(
      show(
        await db.event.update({
          where: { id: parseId(req.params.id), deleted: false },
          data: {
            ...patch,
            cents: price === undefined ? undefined : Math.round(price * 100),
          },
        }),
      ),
    );
  });
  app.post("/api/events/:id/add-seats", admin, async (req, res) => {
    const { seats } = z.object({ seats: count }).parse(req.body),
      id = parseId(req.params.id);
    const row = await db.$transaction(async (tx) => {
      const event = await lock(tx, id);
      if (event.capacity + seats > 10000000)
        throw new Problem(409, "Capacity limit exceeded");
      return tx.event.update({
        where: { id },
        data: { seats: { increment: seats }, capacity: { increment: seats } },
      });
    });
    res.json(show(row));
  });
  app.delete("/api/events/:id", admin, async (req, res) => {
    const id = parseId(req.params.id);
    await db.$transaction(async (tx) => {
      const event = await lock(tx, id);
      if (event.capacity !== event.seats)
        throw new Problem(
          409,
          "Events with confirmed bookings cannot be deleted",
        );
      await tx.event.update({ where: { id }, data: { deleted: true } });
    });
    res.sendStatus(204);
  });
  app.get("/api/admin/overview", admin, async (_, res) => {
    const [events, bookings, inventory] = await db.$transaction([
      db.event.findMany({
        where: { deleted: false },
        orderBy: { date: "asc" },
      }),
      db.booking.count(),
      db.event.aggregate({
        where: { deleted: false, date: { gt: now() } },
        _sum: { seats: true },
      }),
    ]);
    res.json({
      events: events.map(show),
      bookings,
      available: inventory._sum.seats ?? 0,
    });
  });
  app.get("/api/events/:id/bookings", admin, async (req, res) => {
    const eventId = parseId(req.params.id);
    const rows = await db.booking.findMany({
      where: { eventId },
      include: { user: { select: { name: true } }, event: true },
      orderBy: { id: "desc" },
    });
    res.json(rows.map((b) => ({ ...ticket(b), attendee: b.user.name })));
  });
  app.post("/api/events/:id/book", async (req, res) => {
    const { tickets, expectedPrice } = z
      .object({ tickets: count, expectedPrice: price.optional() })
      .parse(req.body);
    const key = z
      .string()
      .trim()
      .min(1)
      .max(128)
      .optional()
      .parse(req.get("Idempotency-Key"));
    const eventId = parseId(req.params.id),
      userId: number = res.locals.user.id;
    const result = await db.$transaction(async (tx) => {
      const event = await lock(tx, eventId);
      if (key) {
        const prior = await tx.booking.findUnique({
          where: { userId_key: { userId, key } },
          include: { event: true },
        });
        if (prior) {
          if (
            prior.eventId !== eventId ||
            prior.tickets !== tickets ||
            (expectedPrice !== undefined && expectedPrice !== prior.unit / 100)
          )
            throw new Problem(
              409,
              "Checkout key reused with different details",
            );
          return { booking: prior, replay: true };
        }
      }
      const bookedAt = now();
      if (event.date <= bookedAt)
        throw new Problem(409, "Event has already started");
      if (expectedPrice !== undefined && expectedPrice !== event.cents / 100)
        throw new Problem(409, "Price changed. Please review the new price.");
      const changed = await tx.event.updateMany({
        where: {
          id: eventId,
          seats: { gte: tickets },
          date: { gt: bookedAt },
          deleted: false,
        },
        data: { seats: { decrement: tickets } },
      });
      if (!changed.count) throw new Problem(409, "Not enough seats available");
      const booking = await tx.booking.create({
        data: {
          userId,
          eventId,
          key,
          tickets,
          unit: event.cents,
          total: BigInt(event.cents) * BigInt(tickets),
          bookedAt,
        },
        include: { event: true },
      });
      return { booking, replay: false };
    });
    res.status(result.replay ? 200 : 201).json(ticket(result.booking));
  });
  app.get("/api/bookings/me", async (_, res) => {
    const rows = await db.booking.findMany({
      where: { userId: res.locals.user.id },
      include: { event: true },
      orderBy: { id: "desc" },
    });
    res.json(rows.map(ticket));
  });
  app.post("/api/bookings/:id/cancel", async (req, res) => {
    const id = parseId(req.params.id);
    const booking = await db.$transaction(async (tx) => {
      const b = await tx.booking.findUniqueOrThrow({ where: { id } });
      if (b.userId !== res.locals.user.id)
        throw new Problem(403, "Only the owner can cancel");
      const event = await lock(tx, b.eventId);
      if (event.date <= now())
        throw new Problem(409, "Event has already started");
      const updated = await tx.booking.updateMany({
        where: { id, status: "CONFIRMED" },
        data: { status: "CANCELLED" },
      });
      if (!updated.count) throw new Problem(409, "Booking already cancelled");
      await tx.event.update({
        where: { id: b.eventId },
        data: { seats: { increment: b.tickets } },
      });
      return { id, status: "cancelled" };
    });
    res.json(booking);
  });
}
