// 离线整页。验证真实输入、强弱两种剑气、护盾与疾跑的第一和第三人称反馈，以及临空边缘无遮挡。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(root,'dist/cat-strike.html'))).href;
const errors=[];
async function start(browser,touch=false){
  const viewport=touch?{width:390,height:844}:{width:1280,height:720};
  const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch,offline:true});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort();});
  page.setDefaultTimeout(9000);
  await page.goto(entry);
  await page.waitForFunction(()=>document.getElementById('loading').hidden);
  await page.evaluate(()=>document.fonts.ready);
  return page;
}
function sheet(){
  const ok=(value,message)=>{if(!value)throw Error(message);};
  const board=document.createElement('canvas'),screen=document.getElementById('world');
  board.width=984;board.height=8+4*306;
  const ctx=board.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  ctx.fillStyle='#111f39';ctx.fillRect(0,0,board.width,board.height);
  function draw(s,i,name){
    View.draw(s,480,270,false,false,270);
    if(name){
      const x=8+(i%2)*488,y=8+306*(i>>1);
      ctx.drawImage(screen,x,y);
      ctx.fillStyle='#dceaff';ctx.font='16px Fusion, sans-serif';ctx.fillText(name,x+2,y+292);
    }
    return new Uint32Array(screen.getContext('2d').getImageData(0,0,480,270).data.buffer);
  }
  function diff(a,b,region=null){
    let n=0;
    // 浏览器在 GPU 和软件画布间切换时，半透明阴影的颜色可差一个量化单位。
    for(let i=0;i<a.length;i++) {
      if(a[i]===b[i] || region&&!region(i%480,i/480|0))continue;
      for(let k=0;k<=24;k+=8)if(Math.abs(((a[i]>>>k)&255)-((b[i]>>>k)&255))>2){n++;break;}
    }
    return n;
  }
  const f=Sim.create('bio','dock',12,'attack',17,'normal');
  Sim.step(f,{},10);
  const p=f.player,m=f.actors.find(a=>a.kind==='mother');
  for(const a of f.actors){a.dead=a!==m;a.cd=90;}
  Object.assign(p,{x:2.5,y:11.5,a:0});
  Object.assign(m,{x:5.75,y:11.5,a:Math.PI,protectedUntil:0,flash:0});
  Sim.step(f,{},1/60);
  const count={};
  for(const [i,id] of ['guard','sprint'].entries()){
    m.mutation={id,until:0,readyAt:0};
    draw(f);
    const blank=draw(f);
    m.mutation.until=f.time+2;
    const up=draw(f,i,id==='guard'?'护盾 · 棱面护罩':'疾跑 · 金色尾迹');
    const third=count[id+'Third']=diff(blank,up);
    ok(third>320,id+' 对手技能反馈太弱 '+third);
    m.mutation.until=f.time;
    ok(!diff(blank,draw(f)),id+' 结束仍有残影');
    const old=f.map;
    f.map={...old,grid:old.grid.map(r=>r.slice())};
    f.map.grid[11][4]=2;
    const blocked=draw(f);
    m.mutation.until=f.time+1;
    ok(!diff(blocked,draw(f)),id+' 对手技能穿墙');
    f.map=old;
    const s=Sim.create('bio','dock',7,'attack',17,'normal');
    Sim.step(s,{},10);
    for(const a of s.actors)a.dead=true;
    s.player.protectedUntil=0;
    Object.assign(s.player,{x:2.5,y:11.5,a:0,flash:0});
    ok(Sim.chooseMutation(s,id),'母体选择技能');
    draw(s);
    const rest=draw(s);
    ok(Sim.activateMutation(s),'母体技能施放');
    const active=draw(s,i+2,id==='guard'?'母体视角 · 护盾':'母体视角 · 疾跑');
    const first=count[id+'First']=diff(rest,active);
    ok(first>3500,id+' 第一人称面积不足 '+first);
    ok(!diff(rest,active,(x,y)=>x>154&&x<326&&y>75&&y<199),id+' 挡住准星');
    s.player.mutation.until=s.time;
    ok(!diff(rest,draw(s)),id+' 技能结束后未还原');
  }
  ok(Sim.awaken(f,'blade'),'玩家觉醒失败');
  m.mutation=null;
  Object.assign(m,{x:10,y:11.5});
  Sim.step(f,{fire:true},.30);
  ok(!p.lastShot&&p.bladeCharge>0,'蓄力时误发轻击');
  draw(f,4,'星辉重剑 · 蓄力');
  Sim.step(f,{fire:true},.2);
  Sim.step(f,{},.17);
  ok(f.projectiles.some(q=>q.heavy)&&p.lastShot.heavy,'重击未产生剑气');
  const charged=draw(f,5,'重击 · 紫电交叉剑气');
  f.projectiles[0].heavy=false;
  count.wave=diff(charged,draw(f));
  ok(count.wave>300,'轻重剑气难以区分');
  const g=Sim.create('bio','tower',7,'attack',17,'normal');
  g.actors.length=0;
  Object.assign(g.player,{x:12.5,y:16.5,a:Math.PI*44/180,pitch:-.09});
  const rails=draw(g,6,'星环大楼 · 二层回廊');
  const saved=Sim.canStep;
  try{Sim.canStep=()=>true;g.map={...g.map};count.rails=diff(rails,draw(g));}
  finally{Sim.canStep=saved;}
  ok(count.rails===0,'二楼临空边缘仍有护栏');
  const r=Sim.create('bio','school',7,'attack',17,'normal');
  r.actors.length=0;
  Object.assign(r.player,{x:17.5,y:15,a:-Math.PI/2,pitch:.15});
  draw(r,7,'樱风学校 · 半格踏面与楼梯扶手');
  for(let k=0;k<8;k++){
    const a=Art.sprite('hero',0,0,k,'blade'),b=Art.sprite('hero',0,0,k,'launcher');
    const read=c=>new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer);
    ok(diff(read(a),read(b))>15,'英雄武器朝向辨识 '+k);
  }
  return {png:board.toDataURL(),count};
}
async function runArt(browser){
  const p=await start(browser);
  for(const reduce of [false,true]){
    await p.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'});
    const result=await p.evaluate(sheet);
    fs.writeFileSync(path.join(out,'effects21'+(reduce?'-still':'')+'.png'),Buffer.from(result.png.split(',')[1],'base64'));
    console.log('技能、剑气和楼梯像素验证',reduce,result.count);
  }
  await p.close();
}

