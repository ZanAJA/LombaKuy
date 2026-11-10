import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/izyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors:string[]=[];page.on('pageerror',(e:Error)=>errors.push(e.message));
 for(const width of [1440,390]) {
  await page.setViewportSize({width,height:1000});
  await page.goto('http://127.0.0.1:5174/#/detail?competition=iisip-foto-2025');
  const img=page.locator('.competition-poster-full img');await img.waitFor();
  await img.evaluate((el:HTMLImageElement)=>el.decode());
  const result=await img.evaluate((el:HTMLImageElement)=>({natural:[el.naturalWidth,el.naturalHeight],rendered:[el.clientWidth,el.clientHeight],fit:getComputedStyle(el).objectFit,overflow:document.documentElement.scrollWidth>innerWidth}));
  if(Math.abs(result.rendered[0]/result.rendered[1]-result.natural[0]/result.natural[1])>.01 || result.overflow) throw new Error(JSON.stringify(result));
  await page.screenshot({path:`artifacts/3d-review/three-color-detail-${width}.png`,fullPage:true});
  console.log(width,result);
 }
 await page.goto('http://127.0.0.1:5174/#/home');await page.waitForTimeout(1500);
 await page.screenshot({path:'artifacts/3d-review/three-color-home.png',fullPage:true});
 if(errors.length) throw new Error(errors.join('\n'));
 console.log('Full poster and responsive checks passed; no browser errors.');
} finally {await browser.close();}
