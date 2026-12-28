// Offline end-to-end layout exercise. Only this browser page can see the in-memory host double.
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const base=path.resolve(__dirname,'..');
const entry=pathToFileURL(path.join(base,'game','index.html')).href;
const shots=path.join(base,'artifacts');
const state=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
const near=(a,b)=>Math.abs(a-b)<2;
async function center(p,q) {
  const r=await p.locator(q).boundingBox();
  assert(r,q+' not visible');
  return {x:r.x+r.width/2,y:r.y+r.height/2,width:r.width,height:r.height};
}
async function drag(p,cdp,selector,x,y) {
  const a=await center(p,selector);
  const dispatch=(type,coords)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:coords});
  await dispatch('touchStart',[{id:11,x:a.x,y:a.y}]);
  for(let i=1;i<=6;i++) await dispatch('touchMove',[{id:11,x:a.x+(x-a.x)*i/6,y:a.y+(y-a.y)*i/6}]);
  await dispatch('touchEnd',[]);
}
async function run() {
  fs.mkdirSync(shots,{recursive:true});
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  const cache=new Map(), issues=[], writes=[];
  try {
    const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    const cdp=await p.context().newCDPSession(p);
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>issues.push(e.message));
    await p.route(/^https?:/,r=>{issues.push('remote request');return r.abort();});
    await p.exposeFunction('readMock',key=>cache.get(key)||'');
    await p.exposeFunction('writeMock',(key,data)=>{if(key==='cat_strike.controls.v1')writes.push(key);cache.set(key,data);});
    await p.addInitScript(()=>{
      window.xhs={launchOptions:{miniToolEnv:{buildVersion:9560000}},miniTool:{
        async getWindowInfo(){return {safeArea:{top:22},menuButtons:{capsule:{bottom:47,width:110,height:36}}};},
        async getStorage({key}){return {errMsg:'getStorage:ok',data:await window.readMock(key)};},
        async setStorage({key,data}){await window.writeMock(key,data);return {errMsg:'setStorage:ok'};}
      }};
    });
    const tap=selector=>p.locator(selector).tap();
    const action=id=>tap('[data-setting='+id+']');
    const snap=name=>p.screenshot({path:path.join(shots,name+'.png')});
    await p.goto(entry);
    await p.evaluate(()=>document.fonts.ready);
    await tap('#settings');
    assert.equal((await state(p)).screen,'settings');
    assert.equal(await p.locator('.movable').count(),9);
    await snap('controls');
    const baseFire=await center(p,'[data-move=fire]');
    await drag(p,cdp,'[data-move=fire]',515,221);
    await action('bigger');
    const chosen=await center(p,'[data-move=fire]');
    assert(near(chosen.x,515) && near(chosen.y,221) && near(chosen.width,baseFire.width*1.1));
    await action('flip');assert((await center(p,'[data-move=stick]')).x>422);
    await action('flip');
    await action('dock');assert((await center(p,'#editorDock')).y>195);
    await action('keys');await snap('keyboard');
    assert.equal(await p.locator('[data-bind]').count(),20);
    await tap('[data-bind=fire]');await p.keyboard.press('k');
    await tap('[data-bind=pause]');await p.keyboard.press('n');
    await tap('[data-bind=secondary]');await p.keyboard.press('f');
    assert.equal(await p.locator('[data-bind=aim] kbd').innerText(),'2');
    assert.match(await p.locator('#editorHint').innerText(),/交换/);
    await action('look');await action('high');await action('slower');
    assert.match(await p.locator('#lookValue').innerText(),/140%/);
    await action('save');
    await p.getByText('按键设置已保存到本机').waitFor();
    assert.deepEqual(writes,['cat_strike.controls.v1']);
    await p.reload();
    await p.waitForFunction(()=>Keymap.key('fire')==='K');
    assert.equal(await p.evaluate(()=>Editor.sensitivity()),1.4);
    await tap('[data-mode=survival]');await tap('[data-value=easy]');await tap('[data-cmd=start]');
    const live=await center(p,'[data-act=fire]');
    assert(near(live.x,chosen.x) && near(live.y,chosen.y) && near(live.width,chosen.width));
    await tap('[data-act=melee]');await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.weapon==='knife');
    await p.keyboard.press('f');await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.weapon==='pistol');
    assert.equal(await p.locator('[data-act=secondary] kbd').textContent(),'F');
    await p.keyboard.press('j');await p.waitForTimeout(180);
    assert.equal((await state(p)).player.ammo,12);
    await p.keyboard.press('k');await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.ammo===11);
    await p.waitForTimeout(350);await tap('[data-act=fire]');
    await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.ammo===10);
    await p.keyboard.press('n');assert.equal((await state(p)).screen,'pause');
    const paused=await state(p);
    await tap('#panel [data-cmd=settings]');
    await action('flip');await action('save');
    assert.equal((await state(p)).screen,'pause');assert.equal((await state(p)).time,paused.time);
    await tap('.big[data-cmd=back]');
    const stick=await center(p,'#stick');assert(stick.x>422);
    await drag(p,cdp,'#stick',stick.x,stick.y-45);
    assert((await state(p)).player.x>paused.player.x);
    await tap('#pause');await tap('[data-cmd=home]');
    await p.setViewportSize({width:390,height:844});
    await tap('#settings');
    await action('reset');await action('keys');await action('reset');await action('cancel');
    await tap('#settings');
    assert.equal(await p.evaluate(()=>Keymap.key('fire')),'K');
    assert((await center(p,'[data-move=stick]')).y>422);
    await drag(p,cdp,'[data-move=aim]',170,540);
    const rotated=await center(p,'[data-move=aim]');
    assert(near(rotated.x,170) && near(rotated.y,540));
    await action('save');
    await tap('[data-mode=survival]');await tap('[data-cmd=start]');
    const liveAim=await center(p,'[data-act=aim]');
    assert(near(liveAim.x,rotated.x) && near(liveAim.y,rotated.y));
    await tap('[data-act=aim]');await p.waitForSelector('[data-act=aim].on');
    await tap('#pause');await tap('[data-cmd=home]');await tap('#settings');
    await action('reset');await action('keys');await action('reset');await action('save');
    await p.getByText('按键设置已保存到本机').waitFor();
    assert.equal(await p.evaluate(()=>Keymap.key('fire')),'J');
    assert.equal(writes.length,4);
    // The joystick itself must receive events even outside the default left/right strips.
    await p.setViewportSize({width:844,height:390});
    await tap('#settings');
    await drag(p,cdp,'[data-move=stick]',422,220);
    await action('save');
    await tap('[data-mode=survival]');await tap('[data-cmd=start]');
    const middle=await center(p,'#stick');
    assert(near(middle.x,422) && near(middle.y,220));
    const before=(await state(p)).player.x;
    await drag(p,cdp,'#stick',middle.x,middle.y-46);
    assert((await state(p)).player.x>before,'摇杆移至屏幕中央后仍应能向前移动');
    assert.deepEqual(issues,[]);
    console.log('Controls — 9 movable targets, left hand, size, 20 bindings, conflict swap, slots, cancel, host restore, rotation, active play and reset passed.');
  } finally {await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
