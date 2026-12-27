// 用真实按键达成首杀。小工具存档使用按键名分隔的本机替身，所有外网请求都会失败。
'use strict';
const {chromium}=require('playwright-core');
const {scanAndFire}=require('./play-keys.cjs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const entry=pathToFileURL(path.resolve(__dirname,'../game/index.html')).href;
const output=path.resolve(__dirname,'../artifacts');
const key='cat_strike.achievements.v1';
const state=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
const snap=(p,id)=>p.screenshot({path:path.join(output,id+'.png')});
const errors=[];
const cache=new Map();
async function prepare(browser,mobile=false){
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:720},hasTouch:mobile,isMobile:mobile});
  p.setDefaultTimeout(6500);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort();});
  await p.exposeFunction('readDevice',k=>cache.get(k)||'');
  await p.exposeFunction('writeDevice',(k,v)=>cache.set(k,v) && true);
  await p.addInitScript(()=>{
    window.xhs={launchOptions:{miniToolEnv:{buildVersion:9510000}},miniTool:{
      async getStorage({key}){return {errMsg:'getStorage:ok',data:await window.readDevice(key)};},
      async setStorage({key,data}){await window.writeDevice(key,data);return {errMsg:'setStorage:ok'};},
      async getWindowInfo(){return {safeArea:{top:26},menuButtons:{capsule:{bottom:47,width:110,height:36}}};}
    }};
  });
  await p.goto(entry);
  await settle(p);return p;
}
async function settle(p){
  await p.waitForFunction(()=>window.Achievements && Achievements.ready());
  await p.evaluate(()=>document.fonts.ready);
  assert.equal(await p.evaluate(()=>Achievements.storage()),'device');
}
async function fit(p){
  const over=await p.evaluate(()=>{
    const box=document.querySelector('#panel');
    const bad=[...box.querySelectorAll('.challenge,.charmTile,.caseHeader,.map')].filter(el=>el.scrollWidth-el.clientWidth>2);
    return [box.scrollWidth-box.clientWidth,box.scrollHeight-box.clientHeight,bad.length];
  });
  assert(over[0]<3 && over[1]<3 && !over[2],JSON.stringify({viewport:p.viewportSize(),over}));
}
async function firstUnlock(browser){
  const p=await prepare(browser);
  const click=q=>p.locator(q).click();
  await click('#rewards');await fit(p);
  assert.equal(await p.locator('.locked').count(),8);
  await click('[data-charm="8"]');
  assert(await p.locator('[data-wear="8"]').isDisabled());
  assert.match(await p.locator('.caseHeader b').innerText(),/赋能/);
  await p.keyboard.press('Escape');
  await click('[data-mode=survival]');await click('[data-value=easy]');
  await snap(p,'survival-maps');
  await click('[data-cmd=start]');
  await scanAndFire(p,1);
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.kills>=1,null,{timeout:16000});
  await p.waitForSelector('#rewardToast canvas');await p.waitForTimeout(240);
  assert.match(await p.locator('#rewardToast').innerText(),/青铜挂饰已佩戴/);
  assert.equal((await state(p)).achievements.equipped,1);
  await snap(p,'charm-weapon');
  await click('#pause');
  const paused=await state(p);
  await click('#panel [data-cmd=rewards]');await fit(p);
  assert.equal(await p.locator('.challenge.done').count(),1);
  assert.equal(await p.locator('.worn').getAttribute('data-charm'),'1');
  await p.keyboard.press('Escape');
  assert.equal((await state(p)).screen,'pause');
  assert.equal((await state(p)).time,paused.time);
  await click('[data-cmd=home]');
  await p.evaluate(()=>Achievements.settled());
  assert.deepEqual([...cache.keys()],[key]);
  await p.reload();await settle(p);
  assert.equal((await state(p)).achievements.equipped,1);
  // 模拟一份来自上一局的档案，然后用实际 UI 切换，重开验证手动佩戴。
  const data=JSON.parse(cache.get(key));
  Object.assign(data.progress,{head:5,upgrade:3,elite:1,boss:1,survive:8,bomb:1,bio:0});
  data.equipped=6;cache.set(key,JSON.stringify(data));
  await p.reload();await settle(p);
  await click('#rewards');
  assert.equal(await p.locator('.worn').getAttribute('data-charm'),'6');
  await click('[data-charm="4"]');await click('[data-wear="4"]');
  await p.evaluate(()=>Achievements.settled());
  assert.equal(JSON.parse(cache.get(key)).equipped,4);
  await p.reload();await settle(p);await click('#rewards');
  assert.equal(await p.locator('.worn').getAttribute('data-charm'),'4');
  assert.equal(await p.locator('.locked').count(),2);
  assert.equal(await p.locator('.challenge.done').count(),6);
  await snap(p,'achievements');
  await p.keyboard.press('Escape');await click('[data-mode=bomb]');await click('[data-value=orbit]');
  await snap(p,'bomb-maps');await p.close();
}
async function layoutsAndMaps(browser){
  const p=await prepare(browser,true);
  const tap=q=>p.locator(q).tap();
  for(const [width,height] of [[390,844],[844,390],[568,320],[320,568],[768,1024],[1366,768]]){
    await p.setViewportSize({width,height});
    await p.waitForTimeout(80);
    await tap('#rewards');await fit(p);
    assert.equal(await p.locator('.charmTile canvas').count(),8);
    await tap('[data-charm="8"]');await fit(p);
    if(width===390 || width===844)await snap(p,'charms-'+width);
    await tap('header [data-cmd=back]');
  }
  await p.setViewportSize({width:390,height:844});
  for(const mode of ['survival','bomb','bio']){
    const ids=mode==='bomb'?['mill','isle','ruins','orbit','sugar','rail']:['dock','town','pine','market','reef','park','school','tower'];
    for(const id of ids){
      await tap('[data-mode='+mode+']');
      assert.deepEqual(await p.locator('.map').evaluateAll(all=>all.map(e=>e.dataset.value)),ids);
      await tap('[data-value='+id+']');
      if(mode==='bomb')await tap('[data-value="20"]');
      const name=await p.locator('.map.chosen').textContent();
      await tap('[data-cmd=start]');
      await p.waitForFunction(()=>JSON.parse(render_game_to_text()).steps>3);
      const row=await state(p);
      assert.equal(row.map,name);assert.equal(row.mode,mode);
      if(mode==='bomb')assert.deepEqual(row.alive,[20,20]);
      assert.equal(row.achievements.equipped,4);
      await tap('#pause');await tap('#panel [data-cmd=rewards]');await fit(p);
      await tap('header [data-cmd=back]');
      await tap('[data-cmd=home]');
    }
  }
  await p.close();
}
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    await firstUnlock(browser);await layoutsAndMaps(browser);assert.deepEqual(errors,[]);
    console.log('首杀自动佩戴、锁定与换装、读档、六种视口、18 个模式地图组合全部通过。');
  }finally{await browser.close();}
})().catch(e=>{console.error(e,errors);process.exitCode=1;});
