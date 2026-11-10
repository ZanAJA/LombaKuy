import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/izyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser = await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
 const page = await browser.newPage();
 await page.addInitScript(() => sessionStorage.setItem('lombakuy-opening-seen','1'));
 await page.route('**/api/competitions', route => route.fulfill({json:[]}));
 await page.goto('http://localhost:5174/#/home');
 await page.getByRole('button',{name:'Jelajahi',exact:true}).click();
 await page.locator('[data-transition-phase="cover"]').waitFor();
 await page.locator('[data-transition-phase="reveal"]').waitFor();
 await page.locator('[data-transition-phase="idle"]').waitFor({state:'attached'});
 assert.match(page.url(),/#\/explore/);
 assert.equal(await page.locator('#page-content').evaluate(el => el.closest('[inert]') !== null),false);
 await page.goBack();
 await page.locator('#lk-title').waitFor({state:'attached'});
 await page.locator('[data-transition-phase="idle"]').waitFor({state:'attached'});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.getByRole('button',{name:'Jelajahi',exact:true}).click();
 assert.equal(await page.locator('.chess-grid-transition').isHidden(),true);
 await page.locator('[data-transition-phase="idle"]').waitFor({state:'attached'});
 assert.equal(await page.locator('#page-content').evaluate(el => el.closest('[inert]') !== null),false);
 console.log('Grid cover/reveal, navigation, back, inert cleanup and reduced motion passed');
} finally { await browser.close(); }

