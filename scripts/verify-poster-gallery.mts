import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
const require=createRequire(import.meta.url);
const { chromium }=require('C:/Users/izyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const items=JSON.parse(readFileSync('backend/catalog.json','utf8')).slice(0,3);
mkdirSync('artifacts/poster-gallery',{recursive:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 await page.route('**/api/competitions',route=>route.fulfill({json:items}));
 await page.goto('http://localhost:5174');
 const gallery=page.locator('.competition-expand');
 await gallery.waitFor(); await gallery.scrollIntoViewIfNeeded();
 await page.locator('.competition-expand-poster img').first().waitFor();
 await page.screenshot({path:'artifacts/poster-gallery/desktop.png'});
 for(const width of [1440,768,390]) {
  await page.setViewportSize({width,height:1000});
  const metrics=await gallery.evaluate(el=>{const track=el.querySelector('.competition-expand-track')!; const panels=Array.from(track.children).map(p=>p.getBoundingClientRect());return {count:panels.length,track:track.clientWidth,span:panels.at(-1)!.right-panels[0].left,overflow:document.documentElement.scrollWidth>innerWidth,active:el.querySelectorAll('[aria-pressed="true"]').length};});
  if(metrics.count!==10||metrics.active!==1||metrics.overflow)throw Error(JSON.stringify({width,...metrics}));
  if(width>640&&Math.abs(metrics.track-metrics.span)>2)throw Error('Not full width');
  console.log(width,metrics);
 }
 await page.locator('.competition-expand-poster').first().focus(); await page.keyboard.press('ArrowRight');
 if(await page.locator('.competition-expand-poster').nth(1).getAttribute('aria-pressed')!=='true')throw Error('Keyboard failed');
 await gallery.screenshot({path:'artifacts/poster-gallery/mobile.png'});
 await page.setViewportSize({width:1440,height:1000});
 await page.locator('.competition-expand-poster').first().click();
 if(await page.locator('.competition-expand-detail').count())throw Error('Sample opens detail');
 await page.locator('.competition-expand-poster').nth(3).click();
 await page.locator('.competition-expand-detail').click();
 console.log('Keyboard, sample distinction and real detail click passed; URL:',page.url());
} finally {await browser.close();}

