const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  await page.goto(process.env.PREVIEW_URL || "http://127.0.0.1:5174/#/explore", { waitUntil: "domcontentloaded" });
  await page.locator(".explore-card").first().waitFor();
  assert.equal(await page.locator(".explore-card").count(), 8);
  assert.equal(await page.locator(".explore-card-media .explore-save").count(), 0);
  assert.equal(await page.locator(".explore-card-body .explore-save").count(), 8);
  const leftover = await page.locator("main").getByText(/contoh lomba|local development|fictional competition catalog|katalog lomba · data contoh fiktif/i).allTextContents();
  assert.deepEqual(leftover, []);
  assert.equal(await page.locator(".explore-card-heading").count(), 8);
  const bookmarkAppearance = await page.locator(".explore-save").first().evaluate(button => {
    const icon = button.querySelector("svg");
    const unsaved = { border: getComputedStyle(button).borderTopWidth, background: getComputedStyle(button).backgroundColor, color: getComputedStyle(button).color, fill: getComputedStyle(icon).fill };
    button.setAttribute("aria-pressed", "true");
    const saved = { background: getComputedStyle(button).backgroundColor, fill: getComputedStyle(icon).fill };
    button.setAttribute("aria-pressed", "false");
    return { unsaved, saved };
  });
  assert.deepEqual(bookmarkAppearance, {
    unsaved: { border: "0px", background: "rgba(0, 0, 0, 0)", color: "rgb(0, 0, 0)", fill: "none" },
    saved: { background: "rgba(0, 0, 0, 0)", fill: "rgb(224, 181, 0)" },
  });
  await page.locator(".explore-save").first().hover();
  assert.equal(await page.locator(".explore-save svg").first().evaluate(icon => getComputedStyle(icon).fill), "rgb(224, 181, 0)");
  await page.mouse.move(0, 0);
  assert.equal(await page.locator(".explore-save svg").first().evaluate(icon => getComputedStyle(icon).fill), "none");
  await page.getByRole("button", { name: "Deadline terdekat" }).click();
  assert.match(await page.locator(".explore-card h3").first().innerText(), /National Business Case Competition/);
  await page.locator(".explore-category-row").getByRole("button", { name: "Teknologi" }).click();
  assert.equal(await page.locator(".explore-active-filters button").count(), 1);
  await page.locator(".explore-active-filters button").click();
  await page.getByRole("searchbox").fill("tidak-ada-lomba-ini");
  assert.equal(await page.locator(".explore-empty").count(), 1);
  await page.locator(".explore-active-filters button").click();
  assert.equal(await page.locator(".explore-card").count(), 8);
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  assert.equal(await page.locator("#explore-extra-filters").isVisible(), true);
  await page.screenshot({ path: "artifacts/3d-review/explore-desktop.png" });
  await page.locator(".explore-card-body .explore-save").first().click();
  assert.equal(await page.getByRole("dialog").count(), 1);
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  for (const width of [320, 375, 414, 768]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `horizontal overflow at ${width}`);
  }
  await browser.close();
  console.log("Explore layout, search, filters, deadline ordering, guest bookmark, and responsive widths: passed");
})().catch(error => { console.error(error); process.exit(1); });
