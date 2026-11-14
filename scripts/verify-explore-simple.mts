import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/izyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await page.addInitScript(()=>sessionStorage.setItem('lombakuy-opening-seen','1'));
 await page.route('**/api/competitions',r=>r.fulfill({status:503,json:{error:'Unavailable'}}));
 await page.goto('http://127.0.0.1:5174/#/explore');
 await page.getByText('Katalog belum tersedia.').waitFor();
 assert.equal(await page.locator('.catalog-feedback').count(),1);
 assert.equal(await page.getByText(/Request failed|Tidak ada lomba yang cocok/).count(),0);
 assert.equal(await page.getByRole('button',{name:/Atur ulang pencarian|Reset pencarian/i}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Filter',exact:true}).count(),0);

 assert.equal(await page.locator('#catalog-filters').isVisible(),true);
 await page.route('**/api/competitions',r=>r.fulfill({json:[]}));
 await page.getByRole('button',{name:'Coba lagi',exact:true}).click();
 await page.getByText('Belum ada lomba.',{exact:true}).waitFor();
 assert.equal(await page.locator('.catalog-feedback button').count(),0);
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.route('**/api/competitions',r=>r.fulfill({status:404,json:{error:'Not found'}}));
 await page.reload();
 assert.equal(await page.locator('.catalog-feedback').count(),0);
 await page.locator('.competition-gallery-tile').first().waitFor();
 assert.equal(await page.locator('.competition-gallery-tile').count(),3);
 await page.goto('http://127.0.0.1:5174/#/home');
 await page.locator('.competition-expand-poster').first().waitFor();
 assert.equal(await page.locator('.competition-expand-poster').count(),10);
 assert.equal(await page.getByText('Katalog belum dapat dimuat.').count(),0);
 assert.equal(await page.getByText('CONTOH POSTER').count(),0);
 console.log('Passed: error/empty/archive states, poster fallback, filters, retry and mobile overflow');
} finally {await browser.close();}
