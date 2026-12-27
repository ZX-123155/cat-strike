// 波末集成夹具。只预设敌人清场，奖励、画面过渡、开关店与刷怪走正式实现。
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'), out=path.join(root,'artifacts');
const errors=[];

async function open(browser,width,height,short) {
  const page=await browser.newPage({offline:true,viewport:{width,height},hasTouch:width<1000,
    reducedMotion:short?'reduce':'no-preference'});
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route(/^https?:/,r=>{errors.push('意外网络请求');return r.abort();});
  await page.goto(pathToFileURL(path.join(root,'game','index.html')).href);
  await page.waitForFunction(()=>document.getElementById('loading').hidden);
  await page.evaluate(()=>document.fonts.ready);
  return page;
}

function fixture() {
  const create=Sim.create, play=Interlude.play;
  window.trace={opened:0,started:0,finished:0};
  Sim.create=function(...args) {
    window.matchState=create(...args);
    return matchState;
  };
  Interlude.play=(s,done)=>{
    trace.started=performance.now();
    play(s,()=>{trace.finished=performance.now();trace.opened++;done();});
  };
}
const state=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
const shot=(p,id)=>p.screenshot({path:path.join(out,'interlude-'+id+'.png')});
const frozen=s=>[s.time,s.wave,s.player.hp,s.player.money,s.player.ammo,s.steps];

async function clear(p) {
  await p.evaluate(fixture);
  await p.locator('[data-mode=survival]').click();
  await p.locator('[data-cmd=start]').click();
  await p.waitForFunction(()=>window.matchState && matchState.phase==='fight');
  const start=await state(p);
  await p.evaluate(()=>{matchState.arrivals.length=0;for(const a of matchState.actors) {a.dead=true;a.hp=0;}});
  await p.waitForFunction(()=>Interlude.active() && document.getElementById('interlude'));
  const snapshot=await state(p);
  assert.equal(snapshot.screen,'clear');
  assert.equal(snapshot.phase,'buy');
  assert.equal(snapshot.player.money,start.player.money+255);
  assert.equal(await p.locator('.wc-title').textContent(),'守住第 1 波');
  assert.equal(await p.locator('.wc-reward').textContent(),'+255 金币');
  return snapshot;
}

async function reachedShop(p,start) {
  await p.waitForFunction(()=>Screens.current()==='shop' && !Interlude.active());
  const result=await p.evaluate(()=>({calls:trace.opened,ms:trace.finished-trace.started,
    overlays:document.querySelectorAll('#interlude').length,dirty:document.getElementById('root').classList.contains('wave-cleared')}));
  assert.equal(result.calls,1);assert.equal(result.overlays,0);assert.equal(result.dirty,false);
  assert.deepEqual(frozen(await state(p)),frozen(start),'过渡期间模拟推进');
  const ids=await p.locator('#goods [data-good]').evaluateAll(nodes=>nodes.map(n=>n.dataset.good));
  assert.equal(ids.length,6);
  assert.equal(new Set(ids).size,6);
  assert.deepEqual(ids,await p.evaluate(()=>matchState.market.offers.map(item=>item.id)));
  return Math.round(result.ms);
}

async function desktop(browser) {
  const p=await open(browser,1280,720,false), start=await clear(p);
  for(const key of ['Escape','KeyB','KeyJ']) await p.keyboard.press(key);
  await p.mouse.click(640,360);
  await p.waitForTimeout(335);
  assert.equal((await state(p)).screen,'clear');
  await shot(p,'clear');
  const ms=await reachedShop(p,start);
  assert(ms>=1050 && ms<1500,'正常过渡耗时 '+ms);
  await p.waitForTimeout(270);
  await shot(p,'shop');
  await p.locator('.shopFoot [data-cmd=back]').click();
  for(const t of [3,2,1]) await p.waitForFunction(n=>document.getElementById('waveSeconds').textContent===String(n),t);
  await p.waitForFunction(()=>matchState.wave===2 && matchState.phase==='fight');
  assert.equal((await state(p)).screen,'battle');
  await p.close();
  return ms;
}

async function suspend(browser) {
  const p=await open(browser,390,844,false), start=await clear(p);
  await p.waitForTimeout(210);
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.waitForTimeout(1450);
  assert.equal(await p.evaluate(()=>Interlude.active() && trace.opened===0),true,'切后台提前入店');
  assert.deepEqual(frozen(await state(p)),frozen(start));
  await p.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.waitForTimeout(200);
  assert.equal((await state(p)).screen,'clear');
  await shot(p,'portrait');
  await p.setViewportSize({width:844,height:390});
  await p.waitForTimeout(80);
  const box=await p.locator('.wc-stage').boundingBox();
  assert(box && box.x>=0 && box.y>=0 && box.x+box.width<=844 && box.y+box.height<=390);
  await shot(p,'touch');
  const ms=await reachedShop(p,start);
  assert(ms>2450,'后台时长被计入动画');
  await p.close();
  return ms;
}

async function fallback(browser) {
  const p=await open(browser,844,390,true), start=await clear(p);
  const ms=await reachedShop(p,start);
  assert(ms>=300 && ms<830,'减少动态效果未缩短过渡 '+ms);
  await p.close();
  const page=await open(browser,1280,720,false);
  await page.addStyleTag({content:'#interlude{animation:none!important}'});
  const frozenState=await clear(page);
  await reachedShop(page,frozenState);
  await page.evaluate(()=>{
    Interlude.play(matchState,()=>{trace.opened++;});
    Interlude.cancel();Interlude.cancel();
  });
  await page.waitForTimeout(1400);
  assert.equal(await page.evaluate(()=>!Interlude.active() && trace.opened===1 && !document.getElementById('interlude')),true);
  await page.close();
  return ms;
}
async function main() {
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    const elapsed={desktop:await desktop(browser),withBackground:await suspend(browser),reduced:await fallback(browser)};
    assert.deepEqual(errors,[]);
    console.log('清场过渡通过，单位毫秒',elapsed);
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
