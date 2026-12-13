import { docs } from "./openapi.ts";
import { seed } from "./seed.ts";
import express from "express";
import { createApp } from "./app.ts";
const { app, db, createUser } = createApp();
if (
  process.env.ADMIN_PASSWORD &&
  !(await db.user.findFirst({ where: { role: "ADMIN" } }))
) {
  await createUser(
    {
      name: "Team",
      email: process.env.ADMIN_EMAIL || "admin@passline.local",
      password: process.env.ADMIN_PASSWORD,
    },
    "admin",
  );
}
if (process.env.SEED !== "0") await seed(db);
docs(app);
app.use(express.static("dist"));
const server = app.listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
  console.log(
    "Passline ready",
    (server.address() as import("node:net").AddressInfo).port,
  ),
);
