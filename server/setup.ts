import { createApp } from "./app.ts";
import { provision } from "./provision.ts";
const runtime = createApp();
try {
  await provision(runtime);
} finally {
  await runtime.db.$disconnect();
}
