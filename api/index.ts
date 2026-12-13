import { createApp } from "../server/app.ts";
import { docs } from "../server/openapi.ts";

// Module scope lets warm Vercel function instances reuse their connection pool.
const { app } = createApp();
docs(app);
export default app;
