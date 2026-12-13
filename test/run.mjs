import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
const schema = "suite_" + randomBytes(10).toString("hex");
const url = new URL(process.env.DATABASE_URL);
url.searchParams.set("schema", schema);
process.env.DATABASE_URL = url.toString();
process.env.JWT_SECRET = randomBytes(32).toString("hex");
const db = new PrismaClient();
try {
  execFileSync("prisma", ["migrate", "deploy"], { stdio: "inherit" });
  if (process.argv[2] === "browser") await import("./e2e.mjs");
  else
    execFileSync("vitest", ["run", ...process.argv.slice(2)], {
      stdio: "inherit",
    });
} finally {
  await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  await db.$disconnect();
}
