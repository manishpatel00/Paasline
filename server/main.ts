import { docs } from "./openapi.ts";
import { provision } from "./provision.ts";
import express from "express";
import { createApp } from "./app.ts";
const runtime = createApp();
await provision(runtime);
const { app } = runtime;
docs(app);
app.use(express.static("dist"));
const server = app.listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
  console.log(
    "Passline ready",
    (server.address() as import("node:net").AddressInfo).port,
  ),
);
