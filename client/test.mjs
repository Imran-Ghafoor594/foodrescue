import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--disable-dev-shm-usage"],
});
const base = "http://localhost:5173";
const problems = [];
async function page() {
  const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (err) => {
    console.error(err);
    problems.push(err);
  });
  p.on("dialog", (d) => d.accept());
  p.on("response", (r) => {
    if (
      r.status() >= 400 &&
      r.url().includes("/api/") &&
      !r.url().endsWith("/me")
    )
      console.log(r.status(), r.url());
  });
  return p;
}
const click = (p, text) => p.getByText(text, { exact: true }).first().click();
const fill = (p, name, val) =>
  p.locator('[name="' + name + '"]').fill(String(val));
const see = (p, text) => p.getByText(text, { exact: false }).first().waitFor();
async function login(role, nav) {
  const p = await page();
  await p.goto(base + "/login");
  await p.locator("form button").click();
  await p.locator("[role=alert]").first().waitFor();
  await fill(p, "email", role + "@demo.test");
  await fill(p, "password", "RescueDemo!26");
  await p.locator("form button").click();
  await see(p, nav);
  console.log(role, "signed in");
  return p;
}
try {
  const home = await page();
  await home.goto(base);
  await see(home, "Fresh garden vegetables");
  await home.evaluate(() => document.fonts.ready);
  await home.screenshot({ path: "home.png" });
  await home.setViewportSize({ width: 390, height: 844 });
  await home.screenshot({ path: "mobile.png" });
  assert.equal(await home.evaluate(() => document.body.scrollWidth), 390);
  const d = await login("donor", "My donations");
  await d.locator(".toast").waitFor({ state: "hidden" });
  await d.screenshot({ path: "workspace.png" });
  const n = await login("ngo", "My claims");
  const v = await login("volunteer", "Available tasks");
  const admin = await login("admin", "Verification requests");
  await admin.setViewportSize({ width: 390, height: 844 });
  await admin.getByRole("button", { name: "Menu" }).click();
  await see(admin, "Verification requests");
  await admin.setViewportSize({ width: 1440, height: 940 });
  await click(admin, "Users");
  await see(admin, "donor@demo.test");
  await click(d, "Create donation");
  await d.locator(".leaflet-container").click({ position: { x: 220, y: 120 } });
  const title = "Rice " + Date.now();
  const date = (h) => {
    const x = new Date(Date.now() + h * 3600000);
    return new Date(+x - x.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };
  for (const [k, x] of Object.entries({
    title,
    description: "Basmati rice",
    quantity: 20,
    allergens: "Unknown",
    storage: "Chilled",
    deadline: date(1),
    expiry: date(2),
  }))
    await fill(d, k, x);
  await d.locator("[name=declared]").check();
  await click(d, "Publish donation");
  await see(d, title);
  await click(n, "Browse food");
  await click(n, title);
  await fill(n, "quantity", 10);
  await click(n, "Claim food");
  await n.locator(".leaflet-container").waitFor();
  await click(n, "Request pickup");
  await see(n, "requested");
  const claim = n.url();
  await v.getByLabel("Notifications").click();
  await see(v, "Pickup available • " + title);
  await click(v, "Available tasks");
  await v.locator("tr").filter({ hasText: title }).getByText("Details").click();
  await click(v, "Accept task");
  await n.locator("span.tag").filter({ hasText: "assigned" }).waitFor();
  await click(v, "Confirm collection");
  await see(v, "collected");
  await d.goto(claim);
  await click(d, "Confirm handover");
  await see(d, "in transit");
  await click(v, "Confirm delivery");
  await see(v, "delivered");
  await click(n, "Confirm receipt");
  await fill(n, "quantity", 8);
  await fill(n, "beneficiaries", 4);
  await n.locator("form button").click();
  await see(n, "4 beneficiaries");
  assert.equal(problems.length, 0);
  console.log("Browser flow passed");
} finally {
  await browser.close();
}
