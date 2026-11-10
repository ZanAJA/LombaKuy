import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);const {chromium}=require('C:/Users/izyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {const page=await browser.newPage({reducedMotion:'reduce'});await page.goto('http://127.0.0.1:4174/#/explore');await page.locator('.explore-card').first().waitFor();
await page.getByPlaceholder('Cari lomba',{exact:true}).fill('English Speech');await page.waitForTimeout(200);if(await page.locator('.explore-card').count()!==1)throw Error('Search count');
await page.getByPlaceholder('Cari lomba',{exact:true}).fill('no-matching-competition');await page.getByText('Tidak ada lomba yang cocok.').waitFor();
await page.getByRole('button',{name:'Atur ulang pencarian'}).click();await page.locator('.explore-card').first().waitFor();
await page.locator('.explore-save').first().click();await page.locator('dialog[open]').waitFor();await page.keyboard.press('Escape');
await page.locator('.catalog-title-link').first().click();await page.locator('.competition-detail').waitFor();
console.log('Production search, empty state, reset, save sign-in, dialog Escape, detail navigation passed');
} finally {await browser.close();}
