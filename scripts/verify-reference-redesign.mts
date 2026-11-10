import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/izyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const url=process.env.TEST_URL || 'http://localhost:5174';
const out='artifacts/reference-redesign';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const checks:string[]=[];
try {
 const page=await browser.newPage({reducedMotion:'reduce'});
 const errors:string[]=[];page.on('pageerror',(e:Error)=>errors.push(e.message));
 await page.goto(url);await page.locator('#lk-title').waitFor();
 for(const [width,height] of [[1440,1000],[768,1024],[390,844],[375,812],[812,375]]) {
  await page.setViewportSize({width,height});await page.waitForTimeout(350);
  const metrics=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,heads:Array.from(document.querySelectorAll('.lab-home h1,.lab-home h2')).map(e=>({text:e.textContent,lines:(()=>{const range=document.createRange();range.selectNodeContents(e);return new Set(Array.from(range.getClientRects()).filter(r=>r.width>0).map(r=>Math.round(r.y))).size;})()}))}));
  if(metrics.scroll>width+1)throw Error(`Overflow at ${width}`);
  if(metrics.heads.some((h:{lines:number})=>h.lines>2))throw Error(`Heading wraps at ${width}: ${JSON.stringify(metrics.heads)}`);
  await page.screenshot({path:`${out}/${width}-fold.png`});
  checks.push(`${width}x${height}: no horizontal overflow; headings <=2 lines`);
 }
 await page.setViewportSize({width:1440,height:1000});
 await page.getByRole('tab',{name:'Unggah',exact:true}).focus();await page.keyboard.press('ArrowRight');
 if(await page.getByRole('tab',{name:'Pahami',exact:true}).getAttribute('aria-selected')!=='true')throw Error('Keyboard tabs');
 await page.getByRole('heading',{name:'Baca dengan jelas.'}).waitFor();
 await page.keyboard.press('End');await page.getByRole('heading',{name:'Lengkapi timmu.'}).waitFor();checks.push('Process tabs: arrow/End keyboard selection and panel content');
 await page.locator('.lk-faq summary').first().click();if(!await page.locator('.lk-faq details').first().getAttribute('open').then((v:string|null)=>v!==null))throw Error('FAQ');checks.push('FAQ expands');
 await page.locator('.lk-hero-action button').click();await page.locator('dialog[open]').waitFor();await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'});checks.push('Upload opens sign-in; Escape closes');
 await page.getByRole('button',{name:'Lihat semua lomba',exact:true}).click();await page.locator('.explore-page').waitFor();checks.push('Explore navigation');
 await page.getByRole('button',{name:'Beranda LombaKuy',exact:true}).click();await page.locator('#lk-title').waitFor();
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:/menu/i}).click();await page.locator('.site-mobile-menu').waitFor();checks.push('Mobile menu opens');
 await page.getByRole('button',{name:/menu/i}).click();
 await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:1440,height:1000});
 await page.locator('.lk-motion').click();if(await page.locator('.lk-motion').getAttribute('aria-pressed')!=='true')throw Error('Pause');checks.push('Animation pause control');
 await page.screenshot({path:`${out}/desktop.png`,fullPage:true});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:`${out}/mobile.png`,fullPage:true});
 if(errors.length)throw Error(errors.join('\n'));
 checks.push('No uncaught browser errors');
 const offline=await browser.newPage({reducedMotion:'reduce'});await offline.route('**/api/competitions', (route:any)=>route.fulfill({status:503,contentType:'application/json',body:'{}'}));await offline.goto(url);await offline.getByText('Katalog belum dapat dimuat.').waitFor();await offline.getByRole('button',{name:'Coba lagi',exact:true}).click();checks.push('Catalog failure shows retry');await offline.close();
 const fallback=await browser.newPage({reducedMotion:'reduce'});await fallback.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type:string,...args:any[]){if(type.includes('webgl'))return null;return (original as any).call(this,type,...args); } as any;});await fallback.goto(url);await fallback.locator('[data-artwork="hero"][data-render-mode="unavailable"]').waitFor();if(!await fallback.locator('.lk-hero-art .artwork-fallback img').isVisible())throw Error('Missing fallback');await fallback.locator('.lk-hero-action button').click();await fallback.locator('dialog[open]').waitFor();checks.push('WebGL unavailable: static brand fallback and upload action work');await fallback.close();
 writeFileSync(`${out}/checks.json`,JSON.stringify(checks,null,2));console.log(checks.join('\n'));
} finally {await browser.close();}
