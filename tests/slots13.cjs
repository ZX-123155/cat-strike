// 游戏页离线验收。用受控残局和定点掉落缩短等待，换装操作使用真实按键、点击和触摸。
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'), shots=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2] || path.join(root,'game','index.html'))).href;
const issues=[];
const state=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
const slot=(p,id)=>p.locator('#weaponSlots [data-act='+id+']');
const snap=(p,name)=>p.screenshot({path:path.join(shots,'slots13-'+name+'.png')});
const tick=async p=>{
  const before=(await state(p)).steps;
  await p.waitForFunction(n=>JSON.parse(render_game_to_text()).steps>n+2,before);
};
async function open(browser,width,height,touch=false) {
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,offline:true});
  p.setDefaultTimeout(4800);
  p.on('pageerror',e=>issues.push(e.message));
  await p.route(/^https?:/,route=>{issues.push(route.request().url());return route.abort();});
  await p.goto(entry);
  await p.waitForSelector('#loading',{state:'hidden'});
  await p.evaluate(()=>document.fonts.ready);
  return p;
}
async function start(p,mode,method='click') {
  await p.locator('[data-mode='+mode+']')[method]();
  await p.locator('[data-cmd=start]')[method]();
  await p.locator('#weaponSlots').waitFor();
}
async function held(p,id,weapon) {
  await p.waitForFunction(w=>JSON.parse(render_game_to_text()).player.weapon===w,weapon);
  assert.equal(await p.locator('#weaponSlots [aria-pressed=true]').count(),1);
  const button=slot(p,id);
  assert.equal(await button.getAttribute('aria-pressed'),'true');
  assert.equal(await button.getAttribute('data-weapon'),weapon);
  assert.equal(await button.locator('span').getAttribute('data-art'),weapon);
  assert.equal(await button.locator('canvas').count(),1);
  assert.equal(await button.isEnabled(),true);
  assert.equal(await p.locator('#gun').textContent(),await p.evaluate(w=>Sim.weapons[w].name,weapon));
}
function checkArea() {
  const bar=document.getElementById('weaponSlots');
  const box=bar.getBoundingClientRect(),bad=[];
  if(box.left<0 || box.right>innerWidth || box.top<0 || box.bottom>innerHeight) bad.push('武器栏越界');
  if(box.left<innerWidth/2 && box.right>innerWidth/2 && box.top<innerHeight/2 && box.bottom>innerHeight/2)
    bad.push('武器栏覆盖准星');
  for(const el of document.querySelectorAll('#ammo,#vitals,#special,#keys,#touch>button,#stick,#buy,#pause')) {
    const r=el.getBoundingClientRect();
    if(r.width && r.height && box.right>r.left && box.left<r.right && box.bottom>r.top && box.top<r.bottom)
      bad.push('武器栏覆盖 '+(el.id||el.dataset.act));
  }
  for(const el of bar.querySelectorAll('button')) {
    const r=el.getBoundingClientRect();
    const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    if(Math.min(r.width,r.height)<32 || !el.contains(top)) bad.push('按钮过小或被遮挡 '+el.dataset.act);
    const art=el.querySelector('canvas').getBoundingClientRect();
    if(!art.width || art.left<r.left || art.top<r.top || art.right>r.right || art.bottom>r.bottom)
      bad.push('武器图标越界 '+el.dataset.act);
  }
  return bad;
}
async function emptySlot(p,touch) {
  await held(p,'secondary','pistol');
  assert(await slot(p,'primary').isDisabled());
  const r=await slot(p,'primary').boundingBox();
  const x=r.x+r.width/2,y=r.y+r.height/2;
  if(touch) await p.touchscreen.tap(x,y);
  else await p.mouse.click(x,y);
  for(const code of ['1','q','4','5']) await p.keyboard.press(code);
  if(!touch) await p.mouse.wheel(0,-260);
  await tick(p);
  await held(p,'secondary','pistol');
  const s=await state(p);
  assert.equal(s.player.ammo,12);
  assert.equal(s.player.lastShot,null);
  assert.equal(await p.locator('[data-act=cycle]').count(),0);
}
async function desktop(browser) {
  const p=await open(browser,1280,720);
  await p.locator('#help').click();
  assert.match(await p.locator('.controls').innerText(),/点图标/);
  const help=await p.locator('#panel').innerText();
  assert.match(help,/近敌方位[\s\S]*双箭头表示贴近/);
  assert.doesNotMatch(help.replace('双箭头表示贴近',''),/双箭头|Q 换枪|轮换/);
  const overflow=await p.locator('#panel').evaluate(el=>el.scrollHeight-el.clientHeight);
  assert(overflow<=2,'玩法说明溢出 '+overflow);
  await p.keyboard.press('Escape');
  await start(p,'survival');
  assert(await p.locator('#stick').isHidden());
  assert.deepEqual(await p.evaluate(checkArea),[]);
  await emptySlot(p,false);
  await snap(p,'empty');
  await slot(p,'melee').click();await held(p,'melee','knife');
  await slot(p,'secondary').click();await held(p,'secondary','pistol');
  await p.keyboard.press('3');await held(p,'melee','knife');
  await p.keyboard.press('2');await held(p,'secondary','pistol');
  await slot(p,'melee').focus();await p.keyboard.press('Enter');await held(p,'melee','knife');
  await slot(p,'secondary').focus();await p.keyboard.press('Space');await held(p,'secondary','pistol');
  const s=await state(p);
  assert.equal(s.player.ammo,12);
  assert.equal(s.player.jump,0);
  await p.close();
}
async function shop(browser,touch) {
  const p=touch?await open(browser,844,390,true):await open(browser,1440,810);
  const method=touch?'tap':'click',act=q=>p.locator(q)[method]();
  await start(p,'bio',method);
  assert.deepEqual(await p.evaluate(checkArea),[]);
  await act('#buy');
  for(const id of ['rifle','mg','sheriff','shorty']) await act('[data-good='+id+']');
  const paid=(await state(p)).player.money;
  await act('[data-good=rifle]');await act('[data-good=sheriff]');
  assert.equal((await state(p)).player.money,paid);
  await act('.shopFoot [data-cmd=back]');
  await held(p,'secondary','sheriff');
  assert.deepEqual((await state(p)).player.slots,{primary:'rifle',secondary:'sheriff',melee:'knife'});
  for(const [id,weapon] of [['primary','rifle'],['melee','knife'],['secondary','sheriff'],['primary','rifle']]) {
    await slot(p,id)[method]();await held(p,id,weapon);
  }
  await snap(p,touch?'touch':'desktop');
  for(const [code,id,weapon] of [['2','secondary','sheriff'],['3','melee','knife'],['1','primary','rifle']]) {
    await p.keyboard.press(code);await held(p,id,weapon);
  }
  assert.equal((await state(p)).player.lastShot,null);
  await p.close();
}
async function rotate(browser) {
  const p=await open(browser,390,844,true);
  await start(p,'survival','tap');
  await emptySlot(p,true);
  for(const [width,height] of [[390,844],[844,390],[320,568],[568,320],[768,1024],[1024,768]]) {
    await p.setViewportSize({width,height});
    await p.waitForFunction(rotated=>document.getElementById('root').classList.contains('rotated')===rotated,width<height);
    await tick(p);
    assert.deepEqual(await p.evaluate(checkArea),[],width+' × '+height);
    await slot(p,'melee').tap();await held(p,'melee','knife');
    await slot(p,'secondary').tap();await held(p,'secondary','pistol');
    if(width===320) await snap(p,'rotated');
  }
  await p.close();
}
async function migrate(browser) {
  // 在独立浏览器上下文中注入老格式快照。独立 HTML 用自己的持久化接口。
  const p=await open(browser,1280,720);
  const key='cat_strike.controls.v1';
  if(!process.argv[2]) await p.addInitScript(()=>{
    window.catStrikeStorage={
      async getStorage({key}) {return {errMsg:'getStorage:ok',data:localStorage.getItem(key)};},
      async setStorage({key,data}) {localStorage.setItem(key,data);return {errMsg:'setStorage:ok'};}
    };
  });
  for(const count of [20,23]) {
    const original=await p.evaluate(({count,key})=>{
      const touch=PadLayout.defaults(),keys=Keymap.defaults();
      delete keys.primary;delete keys.secondary;delete keys.melee;
      if(count===20){delete keys.lookUp;delete keys.lookDown;delete keys.level;}
      Object.assign(keys,{cycle:'KeyQ',pistol:'Numpad7',knife:'KeyX',rifle:'Digit2',mg:'Digit3',sniper:'Digit4',fire:'KeyZ'});
      delete touch.pos.weaponSlots;
      touch.pos.cycle={x:.46,y:.915,size:90};
      const data=JSON.stringify({touch,keys});
      localStorage.setItem(key,data);
      return data;
    },{count,key});
    await p.reload();
    await p.waitForFunction(()=>Keymap.key('melee')==='X' && Keymap.key('fire')==='Z');
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),original);
    await p.locator('#settings').click();
    await p.locator('[data-move=weaponSlots]').click();
    assert.equal(await p.locator('#activeControl').textContent(),'武器栏 90%');
    await p.locator('[data-setting=bigger]').click();
    await p.locator('[data-setting=save]').click();
    await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).touch.pos.weaponSlots,key);
    const saved=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert(!('cycle' in saved.keys) && !('cycle' in saved.touch.pos));
    assert.equal(saved.keys.secondary,'Numpad7');
    assert.deepEqual(saved.touch.pos.weaponSlots,{x:.46,y:.915,size:100});
    await p.reload();
    await start(p,'survival');
    assert.equal(await slot(p,'secondary').locator('kbd').textContent(),'小键7');
    await p.keyboard.press('x');await held(p,'melee','knife');
    await p.keyboard.press('Numpad7');await held(p,'secondary','pistol');
    assert.deepEqual(await p.evaluate(checkArea),[]);
  }
  await p.close();
}
async function role(browser,id) {
  const p=await open(browser,390,844,true);
  await p.evaluate(id=>{
    const create=Sim.create;
    Sim.create=(...args)=>{
      args[4]=id==='claw'?11:321;
      const s=create(...args);
      Sim.buy(s,'rifle');Sim.buy(s,'sheriff');
      Sim.step(s,{},10);
      if((s.player.weapon==='claw')!==(id==='claw')) throw Error('测试种子的母体身份已变化');
      let humans=0;
      for(const a of s.actors) {
        if(!a.team && ++humans>2) {a.dead=true;a.hp=0;}
        a.cd=60;
      }
      return s;
    };
  },id);
  await p.locator('[data-mode=bio]').tap();
  await p.locator('[data-cmd=start]').tap();
  if(id==='claw') {
    await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.weapon==='claw');
    for(const code of ['1','2','3']) await p.keyboard.press(code);
    await tick(p);
    assert(await p.locator('#weaponSlots').isHidden());
    assert.equal((await state(p)).player.weapon,'claw');
  } else {
    await p.locator('#special').tap();
    await p.locator('[data-awaken='+id+']').tap();
    const primary=id==='launcher'?id:'rifle',melee=id==='blade'?id:'knife';
    await held(p,id==='launcher'?'primary':'melee',id);
    assert.deepEqual((await state(p)).player.slots,{primary,secondary:'sheriff',melee});
    for(const [slotId,w] of [['secondary','sheriff'],['primary',primary],['melee',melee]]) {
      await slot(p,slotId).tap();await held(p,slotId,w);
    }
  }
  await p.close();
}
async function crate(browser) {
  const p=await open(browser,844,390,true);
  await p.evaluate(()=>{
    const create=Sim.create;
    Sim.create=(...args)=>{
      const s=create(...args);
      for(const a of s.actors) {a.cd=60;a.hp=a.maxHp=10000;}
      s.drops.push({kind:'crate',x:s.player.x,y:s.player.y,life:24});
      return s;
    };
  });
  await start(p,'survival','tap');
  await held(p,'primary','rocket');
  assert.equal((await state(p)).player.ammo,5);
  assert(await p.locator('[data-act=reload]').isHidden());
  await slot(p,'secondary').tap();await held(p,'secondary','pistol');
  assert(await p.locator('[data-act=reload]').isVisible());
  await slot(p,'primary').tap();await held(p,'primary','rocket');
  await snap(p,'rocket');
  await p.keyboard.down('j');
  await p.waitForFunction(()=>!JSON.parse(render_game_to_text()).player.owned.includes('rocket'),null,{timeout:10000});
  await p.keyboard.up('j');
  await held(p,'secondary','pistol');
  assert(await slot(p,'primary').isDisabled());
  assert(await p.locator('[data-act=reload]').isVisible());
  await p.close();
}
async function run() {
  fs.mkdirSync(shots,{recursive:true});
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    await desktop(b);await shop(b,false);await shop(b,true);await rotate(b);await migrate(b);await crate(b);
    for(const id of ['launcher','blade','claw']) await role(b,id);
    assert.deepEqual(issues,[]);
    console.log('武器栏通过桌面和触屏直选、空槽防误触、键盘辅助、商店换装、横竖转屏、两版旧档迁移、火箭筒回切、英雄和变异验证。');
  } finally {await b.close();}
}
run().catch(e=>{console.error(e,issues);process.exitCode=1;});
