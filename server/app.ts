import express, {
  type RequestHandler,
  type ErrorRequestHandler,
} from "express";
import { PrismaClient, Prisma, type User } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { catalogue, Problem } from "./events.ts";

const login = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z
    .string()
    .min(8)
    .refine((p) => !bcrypt.truncates(p), "Use at most 72 bytes"),
});
const profile = login.extend({ name: z.string().trim().min(1).max(60) });
const week = 7 * 86400000;
export function createApp(clock = Date.now) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32)
    throw Error("Set JWT_SECRET to a random value of at least 32 characters");
  const app = express(),
    db = new PrismaClient();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));
  const sign = (sub: string) =>
    jwt.sign({ sub, iat: Math.floor(clock() / 1000) }, secret, {
      expiresIn: "7d",
      issuer: "passline",
    });
  async function createUser(
    input: z.input<typeof profile>,
    role: "user" | "admin" = "user",
  ) {
    const { email, name, password } = profile.parse(input);
    return db.user.create({
      data: {
        email,
        name,
        passwordHash: await bcrypt.hash(password, 11),
        role: role === "admin" ? "ADMIN" : "CUSTOMER",
      },
    });
  }
  async function session({ id, name, email, role }: User) {
    const row = await db.session.create({
      data: { userId: id, expires: new Date(clock() + week) },
    });
    return {
      token: sign(row.id),
      user: { id, name, email, role: role.toLowerCase() },
    };
  }
  app.post("/api/auth/register", async (req, res) => {
    res.status(201).json(await session(await createUser(req.body)));
  });
  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = login.parse(req.body);
    const user = await db.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash)))
      throw new Problem(401, "Incorrect email or password");
    res.json(await session(user));
  });
  app.post("/api/auth/guest", (_, res) => {
    res.json({ token: sign("guest") });
  });
  app.get("/api/tickets/:reference", async (req, res) => {
    const reference = z.uuid().parse(req.params.reference);
    const b = await db.booking.findUnique({
      where: { reference },
      include: { event: true },
    });
    if (!b) throw new Problem(404, "Ticket not found");
    res
      .set("Cache-Control", "no-store")
      .json({
        valid:
          b.status === "CONFIRMED" &&
          !b.event.deleted &&
          b.event.date.getTime() > clock(),
        name: b.event.name,
        date: b.event.date,
        tickets: b.tickets,
        status: b.status.toLowerCase(),
      });
  });
  app.use("/api", async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    let id: string;
    try {
      const payload = jwt.verify(
        req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] ?? "",
        secret,
        {
          algorithms: ["HS256"],
          issuer: "passline",
          clockTimestamp: Math.floor(clock() / 1000),
        },
      );
      if (typeof payload !== "object" || !payload.sub) throw Error();
      id = payload.sub;
    } catch {
      throw new Problem(401, "Please sign in again");
    }
    if (id === "guest") {
      if (req.method !== "GET" || !/^\/events(\/(search|\d+))?$/.test(req.path))
        throw new Problem(403, "Sign in to continue");
      return next();
    }
    const session = await db.session.findUnique({
      where: { id },
      include: { user: { select: { id: true, role: true } } },
    });
    if (!session || session.expires.getTime() <= clock())
      throw new Problem(401, "Please sign in again");
    res.locals.user = session.user;
    res.locals.session = id;
    next();
  });
  app.post("/api/auth/logout", async (_, res) => {
    await db.session.deleteMany({ where: { id: res.locals.session } });
    res.sendStatus(204);
  });
  const admin: RequestHandler = (_, res, next) => {
    if (res.locals.user?.role !== "ADMIN")
      throw new Problem(403, "Admin access required");
    next();
  };
  catalogue(app, db, clock, admin);
  app.use("/api", () => {
    throw new Problem(404, "Unknown route");
  });
  const errors: ErrorRequestHandler = (err, req, res, _next) => {
    if (err instanceof z.ZodError) {
      const x = err.issues[0];
      res.status(400).json({ error: x.path.join(".") + " " + x.message });
      return;
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === "P2002")
        err = new Problem(
          409,
          req.path.endsWith("register")
            ? "Email already registered"
            : req.path.endsWith("/book")
              ? "Checkout key already used"
              : "Event code already exists",
        );
      if (err.code === "P2025") err = new Problem(404, "Record not found");
    }
    const status = err.status ?? 500;
    if (status === 500) console.error(err);
    res
      .status(status)
      .json({
        error:
          err instanceof Problem
            ? err.message
            : status === 500
              ? "Internal error"
              : "Invalid request",
      });
  };
  app.use(errors);
  return { app, db, createUser };
}
