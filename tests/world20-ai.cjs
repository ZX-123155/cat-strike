'use strict';
// 直接运行正式 Sim.step。先隔离人机爬梯、悬崖边追击，最后保留原生模式全队 AI。
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {compileFunction} = require('node:vm');
const game={};
for(const id of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  const filename=resolve(__dirname,'../game',id+'.js');
  compileFunction(readFileSync(filename,'utf8'),['window'],{filename})(game);
}
const {Maps,Sim}=game;
const dirs=[[1,0],[0,1],[-1,0],[0,-1]],dt=1/60;
const key=(m,a)=>Math.floor(a.y)*m.w+Math.floor(a.x);
function paths(m) {
  const out=[];
  for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w-1;x++) {
    if(m.grid[y][x]||m.elev[y][x]%1.5!==0)continue;
    for(const [dx,dy] of dirs){
      const u=x+dx,v=y+dy,z=m.elev[y][x],delta=m.elev[v][u]-z;
      if(m.grid[v][u])continue;
      if(delta===1.5&&m.terrain[y][x]===2)out.push({x,y,dx,dy,n:1});
      if(delta===.25&&m.terrain[v][u]===1&&m.steps[v][u]===dx+2*dy&&m.elev[v+dy][u+dx]===z+.75)out.push({x,y,dx,dy,n:4});
    }
  }
  return out;
}
function mother(m,size=7) {
  // 统一用生化母体作为近战探针。爆破图只在这个隔离夹具中套用生化模式。
  for(let seed=20;seed<40;seed++) {
    const s=Sim.create('bio',m.id,size,'attack',seed,'normal');
    s.timer=dt;
    Sim.step(s,{},dt);
    if(s.player.team)continue;
    s.actors=s.actors.filter(b=>b.kind==='mother');
    s.units=[s.player,...s.actors];
    s.alive=[1,s.actors.length];
    return {s,p:s.player,a:s.actors[0]};
  }
  throw Error(m.id+' 无人机母体');
}
function chase(m,{x,y,dx,dy,n},reverse) {
  if(reverse){x+=n*dx;y+=n*dy;dx=-dx;dy=-dy;}
  const {s,p,a}=mother(m);
  Object.assign(a,{x:x+.5,y:y+.5});
  // 末格中心向里再移 0.315。攻击距离只有 0.81，母体必须进入末格才够得到。
  // 保留近处的枪声信号，隔离墙后搜敌耗时，不改变视线、目标、寻路、攻速或伤害。
  Object.assign(p,{x:a.x+(n+.315)*dx,y:a.y+(n+.315)*dy,shot:8,loud:0});
  const start=key(m,a),end=key(m,p),inc=dx+m.w*dy;
  let step=0,frames=0;
  for(;frames<480&&p.hp===100&&!p.team;frames++) {
    Sim.step(s,{},dt);
    if(key(m,a)===start+(step+1)*inc)step++;
  }
  const description=[m.id,x,y,dx,dy,n,'实际',a.x,a.y,'高度',Sim.foot(m,a),'目标',p.x,p.y,p.hp].join(' ');
  assert.equal(step,n,description);
  assert.equal(key(m,a),end,description);
  assert.equal(p.team,2,description);
  assert.ok(Math.abs(Sim.foot(m,a)-Sim.foot(m,p))<.54,description);
  return frames/60;
}
function isolated(m){
  const list=paths(m);
  let stairs=0,ladders=0,max=0;
  for(const path of list) {
    max=Math.max(max,chase(m,path,false),chase(m,path,true));
    if(path.n===1)ladders+=2;
    else stairs+=2;
  }
  assert.ok(ladders&&stairs&&stairs===m.terrain.flat().filter(t=>t===1).length*2/3,m.id);
  return {id:m.id,stairs,ladders,maxSeconds:+max.toFixed(3)};
}
const rows=Object.values(Maps).map(isolated);
console.table(rows);

