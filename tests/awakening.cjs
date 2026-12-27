// 离线整页回归。建局后只布置残局站位、存活阵容和冷却，觉醒与压制都由正常战斗触发。
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'), out=path.join(root,'artifacts');
const entry=pathToFileURL(path.join(root,'game','index.html')).href;
const state=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
const snap=(p,file)=>p.screenshot({path:path.join(out,file+'.png')});
const errors=[];

function prepare(mother) {
  const create=Sim.create;
  Sim.create=function(...args) {
    if(args[0]!=='bio') return create(...args);
    args[4]=mother?11:321;
    const s=create(...args);
    Sim.step(s,{},10);
    const p=s.player;
    if(s.phase!=='fight' || (p.kind==='mother')!==mother) throw Error('生化抽签结果已变化');
    const humans=s.actors.filter(a=>!a.team);
    // 观察普通枪叠加压制需要至少四名人类，三人以下会自动觉醒。
    const live=mother?humans.slice(0,4):[s.actors.find(a=>a.kind==='mother'),...humans.slice(0,2)];
    for(const a of s.actors) {
      const i=live.indexOf(a);
      if(i<0) {a.dead=true; a.hp=0;continue;}
      if(mother&&i===3){a.cd=a.think=90;continue;}
      if(mother) Object.assign(a,{x:p.x+5.1+Math.abs(i-1)*.41,y:p.y+(i-1)*1.2,
        cd:2.7+i*.06,a:Math.PI});
      else Object.assign(a,{x:p.x+(i?2.9:6),y:p.y+[0,-1.2,1.2][i],cd:90,a:i?0:Math.PI});
    }
    window.matchFixture=s;
    return s;
  };
}

async function start(browser,{touch=false,custom=false,mother=false}={}) {
  const viewport=touch?{width:390,height:844}:{width:1440,height:810};
  const page=await browser.newPage({viewport,offline:true,isMobile:touch,hasTouch:touch});
  page.setDefaultTimeout(6500);
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route(/^https?:/,r=>{errors.push('外部请求 '+r.request().url());return r.abort();});
  await page.goto(entry);
  await page.waitForFunction(()=>document.getElementById('loading').hidden);
  await page.evaluate(()=>document.fonts.ready);
  if(custom) {
    await page.locator('#settings').click();
    await page.locator('[data-setting=keys]').click();
    await page.locator('[data-bind=hero]').click();
    await page.keyboard.press('v');
    await page.locator('[data-setting=save]').click();
    await page.waitForFunction(()=>Keymap.key('hero')==='V');
  }
  await page.evaluate(prepare,mother);
  const act=touch?'tap':'click';
  await page.locator('[data-mode=bio]')[act]();
  await page.locator('[data-cmd=start]')[act]();
  await page.waitForFunction(isMother=>window.matchFixture && matchFixture.time>10 &&
    (isMother || matchFixture.canHero),mother);
  return page;
}

// 在实际屏幕坐标系核对字形、按钮和面板均能显示，旋转后仍使用视口边界。
function layout() {
  const panel=document.querySelector('#panel.awakening');
  const bad=[];
  const box=panel.getBoundingClientRect();
  const contained=(r,outer)=>r.left>=outer.left-1 && r.right<=outer.right+1 &&
    r.top>=outer.top-1 && r.bottom<=outer.bottom+1;
  if(!contained(box,{left:0,top:0,right:innerWidth,bottom:innerHeight})) bad.push('面板越界');
  for(const el of [panel,...panel.querySelectorAll('header,.content,p,.heroPair,button,.heroArt,b,.heroDetail,strong,small')]) {
    const rect=el.getBoundingClientRect(), label=el.className||el.tagName;
    if(!rect.width || !rect.height || !contained(rect,box)) bad.push('元素越界 '+label);
    // 可见溢出的行框受字体留白影响，关闭键还带有扩大的伪元素点击区。
    // 只在有裁剪或可滚动的布局容器内检查实际溢出。
    const css=getComputedStyle(el);
    if(el.clientWidth && !el.classList.contains('square') &&
        ((css.overflowX!=='visible' && el.scrollWidth>el.clientWidth+1) ||
         (css.overflowY!=='visible' && el.scrollHeight>el.clientHeight+1)))
      bad.push('内容溢出 '+label+' '+el.scrollWidth+'×'+el.scrollHeight+' / '+el.clientWidth+'×'+el.clientHeight);
    if(el.tagName==='BUTTON' && !el.contains(document.elementFromPoint(
      (rect.left+rect.right)/2,(rect.top+rect.bottom)/2))) bad.push('遮挡 '+label);
  }
  return {bad,turn:document.getElementById('root').classList.contains('rotated'),w:innerWidth,h:innerHeight};
}

async function menu(page) {
  await page.locator('#panel.awakening').waitFor();
  await page.waitForTimeout(280);
  const s=await state(page);
  assert.equal(s.screen,'awakening');
  assert.equal(s.canHero,true);
  assert.equal(s.player.kind,'human');
  assert.equal(s.alive[0],3);
  for(const id of ['launcher','blade']) {
    const choice=page.locator('button[data-awaken='+id+']');
    assert(await choice.isVisible());
    assert.equal(await choice.locator('canvas').count(),1);
  }
  const v=await page.evaluate(layout);
  assert.deepEqual(v.bad,[],v.w+'×'+v.h+' '+v.bad.join(' / '));
  assert.equal(v.turn,v.w<v.h);
  return s;
}

