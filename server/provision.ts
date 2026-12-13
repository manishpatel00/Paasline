import { createApp } from "./app.ts";
import { seed } from "./seed.ts";

export async function provision({
  db,
  createUser,
}: ReturnType<typeof createApp>) {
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
}
