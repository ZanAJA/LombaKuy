import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/izyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
const errors:string[]=[];
try {
 const page=await browser.newPage({reducedMotion:'reduce'});page.on('pageerror',(e:Error)=>errors.push(e.message));
 for(const [width,height] of [[375,812],[768,1024],[1024,768],[1440,1000],[812,375]]) {
  await page.setViewportSize({width,height});
  for(const route of ['home','explore','detail?competition=hydrofest-water-2026','teams']) {
   await page.goto(`http://127.0.0.1:5174/#/${route}`);await page.waitForTimeout(500);
   await page.locator('main').first().waitFor();
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) throw new Error(`Overflow ${width} ${route}`);
   if(route.startsWith('detail')) {
    await page.getByRole('tab',{name:'Ringkasan',exact:true}).focus();await page.keyboard.press('ArrowRight');
    if(await page.getByRole('tab',{name:'Persyaratan',exact:true}).getAttribute('aria-selected')!=='true')throw new Error('Keyboard tab switch failed');
    await page.keyboard.press('End');if(await page.getByRole('tab',{name:'Tim',exact:true}).getAttribute('aria-selected')!=='true')throw new Error('End failed');
    await page.getByRole('tab',{name:'Ringkasan',exact:true}).click();
   }
   await page.evaluate(()=>window.scrollTo(0,0));
   if(width===375 || width===1440) await page.screenshot({path:`artifacts/3d-review/ux-${route.split('?')[0]}-${width}.png`,fullPage:true});
  }
  console.log(`${width}x${height}: home, explore, detail, teams responsive checks passed`);
 }
 await page.goto('http://127.0.0.1:5174/#/explore');await page.reload();await page.locator('main').waitFor();await page.keyboard.press('Tab');
 if(await page.locator('.skip-link').evaluate((el:HTMLElement)=>el!==document.activeElement)) throw new Error('Skip link not first');
 await page.keyboard.press('Enter');if(await page.locator('#page-content').evaluate((el:HTMLElement)=>el!==document.activeElement))throw new Error('Skip target not focused');
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('Keyboard tabs, skip link, reduced-motion and browser errors checks passed');
} finally {await browser.close();}
