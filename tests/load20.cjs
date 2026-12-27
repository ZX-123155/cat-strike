// 离线固定输入压力测试。记录逐帧模拟和绘制时间，比较不同实现的每次命中与全员血量。
'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),files=path.join(root,'artifacts');
const arg=process.argv.slice(2),entry=pathToFileURL(path.resolve(root,arg[0]||'game/index.html')).href;
const frames=+(arg[2]||270),quality=+(arg[3]||270);
async function sample({mode,frames,quality}) {
  const S=Sim,{s,p,read}=window.loadCase;
  let maxFX=0,links=0,blasts=0,hits=0,shots=0,last=null,procs=0;
  const sim=[],paint=[],total=[],shotMs=[],record=[],world=document.getElementById('world');
  const ctx=world.getContext('2d');
  // 用整段真实扳机输入。移动组还包含寻路、碰撞、首领及小兵 AI。
  for(let i=0;i<frames+48;i++){
    const start=performance.now();
    const control=read(i);
    S.step(s,control,1/60);
    const split=performance.now();
    View.draw(s,844,390,false,false,quality);
    if(i%4===0)View.map(s);
    const end=performance.now(),shot=p.lastShot;
    if(i>=48){
      sim.push(split-start);paint.push(end-split);total.push(end-start);
      if(shot&&last!==shot)shotMs.push(split-start);
    }
    if(shot&&last!==shot){
      last=shot;shots++;if(shot.id)hits++;
      procs+=(shot.applied||[]).length;
      record.push([i,shot.id,shot.damage,shot.zone,shot.applied,shot.killed,p.hp,p.money]);
    }
    if(s.effects.length>maxFX)maxFX=s.effects.length;
    if(s.effects.some(f=>f.kind==='chain'))links++;
    if(s.effects.some(f=>f.kind==='blast'))blasts++;
  }
  ctx.getImageData(0,0,1,1);
  const summarize=arr=>{
    const asc=arr.slice().sort((a,b)=>a-b),pct=q=>+(asc[Math.floor(q*(asc.length-1))]||0).toFixed(2);
    return {mean:+(arr.reduce((a,b)=>a+b,0)/Math.max(1,arr.length)).toFixed(2),med:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1)};
  };
  return {mode,quality,frames,actors:s.actors.length,hits,shots,links,blasts,procs,maxFX,
    sim:summarize(sim),shotMs:summarize(shotMs),paint:summarize(paint),total:summarize(total),
    over16:total.filter(x=>x>1000/60).length,over33:total.filter(x=>x>1000/30).length,
    state:[record,s.actors.map(a=>[a.id,a.hp,a.burn,a.poison,a.dead,a.x,a.y,a.a]),s.critSeed,s.shotSeed,s.dropSeed,s.drops]};
}
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await b.newPage({offline:true,viewport:{width:844,height:390}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(entry);await p.waitForFunction(()=>window.Sim&&window.View&&window.Achievements&&Achievements.ready());
 const report=[];
 for(const mode of arg.slice(4).length?arg.slice(4):['chain','combo','moving','pan','walk','swarm','full']){
   await p.evaluate(require('./load20-setup.cjs'),mode);
   const result=await p.evaluate(sample,{mode,frames,quality});
   const {state,...row}=result;
   console.log(JSON.stringify(row));
   assert(result.shots>4);
   if(mode==='swarm'||mode==='full')assert(result.links>10&&result.blasts>10&&result.procs>20);
   else if(mode!=='moving'&&mode!=='walk'){
     assert(result.links>frames*.8 && result.blasts>frames*.8 && result.hits>4);
     if(mode==='combo'||mode==='pan')assert(result.procs>20);
   }
   report.push(result);
 }
 assert.deepEqual(errors,[]);fs.mkdirSync(files,{recursive:true});
 fs.writeFileSync(path.join(files,'perf20-'+(arg[1]||'current')+'.json'),JSON.stringify(report));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
