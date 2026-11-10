import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium,request}=require('C:/Users/izyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=process.cwd();const dir=root+'/.test-tmp/publication-'+Date.now();mkdirSync(dir,{recursive:true});
const base='http://127.0.0.1:8082';let server:any,browser:any;
function start(admin=''){server=spawn(root+'/backend/lombakuy-publish.exe',[],{cwd:root+'/backend',windowsHide:true,env:{...process.env,PORT:'8082',DATABASE_URL:'',WORKSPACE_DATA_PATH:dir+'/workspace.json',ADMIN_USER_IDS:admin,APP_ENV:'development',GEMINI_API_KEY:'',OPENAI_API_KEY:'',APIFY_API_TOKEN:''},stdio:'ignore'});}
async function ready(){for(let i=0;i<60;i++){try{if((await fetch(base+'/api/health')).ok)return;}catch{}await new Promise(r=>setTimeout(r,200));}throw Error('API unavailable');}
try{
 start();await ready();const setup=await request.newContext();
 const account=await setup.post(base+'/api/auth/register',{data:{name:'Review tester',email:'moderator@example.test',password:'test-only-long-password'}});assert.equal(account.status(),201);const adminID=(await account.json()).id;
 server.kill();await new Promise(r=>server.once('exit',r));start(adminID);await ready();
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const owner=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const user=await owner.request.post(base+'/api/auth/register',{data:{name:'Poster tester',email:'poster@example.test',password:'test-only-long-password'}});assert.equal(user.status(),201);
 async function connect(context:any){await context.route('**/api/**',async(route:any)=>{const u=new URL(route.request().url());const response=await route.fetch({url:base+u.pathname+u.search});await route.fulfill({response});});}
 await connect(owner);const page=await owner.newPage();const errors:string[]=[];page.on('pageerror',(e:Error)=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5174/#/explore');await page.getByRole('heading',{name:'HydroFest 2026 - Water Innovation Challenge'}).waitFor();
 await page.screenshot({path:'artifacts/3d-review/catalog-open.png',fullPage:true});
 await page.getByRole('button',{name:/unggah poster/i}).first().click();
 await page.getByRole('button',{name:'Instagram link',exact:true}).click();
 const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=';
 await page.route('**/api/posters/instagram',(r:any)=>r.fulfill({json:{url:'https://www.instagram.com/p/test/',username:'fixture',caption:'Deadline 2030-12-01',images:[image,image],warnings:[]}}));
 await page.getByLabel('Public Instagram post').fill('https://www.instagram.com/p/test/');await page.getByRole('button',{name:'Import post',exact:true}).click();
 await page.getByRole('button',{name:'Use slide 2 as cover'}).click();
 await page.route('**/api/posters/extract',(r:any)=>r.fulfill({json:{title:'E2E publication fixture',organizer:'Test organizer',deadline:'2030-12-01',team_min:null,team_max:null,university_policy:'unknown',registration_url:null,requirements:[],warnings:[],evidence:[{field:'deadline',source:'caption',quote:'2030-12-01'}],mode:'ai'}}));
 await page.getByRole('button',{name:'Extract details with AI'}).click();await page.waitForFunction(()=>Array.from(document.querySelectorAll('input')).some(i=>i.value==='E2E publication fixture'));
 await page.getByLabel('Pendaftaran mulai (kosongkan jika tidak diketahui)').fill('2030-11-01');
 await page.getByRole('button',{name:'Save private draft',exact:true}).click();
 await page.getByRole('heading',{name:'Private competition drafts'}).waitFor();
 const drafts=await (await owner.request.get(base+'/api/drafts')).json();const draft=drafts[0];assert.equal(draft.sources.length,2);assert.equal(draft.posterKey,draft.sources[1].key);assert.equal(draft.caption,'Deadline 2030-12-01');assert.equal(draft.evidence.length,1);
 assert.equal((await setup.get(base+'/api/competitions/'+draft.id)).status(),404);
 await page.getByRole('checkbox',{name:/Saya memiliki izin/}).check();await page.getByRole('button',{name:'Ajukan peninjauan'}).click();await page.getByText('Submitted for moderator review. Nothing is public until approved.').waitFor();
 const admin=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});await connect(admin);
 assert.equal((await admin.request.post(base+'/api/auth/login',{data:{email:'moderator@example.test',password:'test-only-long-password'}})).status(),200);
 const review=await admin.newPage();review.on('pageerror',(e:Error)=>errors.push(e.message));await review.goto('http://127.0.0.1:5174/#/admin');await review.getByRole('button',{name:/E2E publication fixture/}).click();await review.getByRole('button',{name:'Setujui & publikasikan'}).click();await review.getByText('Tidak ada pengajuan.').waitFor();
 const listing=await (await setup.get(base+'/api/competitions/'+draft.id)).json();assert.equal(listing.sources.length,2);assert.equal(listing.universityPolicy,'unknown');for(const path of listing.sources)assert.equal((await setup.get(base+path)).status(),200);
 await page.goto('http://127.0.0.1:5174/#/explore');await page.getByRole('button',{name:/^Segera/}).click();await page.getByRole('heading',{name:'E2E publication fixture'}).waitFor();await page.getByRole('button',{name:'Lihat detail E2E publication fixture'}).click();await page.getByRole('heading',{name:'E2E publication fixture'}).waitFor();
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'artifacts/3d-review/publication-mobile.png',fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);console.log('PASS: real Go save, two private slides, caption evidence, consent, admin publication, public sources, Explore/detail, mobile layout. Only Instagram/AI responses mocked.');
}finally{if(browser)await browser.close();if(server)server.kill();}
