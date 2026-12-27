// 独立浏览器夹具。预设清场和站位仅供复测，截图不能视作自然游玩记录。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'), output=path.join(root,'artifacts');
const entry=pathToFileURL(path.join(root,'game','index.html')).href;
const tags=['burn','poison','slow'];

// 只在此页面包装建局。每波阵容和过渡都由正式模拟器生成。
// 固定初始种子便于复测普通难度三次命中，未改命中率、伤害、负面状态或时钟。
function prepare() {
  function fixture(create,args,seed) {
    const s=create(args[0],args[1],args[2],args[3],seed,args[5]);
    for(let i=1;i<=6;i++) {
      if(s.wave!==i || s.phase!=='fight') throw new Error('未生成第'+i+'波');
      for(const a of s.actors) {a.dead=true; a.hp=0;}
      Sim.step(s,{},1/60);
      if(!Sim.frozen(s) || !Sim.closeShop(s) || s.timer!==3) throw new Error('关店倒计时错误');
      Sim.step(s,{},3);
    }
    if(s.wave!==7 || s.phase!=='fight') throw new Error('未进入第 7 波');
    const positions={flamer:[6.28,9.32],toxic:[6.43,10.33],elite:[6.43,11.53],frost:[6.28,12.58]};
    Object.assign(s.player,{x:3.5,y:10.95,a:0});
    for(const a of s.actors) {
      const pos=positions[a.kind];
      if(pos) Object.assign(a,{x:pos[0],y:pos[1],cd:a.kind==='elite'?30:2});
      else {a.dead=true;a.hp=0;}
    }
    if(s.actors.filter(a=>!a.dead).length!==4) throw new Error('特殊兵阵容不完整');
    return s;
  }
  const create=Sim.create;
  Sim.create=function(...args) {
    const s=fixture(create,args,1);
    window.encounter=s;
    return s;
  };
}

function readEncounter() {
  const s=window.encounter;
  const hud=['burn','poison','slow'].map(id=>{
    const el=document.getElementById('status-'+id);
    const rect=el.getBoundingClientRect(), style=getComputedStyle(el);
    const visible=!el.hidden && rect.width>0 && rect.height>0 && style.visibility==='visible' &&
      style.opacity!=='0' && rect.left>=0 && rect.top>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight;
    return {id,visible,text:document.getElementById('left-'+id).textContent,remaining:s.player.debuffs[id]};
  });
  return {hud,screen:Screens.current(),wave:s.wave,phase:s.phase,time:s.time,hp:s.player.hp};
}
function assertTimers(snapshot,active) {
  for(const item of snapshot.hud) {
    const positive=active.includes(item.id);
    assert.equal(item.visible,positive,'HUD 可见性 '+item.id);
    assert.equal(item.remaining>0,positive,'状态计时 '+item.id);
    if(positive) assert.equal(item.text,(Math.ceil(item.remaining*10)/10).toFixed(1)+'s',item.id);
  }
}

async function encounter(page,save) {
  await page.locator('[data-mode=survival]').click();
  await page.locator('[data-cmd=start]').click();
  await page.waitForFunction(()=>window.encounter && encounter.actors.filter(a=>a.charge>.24).length===3);
  const start=await page.evaluate(readEncounter);
  assert.equal(start.wave,7);assert.equal(start.phase,'fight');
  assertTimers(start,[]);
  if(save) await page.screenshot({path:path.join(output,'elite-fixture.png')});
  await page.waitForFunction(()=>Object.values(encounter.player.debuffs).every(t=>t>0) &&
    !encounter.player.flash && encounter.player.debuffs.slow<=2.2);
  // 延后后续齐射，只有第一轮真实命中参与本次倒计时断言。
  await page.evaluate(()=>{for(const a of encounter.actors) a.cd=30;});
  const hits=await page.evaluate(readEncounter);
  assertTimers(hits,tags);assert(hits.hp<start.hp && hits.hp>0);
  if(save) await page.screenshot({path:path.join(output,'debuff-fixture.png')});
  return hits;
}

async function expire(page) {
  const hits=await encounter(page,true);
  await page.locator('#pause').click();
  const paused=await page.evaluate(readEncounter);
  assert.equal(paused.screen,'pause');
  assert(paused.hud.every(e=>e.remaining>0));
  await page.waitForTimeout(550);
  assert.deepEqual(await page.evaluate(readEncounter),paused,'暂停后倒计时仍在推进');
  await page.locator('#panel .content [data-cmd=back]').click();
  await page.waitForFunction(t=>encounter.time>=t+.23,paused.time);
  const resumed=await page.evaluate(readEncounter);
  assertTimers(resumed,tags);
  for(let i=0;i<tags.length;i++) {
    const elapsed=hits.hud[i].remaining-resumed.hud[i].remaining;
    assert(Math.abs(elapsed-(resumed.time-hits.time))<1e-6,'状态和游戏计时不同步');
    assert(resumed.hud[i].text!==hits.hud[i].text,'状态倒计时未更新');
  }
  for(const [tag,active] of [['burn',['poison','slow']],['slow',['poison']],['poison',[]]]) {
    await page.waitForFunction(k=>encounter.player.debuffs[k]===0,tag);
    assertTimers(await page.evaluate(readEncounter),active);
  }
  const ended=await page.evaluate(readEncounter);
  assert(ended.hp<hits.hp && ended.hp>0);
  assert.equal(ended.phase,'fight');
  await page.locator('#pause').click();
  await page.locator('[data-cmd=home]').click();
}

async function clearWave(page) {
  await encounter(page,false);
  await page.evaluate(()=>{
    if(!Object.values(encounter.player.debuffs).every(n=>n>0)) throw new Error('没有处于三状态并存期');
    for(const a of encounter.actors) {a.dead=true;a.hp=0;}
  });
  await page.waitForFunction(()=>Screens.current()==='shop');
  const cleared=await page.evaluate(readEncounter);
  assert.equal(cleared.wave,7);assert.equal(cleared.phase,'buy');
  assertTimers(cleared,[]);
  assert.equal(await page.evaluate(()=>encounter.player.dotRemainder),0);
  await page.locator('.shopFoot [data-cmd=back]').click();
  await page.waitForFunction(()=>encounter.wave===8 && encounter.phase==='fight');
  const next=await page.evaluate(readEncounter);
  assertTimers(next,[]);
  assert.equal(next.hp,cleared.hp,'清波后仍残留持续伤害');
}

async function main() {
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  const failures=[];
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720},offline:true});
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>failures.push(String(e)));
    await page.route(/^https?:/,r=>{failures.push('外部请求 '+r.request().url());return r.abort();});
    await page.goto(entry);
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(()=>document.getElementById('loading').hidden);
    await require('./fixture20.cjs').mount(page);
    await page.evaluate(prepare);
    await expire(page);
    await clearWave(page);
    assert.deepEqual(failures,[]);
    console.log('第 7 波离线定位夹具通过。三类攻击命中、HUD 倒计时、暂停与恢复、自然消退、清波解除及第 8 波均已核对。');
  } finally {
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