// 楼层间绕行。学校的南北教室各往返一次，大楼的西北侧和东南侧实走楼梯间。
function crossFloors(m,x,y,u,v,stairsOnly) {
  const {s,p,a}=mother(m);
  Object.assign(a,{x,y});
  Object.assign(p,{x:u,y:v,shot:20,loud:0});
  const stages=new Set();
  for(let t=0;t<1200&&!p.team;t++) {
    stages.add(Sim.groundAt(m,a.x,a.y));
    Sim.step(s,{},dt);
  }
  const location=m.id+' '+x+','+y+' → '+u+','+v;
  assert.equal(p.team,2,location);
  const roof=m.id==='tower'?3:1.5;
  if(Sim.groundAt(m,x,y)>Sim.groundAt(m,u,v)){
    assert.ok(stages.has(Sim.groundAt(m,x,y)) && Sim.foot(m,a)<Sim.foot(m,p)+.54,location+' 应能下行追击');
    return;
  }
  for(let h=0;h<=roof;h+=stairsOnly ? .25 : 1.5)assert.ok(stages.has(h),location+' 未踏到高度 '+h);
}
for(const [m,x,y,u,v,stairs] of [
  [Maps.school,15.5,12.5,15.5,6.5,true],[Maps.school,15.5,20.5,15.5,26.5,true],
  [Maps.tower,27.5,24.5,35.5,24.5,true],[Maps.tower,11.5,12.5,11.5,5.5,false]
]) {
  crossFloors(m,x,y,u,v,stairs);
  crossFloors(m,u,v,x,y,stairs);
}

// 站在高台上沿 0.05 格处时，下方近战人机能看见玩家，但必须寻找楼梯。
function* cliffs(m) {
  for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w-1;x++)for(const [dx,dy] of dirs) {
    const u=x+dx,v=y+dy;
    if(m.grid[y][x]||m.grid[v][u]||m.terrain[y][x]===2||m.elev[v][u]-m.elev[y][x]!==1.5)continue;
    yield {x:x+.5,y:y+.5,dx,dy,target:{x:x+.5+dx*.55,y:y+.5+dy*.55}};
  }
}
// 三名母体会开启近身扑击，余下两名放远，检查领头母体能否主动离开崖脚。
function pursuit(m,{x,y,target}) {
  const {s,p,a}=mother(m,18);
  assert.equal(s.actors.length,3);
  Object.assign(a,{x,y});
  Object.assign(p,target);
  const far=s.cells.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)>18);
  s.actors.slice(1).forEach((b,i)=>Object.assign(b,far[i]));
  for(let t=0;t<180;t++) {
    Sim.step(s,{},dt);
    if(p.team||Math.hypot(a.x-x,a.y-y)>1)return true;
  }
  return false;
}
// 既覆盖高差，也覆盖学校两个同高平台中间隔着一楼的情形。
const runners={
  school:[29.5,1.5,21.95,1.5],tower:[1.5,10.5,1.5,5.95],
  reef:[24.5,3.5,29.05,3.5],park:[4.5,10.5,4.5,5.95],
  dock:[14.5,2.5,14.5,7.05],town:[22.5,3.5,27.05,3.5],
  pine:[15.5,6.5,20.05,6.5],market:[22.5,2.5,27.05,2.5]
};
function sprint(m,[x,y,u,v]) {
  const s=Sim.create('survival',m.id,5,'attack',20,'normal');
  s.phase='countdown';s.timer=dt;
  Sim.step(s,{},dt);
  const a=s.arrivals.find(b=>b.kind==='runner'),p=s.player;
  s.arrivals=[];s.actors=[a];s.units=[p,a];s.alive=[1,1];
  Object.assign(a,{x,y,warning:false});
  Object.assign(p,{x:u,y:v,shot:20});
  assert.ok(Sim.visible(m,a,p),m.id+' 疾行兵初始视线');
  let idle=0;
  for(let frame=0;frame<1200;frame++) {
    Sim.step(s,{},dt);
    if(p.hp<100)return true;
    // 只看 moving 会把逐帧前后抖动当成正常移动，要求持续接近或绕路。
    if(Math.hypot(a.x-x,a.y-y)>.30){x=a.x;y=a.y;idle=0;}
    else if(++idle>=100)return false;
  }
  return false;
}
// 可选扩展组。遍历可从下方看见的高台边缘，补测距离 4～7 格、左右各偏 2 格的追击。
const sweep=process.argv.includes('--sweep'),blocked=[];
let mothers=0,charges=0;
for(const m of Object.values(Maps)) {
  const mark=mothers;
  if(runners[m.id]&&!sweep) {
    charges++;
    if(!sprint(m,runners[m.id]))blocked.push(m.id+' 疾行兵跨层');
  }
  for(const cliff of cliffs(m)){
    const {x,y,dx,dy,target}=cliff;
    if(Sim.visible(m,cliff,target)) {
      mothers++;
      if(!pursuit(m,cliff))blocked.push(m.id+' 母体贴崖 '+x+','+y);
      if(!sweep)break;
    }
    if(!sweep||!runners[m.id])continue;
    for(let k=4;k<=7;k++)for(const r of [-2,0,2]) {
      const u=x-k*dx+r*dy,v=y-k*dy+r*dx;
      if(!m.grid[Math.floor(v)]||m.grid[Math.floor(v)][Math.floor(u)]!==0||
          !Sim.visible(m,{x:u,y:v},target))continue;
      const spec=[u,v,target.x,target.y];
      charges++;
      if(!sprint(m,spec))blocked.push(m.id+' 疾行兵跨层 '+spec.join(','));
    }
  }
  assert.ok(mothers>mark,m.id+' 未找到可见的高台边缘');
}
assert.deepEqual(blocked,[]);
console.log('近战绕路通过，三只母体 '+mothers+' 组，疾行兵 '+charges+' 组。');

