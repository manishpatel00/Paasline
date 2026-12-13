import { chromium } from "playwright";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { readFileSync } from "node:fs";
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
    page
      .locator("dialog[open],body:not(:has(dialog[open]))")
      .getByRole("button", { name, exact: true })
      .first()
      .click();
  const fill = (name, value) =>
    page.getByLabel(name, { exact: true }).fill(value);
  await page.getByRole("heading", { name: /^Passline$/i }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({
        path: "screenshots/" + name + ".png",
        animations: "disabled",
      });
  };
  await page.setViewportSize({ width: 1440, height: 815 });
  await shot("landing");
  await click("Pause animation");
  await click("Play animation");
  const collage = page.getByRole("region", {
    name: "Delightful events start here",
  });
  await collage.waitFor();
  assert.equal(await collage.locator(".wordmark,.explore").count(), 0);
  await page.getByRole("img", { name: "Bengaluru code PL-BLR" }).waitFor();
  for (const width of [390, 792, 1440]) {
    await page.setViewportSize({ width, height: 744 });
    assert(
      await collage.evaluate((section) => {
        const card = section.querySelector(".tile1").getBoundingClientRect();
        const area = section.getBoundingClientRect();
        return (
          card.top >= area.top &&
          card.bottom < section.querySelector("h2").getBoundingClientRect().top
        );
      }),
      "BBQ must fit above the headline at " + width,
    );
  }
  await page.setViewportSize({ width: 1440, height: 815 });
  assert(
    await page.evaluate(() => {
      const bill = document.querySelector(".bill").getBoundingClientRect();
      const collage = document
        .querySelector(".opening")
        .getBoundingClientRect();
      return (
        bill.bottom <= collage.top &&
        collage.bottom <=
          document.querySelector(".listing").getBoundingClientRect().top
      );
    }),
  );
  if (process.env.SHOTS)
    await collage.screenshot({ path: "screenshots/invitations.png" });
  assert.equal(await collage.locator("button.invite").count(), 11);
  await click("Preview Poker Night");
  await page.getByRole("dialog", { name: "Poker Night" }).waitFor();
  await click("Next invitation");
  await page.getByRole("dialog", { name: "Run Club" }).waitFor();
  await click("Create a similar event");
  await page.getByText(/Only Passline admins/).waitFor();
  await page.keyboard.press("Escape");
  await collage
    .getByRole("button", { name: "Create Your First Event" })
    .click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await fill("Search events", "BIEC");
  assert.equal(await page.locator("article").count(), 1);
  await page
    .locator(".directory")
    .getByRole("button", { name: "Music", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Music", pressed: true, exact: true })
    .waitFor();
  assert.equal(await page.locator("article").count(), 3);
  await page.goBack();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("heading", { name: /^Passline$/i }).waitFor();
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("landing-mobile");
  await click("Discover Events");
  await page.getByRole("navigation").waitFor();
  await page.getByText("Indie Nights").first().waitFor();
  await page.setViewportSize({ width: 1440, height: 1040 });
  await shot("discover");
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await shot("mobile");
  await click("Next event");
  await page
    .locator(".hero")
    .getByRole("heading", { name: "Live & Unplugged" })
    .waitFor();
  await click("Previous event");
  await page
    .locator(".hero")
    .getByRole("heading", { name: "Soundwave Festival" })
    .waitFor();
  await click("Next page");
  await page.getByRole("button", { name: "Sold out" }).waitFor();
  assert.equal(await page.locator("article").count(), 3);
  assert(await page.getByRole("button", { name: "Sold out" }).isDisabled());
  await click("Comedy");
  await page
    .getByRole("button", { name: "Comedy", pressed: true, exact: true })
    .waitFor();
  assert.equal(await page.locator("article").count(), 1);
  await click("All events");
  await click("Book tickets");
  await shot("details");
  await click("Add ticket");
  await click("Sign in to book");
  await page.waitForURL("**/#/login");
  await page.getByRole("heading", { name: "Welcome back" }).waitFor();
  await shot("login-mobile");
  await click("Show password");
  assert.equal(
    await page.getByLabel("Password", { exact: true }).getAttribute("type"),
    "text",
  );
  await click("Hide password");
  await click("Create account");
  await page.waitForURL("**/#/register");
  await page.locator(".welcome-pass").waitFor({ state: "attached" });
  await shot("register");
  await click("Sign up");
  await page.getByText("Enter your full name").waitFor();
  await fill("Full name", "Sam Lee");
  await fill("Email", "sam" + Date.now() + "@example.net");
  await fill("Password", "booking-test");
  await click("Sign up");
  await page.locator("dialog .counter").filter({ hasText: "2" }).waitFor();
  await click("Book tickets");
  await shot("review");
  await click("Continue to checkout");
  await shot("checkout");
  await click("Confirm booking");
  await page.getByText("Booking confirmed", { exact: true }).waitFor();
  await shot("confirmation");
  await click("See your ticket");
  await page.getByText("Your ticket", { exact: true }).waitFor();
  const qr = page.getByAltText("Booking QR code");
  await qr.waitFor();
  const { data, width, height } = PNG.sync.read(await qr.screenshot());
  const code = jsQR(new Uint8ClampedArray(data), width, height);
  assert(code);
  const verify = await browser.newPage();
  await verify.goto(code.data);
  await verify.getByText("Valid ticket", { exact: true }).waitFor();
  await shot("ticket");
  const downloading = page.waitForEvent("download");
  await click("Download ticket");
  const download = await downloading;
  assert.equal(
    readFileSync(await download.path())
      .subarray(0, 4)
      .toString(),
    "%PDF",
  );
  if (process.env.CHECK_PDF) {
    const { execFileSync } = await import("node:child_process");
    const rendered = execFileSync(
      "pdftoppm",
      ["-singlefile", "-png", "-r", "110", await download.path()],
      { maxBuffer: 5_000_000 },
    );
    const pdf = PNG.sync.read(rendered);
    assert.equal(
      jsQR(new Uint8ClampedArray(pdf.data), pdf.width, pdf.height)?.data,
      code.data,
    );
    console.log("PASS decoded matching QR from rendered PDF");
  }
  await click("View my bookings");
  await page.getByText("Confirmed", { exact: true }).waitFor();
  await shot("bookings");
  await click("Cancel booking");
  await shot("cancel");
  await click("Yes, cancel");
  await page.getByText("Cancelled", { exact: true }).waitFor();
  await verify.reload();
  await verify.getByText("Ticket cancelled", { exact: true }).waitFor();
  await verify.close();
  console.log("PASS checkout and booking history");
  console.log("PASS scanned QR, downloaded PDF and verified revocation");
  console.log("PASS mobile discovery, registration, booking, cancellation");
  await click("Sam");
  await click("Sign out");
  await page.setViewportSize({ width: 1280, height: 850 });
  await click("Discover");
  await fill("Search events", "BIEC");
  assert.equal(await page.locator("article").count(), 1);
  await click("Save Bengaluru Tech Summit");
  await click("Saved");
  await page.getByRole("heading", { name: "Saved events" }).waitFor();
  await page.getByText("Bengaluru Tech Summit").waitFor();
  await click("Filters");
  await fill("Max price (₹)", "500");
  await click("Apply filters");
  await page.getByText("No matching events").waitFor();
  await click("Clear filters");
  await click("Passline");
  await click("Preview Poker Night");
  await click("Create a similar event");
  await click("Sign in");
  await page.waitForURL("**/#/login");
  await shot("login");
  await fill("Email", "admin@passline.local");
  await fill("Password", "bad-test-value");
  await click("Sign in");
  await page.getByText("Incorrect email or password").waitFor();
  await fill("Password", process.env.ADMIN_PASSWORD);
  await click("Sign in");
  await page.getByLabel("Event name").waitFor();
  assert.equal(await page.getByLabel("Event name").inputValue(), "Poker Night");
  assert.equal(
    await page.getByLabel("Category", { exact: true }).inputValue(),
    "Games",
  );
  await click("Close");
  await click("Manage");
  await page.getByText("Total bookings").waitFor();
  await page
    .locator("tr")
    .filter({ hasText: "Soundwave Festival" })
    .getByRole("button", { name: "Bookings" })
    .click();
  await page.getByText("Sam Lee").waitFor();
  await click("Close");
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
  await page.getByText("Revised", { exact: true }).waitFor();
  await click("Add seats");
  await fill("Additional seats", "5");
  await click("Update seats");
  await page.getByText(/14 available/).waitFor();
  await shot("manage");
  await click("Delete");
  await click("Yes, delete");
  await page
    .getByText("Revised", { exact: true })
    .waitFor({ state: "detached" });
  await page.getByText("Total bookings").waitFor();
  assert.equal(await page.getByText("Revised", { exact: true }).count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS desktop search, saved list, filters, login, create, edit, seats, delete",
  );
} finally {
  await browser.close();
}
