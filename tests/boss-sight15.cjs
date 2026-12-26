// 从独立文件读取关卡，在每张地图的真实长通道里检查最小画质下的两阶段首领。
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
function sight(){
  const cv=document.getElementById('world');
  const ids=['dock','town','pine','market','reef','park'];
  const rows=[],errors=[];
  function draw(s){
    View.draw(s,844,390,false,false,180);
    return new Uint32Array(cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.buffer);
  }
  function changed(a,b){
    let n=0;
    for(let i=0;i<a.length;i++)if(a[i]!==b[i])n++;
    return n;
  }
  for(const map of ids){
    const s=Sim.create('survival',map,5,'attack',21,'normal');
    s.wave=4;
    for(const enemy of s.actors){enemy.hp=0;enemy.dead=true;}
    Sim.step(s,{},1/60);Sim.closeShop(s);Sim.step(s,{},3);
    const a=s.actors.find(b=>b.bossId);
    const p=s.player,m=s.map;
    const lane=m.grid.map((r,y)=>({x:Array.from(r,c=>c?'#':'.').join('').indexOf('.'.repeat(13)),y}))
      .filter(l=>l.x>=0).sort((a,b)=>Math.abs(a.y+.5-p.y)-Math.abs(b.y+.5-p.y))[0];
    Object.assign(p,{x:lane.x+1.5,y:lane.y+.5,a:0,pitch:0});
    Object.assign(a,{x:p.x+10,y:p.y,charge:0,shot:0});
    for(const enemy of s.actors)enemy.dead=true;
    const base=draw(s);
    a.dead=false;
    const row={map,appearances:0,minVisible:Infinity,minPhaseDiff:Infinity,throughWall:0};
    for(const id of Bosses.ids){
      a.bossId=id;
      for(let dir=0;dir<8;dir++){
        a.a=Math.PI+dir*Math.PI/4;
        a.stage=1;
        const first=draw(s);
        a.stage=2;
        const second=draw(s);
        const visible=Math.min(changed(base,first),changed(base,second));
        const phases=changed(first,second);
        if(visible<70||phases<12)errors.push({map,id,dir,visible,phases});
        row.minVisible=Math.min(row.minVisible,visible);
        row.minPhaseDiff=Math.min(row.minPhaseDiff,phases);
        row.appearances+=2;
      }
    }
    // 加入一面不透明墙，校验角色、技能轨迹与光点是否受到深度裁剪。
    s.map={...m,grid:m.grid.map(r=>Array.from(r))};
    for(const r of s.map.grid)r[lane.x+5]=1;
    a.dead=true;
    const covered=draw(s);
    a.dead=false;
    for(const id of Bosses.ids){
      a.bossId=id;a.charge=.4;
      s.bosses.marks=['line','ring','orb','disc'].map(shape=>({id,shape,state:'live',x:a.x,y:a.y,
        tx:a.x-3,ty:a.y,radius:1.2,width:.3,left:.3,duration:.6}));
      row.throughWall+=changed(covered,draw(s));
    }
    rows.push(row);
  }
  return {width:cv.width,height:cv.height,rows,errors};
}
(async()=>{
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    const p=await b.newPage({viewport:{width:844,height:390},offline:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(String(e)));
    await p.goto(pathToFileURL(path.resolve(__dirname,'../dist/cat-strike.html')).href);
    await p.waitForFunction(()=>typeof render_game_to_text==='function'&&Achievements.ready());
    const report=await p.evaluate(sight);
    console.log(report.width,report.height);console.table(report.rows);
    assert.deepEqual(errors,[]);assert.deepEqual(report.errors,[]);
    assert.equal(report.rows.length,6);
    for(const r of report.rows){assert.equal(r.throughWall,0,r.map);assert.equal(r.appearances,96);}
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
