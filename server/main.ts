import express from "express";
import { createApp } from "./app.ts";
const { app, db, createUser } = createApp(process.env.DB_FILE || "passline.db");
if (
  process.env.ADMIN_PASSWORD &&
  !db.prepare("SELECT id FROM users WHERE role='admin'").get()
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
const lineup = [
  ["Indie Nights", "The Humming Tree", "Music", 1, 799, 3, "19:00"],
  ["Bengaluru Tech Summit", "BIEC", "Tech", 4, 1499, 5, "10:00"],
  ["The Comedy Club", "Just BLR", "Comedy", 8, 499, 6, "20:00"],
  ["City Run 10K", "Cubbon Park", "Sports", 11, 599, 8, "06:00"],
  ["The Final Act", "Ranga Shankara", "Theatre", 15, 399, 9, "18:30"],
  ["Soundwave Festival", "Palace Grounds", "Music", 13, 1299, 12, "18:00"],
  ["Film After Dark", "PVR Orion", "Cinema", 5, 349, 14, "21:00"],
  ["Live & Unplugged", "Phoenix Marketcity", "Music", 14, 999, 15, "19:30"],
  ["Summit Trail", "Nandi Hills", "Outdoors", 10, 899, 18, "07:00"],
] as const;
if (
  process.env.SEED !== "0" &&
  !db.prepare("SELECT id FROM events LIMIT 1").get()
) {
  const insert = db.prepare(
    "INSERT INTO events(name,venue,category,image,cents,date,code,seats) VALUES(?,?,?,?,?,?,?,?)",
  );
  for (const [name, venue, category, image, price, days, time] of lineup) {
    const day = new Date(Date.now() + days * 86400000)
      .toISOString()
      .slice(0, 10);
    insert.run(
      name,
      venue + ", Bengaluru",
      category,
      image,
      price * 100,
      new Date(day + "T" + time + ":00+05:30").toISOString(),
      "BLR-" + image,
      image === 5 ? 0 : 120,
    );
  }
}
app.use(express.static("dist"));
const server = app.listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
  console.log(
    "Passline ready",
    (server.address() as import("node:net").AddressInfo).port,
  ),
);
