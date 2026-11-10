import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('C:/Users/izyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5181'],{cwd:process.cwd()+'/frontend',stdio:'ignore',windowsHide:true});
// Resolve Vite from the project root while serving frontend.
await new Promise(resolve=>setTimeout(resolve,2000));
process.on('exit',()=>server.kill());
const browser = await chromium.launch({headless:true, executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors:string[]=[];page.on('pageerror',(e:Error)=>errors.push(e.message));
await page.route('**/api/auth/me', (r:any)=>r.fulfill({json:{id:'test',name:'Test',displayName:'Test',skills:[],interests:[]}}));
await page.goto('http://127.0.0.1:5181/',{waitUntil:'networkidle'});
const scene=page.locator('[data-artwork="discovery"]');
console.log('discovery count',await scene.count());
if(await scene.count()) { await scene.scrollIntoViewIfNeeded();await page.waitForTimeout(4500);await scene.screenshot({path:'artifacts/3d-review/people-assembling.png'});await page.waitForTimeout(3000);await scene.screenshot({path:'artifacts/3d-review/people-assembled.png'}); }

await page.getByRole('button',{name:/unggah poster|upload poster|scan poster|add poster/i}).first().click();
await page.getByRole('button',{name:'Instagram link',exact:true}).click();
await page.route('**/api/posters/instagram',(r:any)=>r.fulfill({status:503,json:{error:'Instagram import is not configured yet. Upload the poster and paste its caption below.'}}));
await page.getByLabel('Public Instagram post').fill('https://www.instagram.com/p/test/');
await page.getByRole('button',{name:'Import post',exact:true}).click();
await page.getByRole('alert').filter({hasText:'Instagram import is not configured'}).waitFor();
await page.locator('dialog[open]').screenshot({path:'artifacts/3d-review/instagram-import.png'});
await page.setViewportSize({width:390,height:844});
await page.locator('dialog[open]').screenshot({path:'artifacts/3d-review/instagram-mobile.png'});
await page.unroute('**/api/posters/instagram');
const sample='data:image/png;base64,'+readFileSync('artifacts/3d-review/people-assembled.png').toString('base64');
await page.route('**/api/posters/instagram',(r:any)=>r.fulfill({json:{url:'https://www.instagram.com/p/test/',username:'fixture',caption:'Fixture caption, unknown rules',images:[sample,sample],warnings:[]}}));
await page.getByRole('button',{name:'Import post',exact:true}).click();
await page.getByRole('button',{name:'Use slide 2 as cover',exact:true}).click();
let extractionChecked=false;
await page.route('**/api/posters/extract',(r:any)=>{
 const body=r.request().postDataBuffer()?.toString() || '';
 if((body.match(/name="poster"/g)||[]).length!==2 || !body.includes('Fixture caption'))throw Error('Missing carousel/caption');
 extractionChecked=true;
 return r.fulfill({json:{title:'Fixture competition',organizer:null,deadline:null,team_min:null,team_max:null,university_policy:'unknown',requirements:[],warnings:['Check official rules'],mode:'ai'}});
});
await page.getByRole('button',{name:'Extract details with AI',exact:true}).click();
await page.getByLabel('Competition title',{exact:true}).waitFor();
await page.waitForFunction(()=>Array.from(document.querySelectorAll('input')).some(input=>input.value==='Fixture competition'));
if(!extractionChecked)throw Error('Extraction not checked');
await page.getByRole('button',{name:'Cancel',exact:true}).click();
await page.emulateMedia({reducedMotion:'reduce'});
await scene.scrollIntoViewIfNeeded();
const canvas=scene.locator('canvas');
await page.waitForFunction(()=>document.querySelector('[data-artwork="discovery"] canvas')?.getAttribute('data-animating')==='false');
const frozen=await canvas.getAttribute('data-motion-time');await page.waitForTimeout(300);
if(frozen!==await canvas.getAttribute('data-motion-time'))throw Error('Reduced motion did not freeze');
console.log('PASS: mocked carousel + caption extraction, import fallback, desktop/mobile form, reduced motion');
console.log('pageErrors',errors);if(errors.length)throw Error(errors.join(';'));
await browser.close();

server.kill();

