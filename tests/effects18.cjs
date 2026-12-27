// 用真实游戏脚本和浏览器渲染。只调整站位、进度与视角，攻击的时序和投影不走测试分支。
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..');
const artifact=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(root,'game','index.html'))).href;

function inspect(reduced) {
  const world=document.getElementById('world'),radar=document.getElementById('radar');
  const ok=(pass,why)=>{if(!pass)throw Error(why);};
  const read=cv=>new Uint32Array(cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.buffer);
  const diff=(a,b)=>{let total=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])total++;return total;};
  const draw=s=>{View.draw(s,480,270,false,false,270);return read(world);};
  function sheet(cols,rows) {
    const c=document.createElement('canvas');
    c.width=cols*484;c.height=rows*274;
    const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#092647';ctx.fillRect(0,0,c.width,c.height);
    return {add(i){ctx.drawImage(world,(i%cols)*484+2,Math.floor(i/cols)*274+2);},url:()=>c.toDataURL()};
  }
  function frame(s,pred,label){
    let i=0;
    while(!pred()&&++i<300)Sim.step(s,{},1/60);
    ok(pred(),'首领攻击未出现 '+label);
  }
  // 靶位固定在码头出生区同一条平地射线上，避免依赖首批敌人的刷新位置。
  function state(){
    const s=Sim.create('survival','dock',5,'attack',43,'normal');
    Object.assign(s.player,{x:3.5,y:10.5,a:0,pitch:0});
    Object.assign(s.actors[0],{x:7.5,y:10.5,a:Math.PI,hp:400,maxHp:400,cd:99});
    return s;
  }
  const hud=sheet(3,2), report=[];
  const s=state(),p=s.player;
  p.maxHp=200;s.time=1;
  // 慢速读取会使 Chromium 把画布迁至 CPU。先完成切换，避免两种透明度取整跨帧比较。
  for(let i=0;i<5;i++)draw(s);
  p.hp=61;
  const normal=draw(s);hud.add(0);
  p.hp=60;const warning=draw(s);hud.add(1);
  p.hp=30;const critical=draw(s);hud.add(2);
  ok(diff(normal,warning)>12000,'生命 30% 时缺少红光');
  ok(diff(warning,critical)>12000,'生命 15% 时红光没有加强');
  for(let y=65;y<206;y++)for(let x=94;x<385;x++){
    const n=x+y*480;
    ok(critical[n]===normal[n],'红光进入瞄准区域 '+x+' '+y+' '+critical[n].toString(16)+' '+normal[n].toString(16));
  }
  for(const i of [0,240,479,480*130,480*130+479,480*269,480*269+240,480*270-1]){
    ok((critical[i]&255)>(normal[i]&255),'边缘没有变红');
  }
  s.time=1.27;
  ok((draw(s)[0]===critical[0])===reduced,'呼吸动画未遵循动态效果设置');
  s.time=1;
  p.hp=200;
  ok(!diff(normal,draw(s)),'回血后仍有红光');
  View.map(s);const radarBase=read(radar);
  s.xpOrbs=[10,19,120].map((amount,i)=>({x:p.x+3.15,y:p.y-.85+i*.78,age:.73,amount}));
  const orbs=draw(s);hud.add(3);View.map(s);
  ok(diff(normal,orbs)>250&&diff(radarBase,read(radar))>14,'经验球或雷达标记缺失');
  const old=s.map;
  s.map={...old,grid:old.grid.map(row=>{const copy=row.slice();copy[5]=2;return copy;})};
  const closed=draw(s);s.xpOrbs=[];
  ok(!diff(closed,draw(s)),'经验球穿墙');
  s.map=old;
  Sim.step(s,{fire:true},1/60);
  const snap=p.lastShot;
  ok(snap.distance>0,'枪线测试未命中');
  const lit=draw(s);hud.add(4);
  p.lastShot={...snap,shotX:undefined};
  ok(diff(lit,draw(s))>20,'玩家枪线缺失');
  p.lastShot=snap;
  const bot=s.actors[0];
  bot.target=0;bot.shot=.035;bot.a=Math.PI;
  bot.tracer={id:p.id,x:p.x,y:p.y+.8,time:s.aiTime-.055,hit:false};
  const missed=draw(s);hud.add(5);
  bot.tracer={...bot.tracer,y:p.y,hit:true};
  ok(diff(missed,draw(s))>15,'人机射失画成了命中');
  // 真实扳机触发 100 弹头压力场景，检查可视特效预算不会修改模拟状态。
  const loaded=Sim.create('survival','dock',5,'attack',43,'impossible');
  const q=loaded.rogue,player=loaded.player;
  q.slots.skill=['ambush','pinpoint','rescue'];
  q.slots.round=Object.keys(Rogue.round);
  for(const id of q.slots.skill.concat(q.slots.round))q.levels[id]=3;
  for(const [i,a] of loaded.actors.entries())Object.assign(a,{hp:1e6,maxHp:1e6,
    x:player.x+3+(i%3)*.8,y:player.y+(i>=5?1:-1)*.4*Math.floor(i/3),cd:99});
  Sim.step(loaded,{fire:true},1/60);
  const applied=player.lastShot.applied;
  ok(q.slots.round.length>=100&&applied.length>16&&loaded.effects.length>16,'未覆盖高负载弹头组合');
  const snapshot=()=>JSON.stringify([player.lastShot,loaded.effects,loaded.seed,loaded.shotSeed,
    loaded.actors.map(a=>a.hp)]);
  const before=snapshot(),g=world.getContext('2d'),fill=g.fillRect;
  const budget=[];
  for(const quality of [270,180]) {
    let fills=0;
    g.fillRect=function(...args){fills++;fill.apply(this,args);};
    try{View.draw(loaded,844,390,false,false,quality);}finally{g.fillRect=fill;}
    ok(fills<12000,'弹头特效绘制过多 '+fills);
    budget.push({quality,applied:applied.length,effects:loaded.effects.length,fills});
  }
  ok(before===snapshot(),'只读渲染修改了状态');
  const shorty=state();
  shorty.phase='buy';shorty.player.money=2000;
  Sim.buy(shorty,'shorty');shorty.phase='fight';
  Sim.step(shorty,{fire:true},1/60);
  const blast=shorty.player.lastShot;
  ok(blast.weapon==='shorty'&&blast.pellets.length===15,'缺少短炮真实的十五条弹道记录');
  Sim.step(shorty,{},2/60);
  const scattered=draw(shorty);
  blast.pellets=blast.pellets.slice(0,1);
  ok(diff(scattered,draw(shorty))>24,'散弹被绘成一条线');
  for(const id of ['blade','launcher']) {
    const c=Art.icon('hero-'+id);
    ok(c.width===144&&c.height===56&&read(c).filter(x=>x).length>2800,'英雄立绘 '+id);
    ok(Art.icon(id).width===32,'普通武器图标尺寸改变');
  }
  const proof=sheet(3,4);
  let cell=0;
  for(const alt of [false,true])for(const id of Bosses.ids) {
    const s=state();
    s.wave=4;s.bosses.next=id;
    for(const a of s.actors){a.hp=0;a.dead=true;}
    Sim.step(s,{},1/60);Sim.closeShop(s);Sim.step(s,{},3);
    const a=s.actors.find(b=>b.bossId===id);
    ok(a,'未生成 '+id);
    for(const other of s.actors)if(other!==a)other.dead=true;
    Object.assign(a,{x:9.5,y:10.5,cd:0,a:Math.PI});
    Object.assign(s.player,{x:3.5,y:10.5,a:0,pitch:0,hp:500,maxHp:500});
    s.bosses.cycle=Number(alt);
    frame(s,()=>s.bosses.marks.length>0,id);
    const marks=()=>s.bosses.marks;
    ok(!!marks()[0].alt===alt,'攻击序列不符合预期 '+id);
    function change(){
      const full=draw(s), saved=marks();
      s.bosses.marks=[];const base=draw(s);s.bosses.marks=saved;
      return diff(full,base);
    }
    const warn=change();ok(warn>40,'预警不可见 '+id+' '+alt+' '+warn);
    frame(s,()=>marks().some(m=>m.state==='live'),id);
    const shape=marks()[0].shape;
    const frames={ring:33,line:10,orb:24,disc:5}[shape];
    for(let i=0;i<frames;i++)Sim.step(s,{},1/60);
    ok(marks().some(m=>m.state==='live'),'技能过早结束 '+id);
    if(shape==='disc')s.player.x=1.25;
    const live=change();ok(live>40,'技能不可见 '+id+' '+alt+' '+live);
    const first=draw(s);proof.add(cell++);
    ok(!diff(first,draw(s)),'冻结画面特效仍在变化 '+id);
    // 把整段技能、发射点和施法者一并移到遮挡墙之后，不能让测试把玩家脚下的圈也算作穿墙。
    s.player.x=2.5;
    a.x+=7;s.bosses.attack.origin.x+=7;
    for(const m of marks()){m.x+=7;m.tx+=7;}
    s.map={...s.map,grid:s.map.grid.map(row=>{const tile=row.slice();tile[5]=2;return tile;})};
    ok(change()===0,'墙面无法遮挡技能 '+id);
    report.push({id,alt,shape,warn,live});
  }
  return {report,budget,hud:hud.url(),proof:proof.url()};
}
(async()=>{
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    const errors=[];
    fs.mkdirSync(artifact,{recursive:true});
    for(const reduced of [false,true]) {
      const p=await b.newPage({offline:true,reducedMotion:reduced?'reduce':'no-preference'});
      p.on('pageerror',e=>errors.push(String(e)));
      await p.goto(entry);
      await p.waitForFunction(()=>window.Sim&&window.View&&window.Art&&Achievements.ready());
      await require('./fixture20.cjs').mount(p);
      const data=await p.evaluate(inspect,reduced);
      assert.deepEqual(errors,[]);
      if(!reduced) {
        console.table(data.report);console.table(data.budget);
        for(const name of ['hud','proof'])fs.writeFileSync(path.join(artifact,'effects18-'+name+'.png'),Buffer.from(data[name].split(',')[1],'base64'));
      }
      await p.close();
    }
    console.log('低血、减少动态效果、经验球、曳光、觉醒立绘、六首领十二种攻击、遮挡回归通过');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
