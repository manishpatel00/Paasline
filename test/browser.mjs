import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
);
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1040 },
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.BASE_URL || "http://localhost:3001");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const fill = (name, value) =>
    page.getByLabel(name, { exact: true }).fill(value);
  await page
    .getByRole("heading", { name: /Delightful events start here/i })
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: "docs/" + name + ".png" });
  };
  await page.setViewportSize({ width: 1440, height: 815 });
  await shot("landing");
  await click("Create Your First Event");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await click("Music");
  assert.equal(await page.locator("article").count(), 3);
  await page.goBack();
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("heading", { name: /Delightful events start here/i })
    .waitFor();
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("landing-mobile");
  await click("Discover Events");
  await page.getByText("Indie Nights").first().waitFor();
  await page.setViewportSize({ width: 1440, height: 1040 });
  await shot("discover");
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await shot("mobile");
  await click("Comedy");
  assert.equal(await page.locator("article").count(), 1);
  await click("All events");
  await click("Book tickets");
  await click("Create account");
  await fill("Full name", "Sam Lee");
  await fill("Email", "sam" + Date.now() + "@example.net");
  await fill("Password", "booking-test");
  await click("Sign up");
  await click("Add ticket");
  await shot("reserve");
  await click("Confirm booking");
  await click("View my bookings");
  await page.getByText("Confirmed", { exact: true }).waitFor();
  await shot("bookings");
  await click("Cancel booking");
  await click("Yes, cancel");
  await page.getByText("Cancelled", { exact: true }).waitFor();
  console.log("PASS mobile discovery, registration, booking, cancellation");
  await click("Sam");
  await click("Sign out");
  await page.setViewportSize({ width: 1280, height: 850 });
  await click("Discover");
  await fill("Search events", "BIEC");
  assert.equal(await page.locator("article").count(), 1);
  await click("Save Bengaluru Tech Summit");
  await click("Saved");
  await page.getByText("Bengaluru Tech Summit").waitFor();
  await click("Filters");
  await fill("Max price (₹)", "500");
  await click("Apply filters");
  await page.getByText("No matching events").waitFor();
  await click("Clear filters");
  await click("Sign in");
  await fill("Email", "admin@passline.local");
  await fill("Password", process.env.ADMIN_PASSWORD);
  await page.locator("dialog button.primary").click();
  await click("Manage");
  await click("Add event");
  await fill("Event name", "Demo");
  await fill("Code", "DEMO" + Date.now());
  await fill("Category", "Tech");
  await fill("Venue and city", "Bengaluru");
  await fill(
    "Start time (IST)",
    new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  );
  await fill("Price (₹)", "10.50");
  await fill("Seats", "9");
  await click("Save event");
  await page.getByText("Demo", { exact: true }).waitFor();
  await click("Edit");
  await fill("Event name", "Revised");
  await click("Save event");
  await page.getByRole("heading", { name: "Revised", exact: true }).waitFor();
  await click("Add seats");
  await fill("Additional seats", "5");
  await click("Update seats");
  await page.getByText(/14 available/).waitFor();
  await shot("manage");
  await click("Delete");
  await click("Yes, delete");
  await page
    .getByRole("heading", { name: "Revised", exact: true })
    .waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS desktop search, saved list, filters, login, create, edit, seats, delete",
  );
} finally {
  await browser.close();
}