function fixture(){
  const create=Sim.create;
  Sim.create=function(...args){
    if(args[0]!=='bio')return create(...args);
    const s=window.live21=create('bio','dock',12,'attack',17,'normal');
    Sim.step(s,{},10);
    const p=s.player;
    Object.assign(p,{x:2.5,y:11.5,a:0});
    const m=s.actors.find(a=>a.kind==='mother');
    for(const a of s.actors){a.dead=a!==m;a.cd=90;}
    Object.assign(m,{x:10,y:11.5,hp:1e6,maxHp:1e6});
    return s;
  };
}
async function exercise(browser,touch) {
  const p=await start(browser,touch);
  await p.evaluate(fixture);
  const action=touch?'tap':'click';
  for(const name of ['[data-mode=bio]','[data-cmd=start]','#special','[data-awaken=blade]'])
    await p.locator(name)[action]();
  await p.waitForFunction(()=>live21.player.weapon==='blade');
  const btn=p.locator('[data-act=fire]');
  let down,up,abort;
  if(touch){
    const center=await btn.boundingBox();
    assert(center);
    const client=await p.context().newCDPSession(p);
    const send=type=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?
      [{x:center.x+center.width/2,y:center.y+center.height/2,id:1}]:[]});
    down=()=>send('touchStart');up=()=>send('touchEnd');abort=()=>send('touchCancel');
    await btn.tap();
  }else{
    await p.mouse.move(640,360);
    down=()=>p.mouse.down();up=()=>p.mouse.up();
    await p.mouse.click(640,360);
  }
  await p.waitForFunction(()=>live21.player.lastShot&&!live21.player.lastShot.heavy);
  const ready=()=>p.waitForFunction(()=>!live21.player.cd&&!live21.projectiles.length);
  await ready();
  await down();
  await p.waitForFunction(()=>live21.player.bladeCharge>0);
  await p.waitForFunction(()=>live21.player.lastShot.heavy && live21.projectiles.some(q=>q.heavy));
  await up();
  await ready();
  const time=await p.evaluate(()=>live21.player.lastShot.time);
  await down();
  await p.waitForFunction(()=>live21.player.bladeCharge>.05);
  if(touch)await abort();
  else {
    await p.keyboard.press('Escape');await up();
    await p.waitForFunction(()=>JSON.parse(render_game_to_text()).screen==='pause');
    await p.keyboard.press('Escape');
  }
  await p.waitForFunction(()=>!live21.player.bladeCharge && JSON.parse(render_game_to_text()).screen==='battle');
  await p.waitForFunction(t=>live21.time>t+.2,await p.evaluate(()=>live21.time));
  assert.equal(await p.evaluate(()=>live21.player.lastShot.time),time,'暂停或中断后误触');
  await p.close();
  console.log(touch?'触屏点按、长按、系统中断通过':'鼠标点按、长按、暂停恢复通过');
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    await runArt(browser);
    await exercise(browser,false);
    await exercise(browser,true);
    assert.deepEqual(errors,[]);
  } finally{await browser.close();}
})().catch(e=>{console.error(e,errors);process.exitCode=1;});
