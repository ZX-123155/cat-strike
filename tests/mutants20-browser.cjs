// 本地入口或离线单文件。固定开局种子，模拟时钟走过备战前半段。键鼠、改键、触摸均由浏览器输入。
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const source=path.resolve(process.argv[2]||path.join(root,'game','index.html'));
const out=path.join(root,'artifacts','mutants20');
const snap=(page,id)=>page.screenshot({path:path.join(out,id+'.png')});
const state=page=>page.evaluate(()=>JSON.parse(render_game_to_text()));
const errors=[];

// 模拟先推进，HUD 在随后一次绘制时更新。按两边都进入目标状态的那一帧验收。
async function skillFrame(page,phase){
  await page.waitForFunction(target=>{
    const m=Sim.mutationState(room),button=document.getElementById('special');
    if(!m||!m.id||button.hidden||button.dataset.power!==m.id)return false;
    const expected=m.active?'active':m.wait?'cooling':'ready';
    return target===expected && target===button.dataset.ability && button.disabled===!!m.wait;
  },phase);
  return state(page);
}

async function open(browser,touch){
  const viewport=touch?{width:390,height:844}:{width:1366,height:768};
  const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch,offline:true});
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort();});
  await page.goto(pathToFileURL(source).href);
  await page.waitForFunction(()=>document.getElementById('loading').hidden);
  await page.evaluate(()=>document.fonts.ready);
  return page;
}
async function fit(page,tag){
  const issues=await page.evaluate(()=>{
    const panel=document.getElementById('panel'), errors=[];
    const seen=r=>r.left>=-1 && r.top>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
    for(const el of [panel,...panel.querySelectorAll('button,.heroDetail,.content,p,small,.choices')]){
      const b=el.getBoundingClientRect();
      // 关闭按钮用 :after 扩大点击区，图标和点击中心仍需在视口内。
      if(!seen(b)||!el.classList.contains('square')&&(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2))
        errors.push([el.className||el.tagName,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
      if(el.tagName==='BUTTON'&&!el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)))
        errors.push([el.className,'遮挡']);
    }
    return errors;
  });
  if(issues.length) await snap(page,tag+'-error');
  assert.deepEqual(issues,[],tag+' '+JSON.stringify(issues));
}
async function screens(page,tag,viewports){
  for(const [width,height] of viewports){
    await page.setViewportSize({width,height});
    await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height]);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const file=tag+'-'+width;
    await fit(page,file);
    if(width===390||width===844||width===1366)await snap(page,file);
  }
}
function fixture(){
  const create=Sim.create;
  Sim.create=(...args)=>{
    if(args[0]!=='bio')return create(...args);
    args[4]={7:11,12:11,18:741}[args[2]];
    return window.room=create(...args);
  };
}
async function role(browser,touch,size){
  const page=await open(browser,touch), act=touch?'tap':'click';
  const tap=sel=>page.locator(sel)[act]();
  const sizes=touch?[[320,568],[568,320],[844,390],[360,800],[768,1024],[390,844]]:[[1366,768]];
  if(!touch){
    await tap('#settings');await tap('[data-setting=keys]');await tap('[data-bind=hero]');
    await page.keyboard.press('v');await tap('[data-setting=save]');
    await page.waitForFunction(()=>Keymap.key('hero')==='V');
  }
  await page.evaluate(fixture);
  await tap('[data-mode=bio]');
  assert.equal(await page.locator('[data-choice=bioSize][aria-pressed=true]').getAttribute('data-value'),'12');
  await tap('[data-choice=bioSize][data-value="'+size+'"]');
  assert.equal((await state(page)).config.bioSize,size);
  await screens(page,'rooms',sizes);
  await tap('[data-cmd=back]');await tap('[data-mode=bomb]');
  assert.equal(await page.locator('[data-choice=size][aria-pressed=true]').getAttribute('data-value'),'5');
  await tap('[data-cmd=back]');await tap('[data-mode=bio]');
  await tap('[data-cmd=start]');
  const first=await state(page);
  assert.deepEqual(first.alive,[size,0]);
  assert.equal(first.mutation,null);
  await tap('#buy');await tap('[data-good=rifle]');
  await page.evaluate(()=>Sim.step(room,{},Math.max(0,room.timer-.2)));
  await page.locator('#panel.mutation').waitFor();
  const choice=await state(page);
  assert.equal(choice.screen,'mutation');
  assert.equal(choice.player.kind,'mother');
  assert.equal(choice.timer,180);
  assert.deepEqual(choice.alive,[size-choice.motherCount,choice.motherCount]);
  assert.equal(await page.locator('.mutation .heroArt canvas').count(),2);
  await page.waitForTimeout(280);
  await screens(page,'choice',sizes);
  assert.equal((await state(page)).time,choice.time);
  if(touch)await tap('[data-cmd=back]');
  else await page.keyboard.press('Escape');
  await page.waitForFunction(()=>room.time>10);
  if(touch)await tap('#special');
  else {
    await page.keyboard.press('h');
    assert.equal((await state(page)).screen,'battle');
    await page.keyboard.press('v');
  }
  await page.locator('#panel.mutation').waitFor();
  await page.evaluate(()=>{for(const a of room.actors)a.cd=60;});
  const id=touch?'guard':'sprint';
  if(touch)await tap('[data-mutation=guard]');
  else await page.keyboard.press('Numpad1');
  const ready=await skillFrame(page,'ready');
  assert.equal(ready.mutation.id,id);
  assert.equal(ready.screen,'battle');
  assert.equal(ready.mutation.wait,0);
  assert.equal(ready.player.lastShot,null);
  assert.equal(ready.player.weapon,'claw');
  if(!touch)assert.match(await page.locator('#special').innerText(),/\[V\]/);
  await page.waitForFunction(()=>room.time>11.55);
  if(touch)await tap('#special');
  else await page.keyboard.press('v');
  const active=await skillFrame(page,'active');
  assert(active.mutation.active&&active.mutation.remaining>0);
  assert.match(await page.locator('#objective').innerText(),touch?/减伤48%/:/移速\+34%/);
  assert(await page.locator('#special').isDisabled());
  await snap(page,id+'-active');
  await page.keyboard.press('e');
  assert.equal((await state(page)).player.mutation.readyAt,active.player.mutation.readyAt);
  await skillFrame(page,'cooling');
  assert.match(await page.locator('#special').innerText(),/冷却/);
  assert.match(await page.locator('#objective').innerText(),/冷却中/);
  await snap(page,id+'-cooling');
  await page.evaluate(()=>Sim.step(room,{},room.player.mutation.readyAt-room.time));
  await skillFrame(page,'ready');
  if(touch)await tap('#special');
  else await page.keyboard.press('e');
  assert((await skillFrame(page,'active')).player.mutation.readyAt>active.player.mutation.readyAt);
  await page.close();
}
// 先后画同一帧，只有对面的变异体是否开启技能不同。隔墙时连边缘粒子也不应泄露位置。
async function effects(page){
  const frames=await page.evaluate(()=>{
    const s=Sim.create('bio','dock',7,'attack',11);
    Sim.step(s,{},10);
    const p=s.player,a=s.actors.find(b=>b.kind==='mother');
    s.actors=[a];
    Object.assign(a,{x:p.x+4,y:p.y,a:Math.PI,flash:0});
    s.map={...s.map,grid:s.map.grid.map(row=>row.slice())};
    const world=document.getElementById('world'),c=world.getContext('2d');
    function frame(id,on){
      Object.assign(a.mutation,{id,until:on?s.time+3:0,readyAt:s.time+16});
      const snapshot=JSON.stringify([s.seed,a,p]);
      View.draw(s,960,540,false,false,270);
      if(snapshot!==JSON.stringify([s.seed,a,p]))throw Error('绘制影响了模拟');
      return new Uint32Array(c.getImageData(0,0,world.width,world.height).data.buffer);
    }
    function pixels(id,wall){
      s.map.grid[Math.floor(p.y)][Math.floor(p.x)+2]=wall;
      const base=frame(id,false),changed=frame(id,true);
      return base.reduce((n,pixel,i)=>n+(pixel!==changed[i]),0);
    }
    return ['sprint','guard'].map(id=>[id,pixels(id,0),pixels(id,1)]);
  });
  for(const [id,open,blocked] of frames){
    assert(open>0,id+' 没有像素特效');
    assert.equal(blocked,0,id+' 隔墙仍见像素特效');
  }
}
async function infected(browser){
  const page=await open(browser,false);
  await effects(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  await effects(page);
  await page.evaluate(fixture);
  await page.click('[data-mode=bio]');
  await page.click('[data-choice=bioSize][data-value="7"]');
  await page.click('[data-cmd=start]');
  assert.equal((await state(page)).size,7);
  await page.evaluate(()=>{
    Sim.step(room,{},room.timer);
    const p=room.player,a=room.actors.find(b=>b.kind==='mother');
    for(const b of room.actors)b.cd=60;
    Object.assign(a,{x:p.x+.65,y:p.y,cd:0,think:0});
    Sim.step(room,{},1/60);
  });
  const ready=await skillFrame(page,'ready');
  assert.equal(ready.screen,'battle');
  assert.equal(ready.player.kind,'zombie');
  assert(['sprint','guard'].includes(ready.mutation.id));
  const hint=await page.locator('#keys').innerText();
  assert.match(hint,/爪击.*H 技能/,'变异体应提示爪击和技能，实际为「'+hint+'」。请确认测试入口已同步最新 HUD。');
  assert.match(await page.locator('#objective').innerText(),/变异体.*就绪/);
  await page.keyboard.press('h');
  assert((await skillFrame(page,'active')).mutation.active);
  await snap(page,'infected-active');
  await page.close();
}
async function run(){
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    await infected(browser);
    await role(browser,false,12);
    await role(browser,true,18);
    assert.deepEqual(errors,[]);
    console.log('生化房间、母体选技、普通感染、像素特效遮挡、改键、触摸、暂停、冷却及横竖屏布局通过。');
  }finally{await browser.close();}
}
run().catch(e=>{console.error('测试入口',source,e,errors);process.exitCode=1;});