const bomb=['mill','isle','ruins','orbit','sugar','rail'];
function native(m,mode,size,seed) {
  const s=Sim.create(mode,m.id,size,'attack',seed,'normal');
  if(s.phase==='buy')Sim.step(s,{},s.timer);
  const states=new Map(),start=s.aiTime;
  let up=0,down=0,top=0,returns=0;
  for(let frame=0;frame<1800&&s.phase==='fight'&&s.aiTime-start<30;frame++) {
    Sim.step(s,{},dt);
    for(const a of s.actors) {
      if(a.dead||a.reviveAt){states.delete(a);continue;}
      const x=Math.floor(a.x),y=Math.floor(a.y),z=Sim.groundAt(m,a.x,a.y);
      assert.equal(m.grid[y][x],0,m.id+' 人机进入墙内 '+x+','+y);
      if(z%1.5!==0)continue;
      const prev=states.get(a);
      if(prev!=null&&prev!==z) {
        if(z>prev)assert.equal(z-prev,1.5,m.id+' 人机向上跳层');
        if(z>prev)up++;
        else down++;
        if(z===3)top++;
        if(prev===3)returns++;
      }
      states.set(a,z);
    }
  }
  return {id:m.id,mode,size,seed,seconds:+(s.aiTime-start).toFixed(1),up,down,top,returns};
}
const games=[];
for(const m of Object.values(Maps))for(const seed of [20,21]) {
  if(bomb.includes(m.id))games.push(native(m,'bomb',10,seed));
  else games.push(native(m,'bio',18,seed),native(m,'survival',5,seed));
}
console.table(games);
for(const m of Object.values(Maps)) {
  const matches=games.filter(row=>row.id===m.id);
  assert.ok(matches.some(row=>row.up)&&matches.some(row=>row.down),m.id+' 未观察到人机双向跨层');
}
assert.ok(games.some(row=>row.top)&&games.some(row=>row.returns),'未观察到人机从三楼往返');
