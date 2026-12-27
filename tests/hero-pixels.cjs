// 英雄武器的浏览器像素回归。固定敌人站位，实际觉醒、弹道、伤害、绘制均走游戏代码。
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');

async function check() {
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setContent('<canvas id="world"></canvas><canvas id="radar"></canvas>');
    for(const name of ['maps','art','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim','charms','render']) {
      await page.addScriptTag({path:path.join(root,'game',name+'.js')});
    }
    const font=fs.readFileSync(path.join(root,'game','fusion.woff2')).toString('base64');
    await page.evaluate(async data=>{
      const face=new FontFace('Fusion','url(data:font/woff2;base64,'+data+')');
      document.fonts.add(await face.load());
    },font);
    const result=await page.evaluate(inspect);
    if(errors.length) throw Error(errors.join('\n'));
    const dest=path.join(root,'artifacts');
    fs.mkdirSync(dest,{recursive:true});
    for(const name of ['hero-fps','hero-gear']) {
      fs.writeFileSync(path.join(dest,name+'.png'),Buffer.from(result[name].split(',')[1],'base64'));
    }
    console.log('英雄武器画布回归通过',result.report);
  } finally {await browser.close();}
}

function inspect() {
  function ok(value,label) { if(!value) throw Error(label); }
  function read(el) {
    return new Uint32Array(el.getContext('2d').getImageData(0,0,el.width,el.height).data.buffer);
  }
  function diff(a,b) {
    let n=0;
    for(let i=0;i<a.length;i++) if(a[i]!==b[i]) n++;
    return n;
  }
  const screen=document.getElementById('world'), ctx=screen.getContext('2d',{alpha:false});
  const messages=[], text=ctx.fillText;
  ctx.fillText=function(msg,...args){messages.push(msg);text.call(this,msg,...args);};
  let level=8;
  window.Achievements={equipped:()=>level};
  function sheet(w,h) {
    const el=document.createElement('canvas');
    el.width=w;el.height=h;
    const g=el.getContext('2d');
    g.imageSmoothingEnabled=false;
    g.fillStyle='#13203b';g.fillRect(0,0,w,h);
    return g;
  }
  const fps=sheet(1456,826), gear=sheet(960,324);
  function draw(s,index) {
    messages.length=0;
    View.draw(s,480,270,s.player.zoom,false);
    if(index!=null) fps.drawImage(screen,4+index%3*484,4+Math.floor(index/3)*274);
    return read(screen);
  }
  function battle(id,aligned=false) {
    const s=Sim.create('bio','dock',5,'attack',321);
    Sim.step(s,{},10);
    const p=s.player;
    ok(!p.team && s.phase==='fight','生化测试需要人类玩家');
    s.map={...s.map,grid:s.map.grid.map(row=>row.slice())};
    s.actors=s.actors.slice(0,3);
    // 剑气穿透需要同线来敌，保留正常走位。散开的感染者有机会从弧线两侧躲开。
    s.actors.forEach((a,i)=>Object.assign(a,{x:p.x+6+i*(aligned?1.1:.38),y:p.y+(aligned?0:[0,-.58,.56][i]),
      kind:i?'zombie':'mother',team:2,cd:20,a:Math.PI,hp:i?1000:2000,maxHp:i?1000:2000,armor:0,protectedUntil:0}));
    s.units=[p,...s.actors];
    Sim.step(s,{},1/60);
    ok(Sim.awaken(s,id),'未完成觉醒 '+id);
    return s;
  }
  const icons=[];
  for(const [i,id] of ['launcher','blade'].entries()) {
    const icon=Art.icon(id), pixels=read(icon);
    ok(icon===Art.icon(id) && icon.width===32 && icon.height===32,id+' 图标规格');
    ok(pixels.filter(n=>n).length>230 && pixels.every(n=>n===0 || n>>>24===255),id+' 图标边缘');
    icons.push(pixels);
    gear.fillStyle='#bceaff';gear.fillRect(2,2+i*162,156,156);
    gear.drawImage(icon,4,4+i*162,152,152);
  }
  ok(diff(...icons)>200,'英雄武器图标相同');
  const chambers=new Set(), poses=new Set();
  for(let n=0;n<=4;n++) chambers.add(read(Art.weapon('launcher',0,0,0,n)).join(','));
  for(let n=0;n<=22;n++) poses.add(read(Art.weapon('blade',0,n/22,0)).join(','));
  ok(chambers.size===5 && poses.size>=20,'弹仓或斩击姿态缺失');
  for(const [i,recoil] of [0,.85,.72].entries()) {
    const x=162+i*266;
    gear.fillStyle='#bceaff';gear.fillRect(x,2,262,156);gear.fillRect(x,164,262,156);
    gear.drawImage(Art.weapon('launcher',i===1 ? .5 : 0,0,i===2?1:0,4),x-15,10,260,146);
    gear.drawImage(Art.weapon('blade',0,recoil,0),x-15,172,260,146);
  }
  const gun=battle('launcher'), p=gun.player;
  const idle=draw(gun,0);
  level=0;ok(diff(idle,draw(gun))>65,'榴弹枪缺少挂饰');level=8;
  Sim.step(gun,{aim:true},1/60);
  ok(p.zoom && diff(idle,draw(gun,1))>10000,'开镜没有改变视野');
  Sim.step(gun,{fire:true},.16);
  ok(gun.projectiles[0].kind==='grenade' && p.ammo===3,'未出现榴弹');
  const flight=draw(gun,2), pending=p.lastShot;
  p.lastShot=null;
  ok(!diff(flight,draw(gun)),'飞行弹被误判为未命中');
  p.lastShot=pending;
  Sim.step(gun,{},.2);
  ok(gun.effects.some(q=>q.kind==='detonation') && pending.hits>=2,'未出现范围爆炸');
  draw(gun,3);
  ok(messages.includes('爆炸 ×'+pending.hits+' '+pending.damage),'爆炸总伤害错误 '+messages);
  Sim.step(gun,{reload:true},.92);
  ok(p.reload>.4 && diff(idle,draw(gun,4))>2000,'未绘制装填');

  const sword=battle('blade',true), base=draw(sword,5);
  level=0;ok(!diff(base,draw(sword)),'重剑误挂饰');level=8;
  Sim.step(sword,{fire:true,aim:true},1/60);
  Sim.step(sword,{},.1);
  ok(!sword.player.zoom && sword.projectiles[0].kind==='wave','重剑误开镜或未发剑气');
  draw(sword,6);
  Sim.step(sword,{},.15);
  draw(sword,7);
  Sim.step(sword,{},.21);
  draw(sword,8);
  const wave=sword.player.lastShot;
  ok(wave.hits>=2 && messages.includes('剑气 ×'+wave.hits+' '+wave.damage),'剑气累计反馈错误 '+messages);
  const close=battle('blade');
  close.actors[0].x=close.player.x+1.3;
  Sim.step(close,{fire:true},1/60);Sim.step(close,{},1/60);draw(close);
  ok(messages.includes('近斩 '+close.player.lastShot.damage),'未显示近战反馈');

  const fx=battle('blade');
  const wall=()=>fx.map.grid.forEach(row=>{row[5]=2;});
  const changes={};
  for(const hidden of [false,true]) {
    if(hidden) wall();
    const empty=draw(fx);
    for(const kind of ['wave','grenade','slash','detonation']) {
      const list=kind==='wave'||kind==='grenade'?fx.projectiles:fx.effects;
      list.push({kind,x:7.5,y:10.5,z:.55,a:.08,age:.11,life:.2,duration:.35,radius:kind==='detonation'?3.3:1.95});
      const n=diff(empty,draw(fx));
      ok(hidden?n===0:n>20,kind+(hidden?' 穿墙':' 不可见')+n);
      if(!hidden) changes[kind]=n;
      list.length=0;
    }
    const enemy=fx.actors[0];
    enemy.suppression=.31;enemy.stacks=3;
    const pressure=diff(empty,draw(fx));
    ok(hidden?pressure===0:pressure>8,'压制标识可见性错误');
    enemy.suppression=enemy.stacks=0;
  }
  // 摄像机恰好沿墙边看向前方，右半屏射线被拦截，左半屏仍能看见弧线。
  const corner=battle('blade');
  corner.player.y=11;
  corner.map.grid.forEach((row,y)=>{if(y>=11) row[5]=2;});
  const unlit=draw(corner);
  corner.projectiles.push({kind:'wave',x:7.5,y:11,z:.48,a:0,life:.2,age:.25});
  const lit=draw(corner);
  let left=0,right=0;
  for(let i=0;i<lit.length;i++) {
    if(lit[i]===unlit[i]) continue;
    if(i%480<240) left++;else right++;
  }
  ok(left>50 && !right,'剑气墙边裁剪错误 '+left+' / '+right);
  const ai=Sim.create('survival','dock',5,'attack',123);
  for(let i=0;i<300&&!ai.actors.length;i++)Sim.step(ai,{},1/60);
  const bot=ai.actors[0];
  ok(bot,'首批目标未入场');
  ai.actors=[bot];
  Object.assign(bot,{shot:.057,target:null});
  const spark=draw(ai);
  bot.target=0;
  const trace=diff(spark,draw(ai));
  ok(trace>0 && trace<=48,'远射弹迹像素异常 '+trace);
  ai.map={...ai.map,grid:ai.map.grid.map(row=>{row=row.slice();row[5]=2;return row;})};
  const hidden=draw(ai);
  bot.target=null;
  ok(diff(hidden,draw(ai))===0,'弹迹穿墙');
  return {'hero-fps':fps.canvas.toDataURL(),'hero-gear':gear.canvas.toDataURL(),
    report:{chambers:chambers.size,poses:poses.size,changes,trace,left,right,blastHits:pending.hits,waveHits:wave.hits}};
}
check().catch(e=>{console.error(e);process.exitCode=1;});