async function resumed(page,before,weapon) {
  await page.waitForFunction(t=>matchFixture.time>t+.12,before.time);
  const s=await state(page);
  assert.equal(s.screen,'battle');
  assert.equal(s.canHero,!weapon);
  assert.equal(s.player.kind,weapon?'hero':'human');
  assert.equal(s.player.weapon,weapon||'pistol');
  assert.equal(s.player.hp,weapon?200:100);
  assert.equal(s.player.lastShot,null,'界面操作穿透开火');
  assert.equal(s.player.stock.pistol.ammo,12);
  if(weapon==='launcher') assert.equal(s.player.ammo,4);
  if(weapon) {
    assert.deepEqual(s.player.owned,['knife','pistol',weapon]);
    assert(await page.locator('#special').isHidden());
  }
}
async function desktop(browser,custom) {
  const p=await start(browser,{custom});
  const key=custom?'v':'h', id=custom?'blade':'launcher';
  assert.match(await p.locator('#special').innerText(),custom?/\[V\]/:/\[H\]/);
  if(custom) {
    await p.keyboard.press('h');
    await p.waitForTimeout(150);
    assert.equal((await state(p)).screen,'battle','旧绑定仍生效');
  }
  await p.keyboard.press(key);
  const first=await menu(p);
  if(!custom) await snap(p,'awakening');
  await p.keyboard.down('w');
  await p.keyboard.press('j');
  await p.keyboard.press('q');
  await p.waitForTimeout(350);
  await p.keyboard.up('w');
  assert.deepEqual(await state(p),first,'觉醒选择期间仍有游戏事件推进');
  await p.keyboard.press('Escape');
  await resumed(p,first,null);
  await p.locator('#special').click();
  const second=await menu(p);
  await p.keyboard.press(custom?'Digit2':'Digit1');
  await resumed(p,second,id);
  await p.keyboard.press('Digit2');
  await p.waitForFunction(()=>matchFixture.player.weapon==='pistol');
  await p.keyboard.press(id==='blade'?'Digit3':'Digit1');
  await p.waitForFunction(k=>matchFixture.player.weapon===k,id);
  await p.keyboard.press(key);
  await p.waitForTimeout(100);
  assert.equal((await state(p)).screen,'battle','重复觉醒');
  await p.close();
}

async function touch(browser,id) {
  const page=await start(browser,{touch:true});
  const tap=sel=>page.locator(sel).tap();
  await tap('#special');
  const before=await menu(page);
  await tap('#panel [data-cmd=back]');
  await resumed(page,before,null);
  await tap('#special');
  const opened=await menu(page);
  for(const [width,height] of (id==='blade'?[[844,390],[320,568],[667,375],[390,844]]:[[844,390]])) {
    await page.setViewportSize({width,height});
    const now=await menu(page);
    assert.equal(now.time,opened.time,'转屏时计时器未冻结');
    assert.equal(now.steps,opened.steps);
  }
  await tap('button[data-awaken='+id+']');
  await resumed(page,opened,id);
  for(const weapon of id==='blade'?['pistol',id]:['knife','pistol',id]) {
    const slot={knife:'melee',blade:'melee',pistol:'secondary',launcher:'primary'}[weapon];
    await tap('#weaponSlots [data-act='+slot+']');
    await page.waitForFunction(w=>matchFixture.player.weapon===w,weapon);
  }
  assert.equal((await state(page)).player.lastShot,null);
  await page.close();
}

async function suppression(browser) {
  const page=await start(browser,{mother:true});
  const panel=page.locator('#status-suppressed');
  assert(await panel.isHidden());
  await page.waitForFunction(()=>matchFixture.player.stacks===3 && matchFixture.player.suppression>0);
  const pin=await page.evaluate(()=>{
    const s=matchFixture,p=s.player;
    for(const a of s.actors) a.cd=90;
    return {title:document.getElementById('pinTitle').textContent,power:document.getElementById('pinPower').textContent,
      hp:p.hp,remaining:p.suppression,time:s.time,percent:Math.round((1-Sim.suppressionScale(p))*100)};
  });
  assert(pin.hp<2000 && pin.hp>0 && pin.remaining>0);
  assert.equal(pin.title,'压制 ×3');
  assert.equal(pin.percent,60);
  assert.equal(pin.power,'减速 '+pin.percent+'%');
  assert(await panel.isVisible());
  await snap(page,'suppression');
  assert(await panel.isVisible(),'截图前压制已经结束');
  await page.waitForFunction(()=>!matchFixture.player.suppression);
  assert(await panel.isHidden());
  const clean=await state(page);
  assert.equal(clean.player.stacks,0);
  assert(clean.time-pin.time>=pin.remaining-1e-6);
  await page.close();
  return pin;
}

async function run() {
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    await desktop(browser,false);
    await desktop(browser,true);
    await touch(browser,'blade');
    await touch(browser,'launcher');
    const pin=await suppression(browser);
    assert.deepEqual(errors,[]);
    console.log('英雄界面通过，核对冻结、取消、原键/改键、数字选择、横竖屏触控、换枪、实战压制及恢复。',pin);
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);console.error(errors);process.exitCode=1;});
