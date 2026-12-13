import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
);
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1040 },
  });
  page.setDefaultTimeout(4000);
  page.on("pageerror", console.error);
  await page.goto(process.env.BASE_URL || "http://localhost:3001");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const fill = (name, value) =>
    page.getByLabel(name, { exact: true }).fill(value);
  await page.getByText("Indie Nights").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: "docs/" + name + ".png" });
  };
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
} finally {
  await browser.close();
}
