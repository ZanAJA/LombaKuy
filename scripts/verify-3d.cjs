// Local browser verification; PLAYWRIGHT_PATH may point to the desktop runtime.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(process.env.PREVIEW_URL || "http://127.0.0.1:5174/", { waitUntil: "networkidle" });
  const hero = page.locator('[data-artwork="hero"]');
  await page.waitForFunction(() => document.querySelector('[data-artwork="hero"]')?.getAttribute("data-render-mode") === "webgl");
  // Let the entrance and fallback crossfade finish before judging appearance.
  await page.waitForTimeout(1600);
  assert.match(await page.title(), /LombaKuy/);
  assert.equal(await page.locator('.artwork-fallback').count(), 0);
  assert.equal(await page.getByRole('button', { name: /mode ringan/i }).count(), 0);
  await page.screenshot({ path: "artifacts/3d-review/desktop.png" });
  const canvas = hero.locator("canvas");
  assert.equal(await page.getByRole("button", { name: /jeda gerak/i }).count(), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => document.querySelector('[data-artwork="hero"] canvas')?.getAttribute("data-animating") === "false");
  const initial = await canvas.getAttribute("data-rotation-y");
  const controls = hero.locator('[tabindex="0"]');
  await controls.focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(value => document.querySelector('[data-artwork="hero"] canvas')?.getAttribute("data-rotation-y") !== value, initial);
  assert.equal(await canvas.getAttribute("data-animating"), "false");
  const frozenFrame = await canvas.getAttribute("data-frame-count");
  await page.waitForTimeout(250);
  assert.equal(await canvas.getAttribute("data-frame-count"), frozenFrame);
  await controls.focus();
  await page.keyboard.press("Home");
  assert.equal(await canvas.getAttribute("data-rotation-y"), initial);
  await controls.blur();
  for (const width of [320, 375, 414, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow at ${width}`);
    await page.screenshot({ path: `artifacts/3d-review/mobile-${width}.png` });
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => document.querySelector('[data-artwork="hero"] canvas')?.getAttribute('data-animating') === 'false');
  assert.equal(await hero.getAttribute('data-render-mode'), 'webgl');
  assert.equal(await hero.locator("canvas").count(), 1);
  assert.equal(await canvas.getAttribute('data-animating'), 'false');
  assert.equal(await hero.locator('img, svg').count(), 0);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ webgl: true, keyboard: true, reducedMotionFreeze: true, reset: true, responsive: [320, 375, 414, 768], reducedMotion: true, errors }));
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
