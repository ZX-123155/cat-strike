// 离线单文件的实时主循环。使用 Chrome 自带的 CPU 降速，包含输入、音效、HUD、绘制与浏览器调度。
// 此处统计的是主循环两次画面更新的间隔，不等同于真机呈现帧率。
'use strict';
const {chromium}=require('playwright-core'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),entry=process.argv[2]||'dist/cat-strike.html';
const name=process.argv[3]||'frame',rate=Number(process.argv[4]||3);
const pathIn=pathToFileURL(path.resolve(root,entry)).href;
function observe(){
  const {s,read}=window.loadCase,draw=View.draw;
  const stats=window.testFrames={phase:'load',load:[],rest:[],blasts:0,links:0,steps:0,procs:0};
  const step=Sim.step;
  Sim.create=()=>s;
  Controls.read=()=>stats.phase==='rest'?{}:read(stats.steps++);
  Sim.step=(state,...args)=>{
    const last=s.player.lastShot;
    step(state,...args);
    const shot=s.player.lastShot;
    if(last!==shot&&shot&&shot.applied)stats.procs+=shot.applied.length;
  };
  View.draw=(state,...args)=>{
    const t=performance.now(),cv=document.getElementById('world');
    draw(state,...args);
    if(state!==s||s.phase!=='fight')return;
    stats[stats.phase].push([t,cv.height,performance.now()-t]);
    if(s.effects.some(f=>f.kind==='blast'))stats.blasts++;
    if(s.effects.some(f=>f.kind==='chain'))stats.links++;
  };
}
function summarize(rows){
  const times=rows.slice(1).map((v,i)=>v[0]-rows[i][0]).sort((a,b)=>a-b);
  const percentile=q=>+times[Math.floor(q*(times.length-1))].toFixed(2);
  const height={};
  for(const r of rows)height[r[1]]=(height[r[1]]||0)+1;
  return {frames:rows.length,ms:+(rows.at(-1)[0]-rows[0][0]).toFixed(1),height,
    median:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:percentile(1),
    long:times.filter(ms=>ms>50).length,final:rows.at(-1)[1]};
}
(async()=>{
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    const p=await b.newPage({offline:true,viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    const errors=[];p.on('pageerror',e=>{console.error(e.stack?.slice(0,470));errors.push(e.message);});
    await p.goto(pathIn);await p.waitForFunction(()=>window.Achievements&&Achievements.ready());
    await p.locator('[data-mode=survival]').tap();
    await p.evaluate(require('./load20-setup.cjs'),'swarm');await p.evaluate(observe);
    const cdp=await p.context().newCDPSession(p);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate});
    await p.locator('[data-cmd=start]').tap();
    await p.waitForFunction(()=>testFrames.load.length>=4,null,{timeout:5500}).catch(async e=>{
      console.error(await p.evaluate(()=>[testFrames.steps,testFrames.load.length,JSON.parse(render_game_to_text()).screen,loadCase.s.phase]));
      throw e;
    });
    await p.waitForTimeout(7500);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    const world=await p.evaluate(()=>{
      const {s,p}=loadCase;
      const info=[s.phase,s.wave,s.actors.length,s.effects.length];
      testFrames.phase='rest';
      s.actors=s.actors.slice(0,1);s.units=[p,...s.actors];s.effects.length=0;s.freeze=100;
      s.actors[0].cd=20;
      return info;
    });
    assert.deepEqual(world.slice(0,3),['fight',40,104]);
    await p.waitForTimeout(11500);
    const data=await p.evaluate(()=>testFrames);
    assert.deepEqual(errors,[]);
    assert(data.procs>40&&data.blasts>20&&data.links>20);
    const summary={rate,load:summarize(data.load),rest:summarize(data.rest),steps:data.steps,
      procs:data.procs,blasts:data.blasts,links:data.links};
    fs.mkdirSync(path.resolve(root,'artifacts'),{recursive:true});
    fs.writeFileSync(path.resolve(root,'artifacts','frame20-'+name+'.json'),JSON.stringify({summary,data}));
    console.log(JSON.stringify(summary));
    if(process.argv.includes('--check')){
      const response=Object.keys(summary.load.height).map(Number);
      if(summary.load.p95>40)assert(Math.min(...response)<270,'持续高负载时应主动降低画布分辨率');
      if(summary.rest.p95<25)assert.equal(summary.rest.final,270,'负载恢复后应逐步提高清晰度');
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
