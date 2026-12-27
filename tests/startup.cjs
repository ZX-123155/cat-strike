// Confirm fallback content, retry and silent fallback without calling a live platform API.
'use strict';
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const entry=pathToFileURL(path.resolve(__dirname,'../game/index.html')).href;
const portrait={viewport:{width:390,height:844},isMobile:true,hasTouch:true};
const errors=[];
async function pageFor(b,options) {
  const p=await b.newPage(options);
  p.setDefaultTimeout(4500);
  p.on('pageerror',err=>errors.push(err.message));
  await p.route(/^https?:/,r=>{errors.push('External request');return r.abort();});
  return p;
}
async function fallback(b) {
  const p=await pageFor(b,{...portrait,javaScriptEnabled:false});
  await p.goto(entry);
  const loading=p.locator('#loading');
  assert(await loading.isVisible() && await loading.isDisabled());
  assert.match(await loading.innerText(),/集结/);
  assert(await p.locator('#words').isVisible());
  assert.equal(await p.locator('.mode:visible').count(),3);
  const button=await p.locator('[data-mode=survival]').boundingBox();
  assert(button.height>button.width*2,'加载画面应已旋转为横屏');
  await p.close();
}
async function retry(b,script) {
  const p=await pageFor(b,portrait);
  const url='**/'+script;
  await p.route(url,r=>r.abort());
  await p.goto(entry);
  const loading=p.locator('#loading');
  assert.match(await loading.innerText(),/重试/);
  assert(await loading.isVisible() && await loading.isEnabled());
  await p.unroute(url);
  await Promise.all([p.waitForEvent('load'),loading.tap()]);
  await p.waitForFunction(()=>typeof render_game_to_text==='function');
  assert(await loading.isHidden());
  assert.equal(await p.evaluate(()=>JSON.parse(render_game_to_text()).screen),'home');
  await p.close();
}
async function silent(b) {
  const p=await pageFor(b,portrait);
  await p.route('**/audio.js',r=>r.abort());
  await p.goto(entry);
  assert(await p.locator('.sound').isHidden());
  await p.locator('[data-mode=survival]').tap();
  await p.locator('[data-cmd=start]').tap();
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).steps>3);
  await p.close();
}
async function run() {
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    await fallback(b);
    for(const file of ['sim.js','rogue.js','rogue-art.js','boss-art.js','engineer.js','bounty.js','bosses.js','treasures.js','evolution.js','gadgets.js','market.js','talent-art.js','gadget-art.js','evo-art.js','workshop.js','main.js','achievements.js','charms.js','interlude.js']) await retry(b,file);
    await silent(b);
    assert.deepEqual(errors,[]);
    console.log('Startup — static loading UI, failed runtime and bootstrap retry, muted game without audio module passed.');
  } finally {await b.close();}
}
run().catch(e=>{console.error(e,errors);process.exitCode=1;});
