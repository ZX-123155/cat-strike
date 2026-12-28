// node tests/formation19.cjs [--before] [--n=3] [--lane] [--spray] [--wave] [--bomb] [--bio] [--shots]
// 两版共享样本、地图和统计方法。对照版只经 Git show 读旧源码，不切分支。
'use strict';
const {resolve}=require('node:path');
const {execFileSync}=require('node:child_process');
const {compileFunction}=require('node:vm');
const assert=require('node:assert/strict');
const {load,frame}=require('./squad13.cjs');
const {sample,natural}=require('./ai18.cjs');
const baseline='e86e5ea414b8513233820fbdc664f7e120cc1fe2';
const root=resolve(__dirname,'..');
const FIELD=['dock','town','pine','market','reef','park'];
const BOMB=['mill','isle','ruins','orbit','sugar','rail'];
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const seedAt=i=>Math.imul(i+1244,1597334677)>>>0;
const round=v=>+v.toFixed(3);
const avg=values=>round(values.reduce((s,v)=>s+v,0)/values.length);
const pct=(values,q)=>round(values.sort((a,b)=>a-b)[Math.ceil(values.length*q)-1]);
function before(){
  const game={};
  for(const file of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
    const path='game/'+file+'.js';
    const body=execFileSync('git',['-c','safe.directory='+root.replaceAll('\\','/'),'show',baseline+':'+path],
      {cwd:root,encoding:'utf8'});
    compileFunction(body,['window'],{filename:path})(game);
  }
  return game.Sim;
}

// 10 名同类人机人为排成一列。拐弯场地只把玩家出生点设在出口前，不注入追踪目标。
// 英雄靶保留正常爪击、实际伤害及追击规则，增大血池避免第一次感染就停表。
function course(S,which,kind='grunt',i=0){
  const bio=kind==='zombie',s=S.create(bio?'bio':'survival','dock',5,'attack',seedAt(i),'impossible');
  if(bio)S.step(s,{},10);
  s.difficulty='normal';
  const m=s.map,p=s.player,n=10,bend=which==='bend',y0=bend?14:10;
  Object.assign(p,{x:20.5,y:10.5,team:0,kind:bio?'hero':'human',hp:1e6,maxHp:1e6,armor:0,a:Math.PI});
  const grid=m.grid.map((row,y)=>row.map((v,x)=>{
    if(x===0||x===m.w-1||y===0||y===m.h-1)return 1;
    if(bend&&x===12)return +(y!==10);
    if(which==='open'||x>=12)return 0;
    return +(y!==y0&&!(x===11&&y>=10&&y<=y0));
  }));
  s.map={...m,elev:null,terrain:null,grid,spawn:{x:p.x,y:p.y,a:p.a}};
  s.cells=[];
  for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w-1;x++)if(!grid[y][x])s.cells.push({x:x+.5,y:y+.5});
  s.fields.clear();
  s.actors=s.actors.slice(0,n);
  s.actors.forEach((a,k)=>{
    const jitter=Math.sin(seedAt(i)+k*11.7);
    Object.assign(a,{x:9.6-.8*k+jitter*.06,y:y0+.5+jitter*.09,team:bio?2:1,kind,cd:1+k*.03,think:0,
      dead:false,shot:0,flash:0,charge:0,target:null,a:0,hp:1000,maxHp:1000});
  });
  s.units=[p,...s.actors];
  s.alive=[1,n];
  return s;
}

// 对同一帧统计贴身、身体相交及玩家视角下的队列。视锥跨 ±π 时同样计数。
function observe(group,eye,S,m){
  let close=0,overlap=0,line=0,count=0,peak=0;
  const angles=[];
  for(const a of group){
    let near=false,hit=false,file=false;
    const seen=eye&&S.visible(m,eye,a),d=seen?gap(a,eye):0;
    if(d>0){
      count++;
      angles.push(Math.atan2(a.y-eye.y,a.x-eye.x));
    }
    for(const b of group){
      if(a===b||a.team!==b.team)continue;
      const x=b.x-a.x,y=b.y-a.y,r=x*x+y*y;
      if(r<.65**2)near=true;
      if(r<(a.radius+b.radius)**2)hit=true;
      if(d>0&&!file&&r<=3.3**2){
        const dx=(eye.x-a.x)/d,dy=(eye.y-a.y)/d,ahead=x*dx+y*dy;
        if(ahead>.18&&ahead<d&&Math.abs(x*dy-y*dx)<.38&&S.visible(m,eye,b))file=true;
      }
    }
    close+=near;overlap+=hit;line+=file;
  }
  angles.sort((a,b)=>a-b);
  let end=0;
  for(let j=0;j<count;j++){
    while(end<j+count && angles[end%count]+(end<count?0:2*Math.PI)-angles[j]<=8*Math.PI/180)end++;
    peak=Math.max(peak,end-j);
  }
  return {total:group.length,close,overlap,line,count,peak};
}

function metrics(rows){
  const total=key=>rows.reduce((r,v)=>r+v[key],0);
  const out={close:round(100*total('close')/total('total')),overlap:round(100*total('overlap')/total('total'))};
  if(total('count'))Object.assign(out,{queue:round(100*total('line')/total('count')),cone:avg(rows.map(r=>r.peak)),
    visible:avg(rows.map(r=>r.count))});
  return out;
}

function lane(S,which='open',kind='grunt',i=0){
  const s=course(S,which,kind,i),p=s.player,rows=[],cross=new Map(),engaged=new Map();
  const melee=kind!=='grunt',bend=which==='bend';
  const limit=melee?18:bend?35:29,at=which==='open'?2:bend?10:6;
  for(let k=1;k<=limit*60;k++){
    S.step(s,{},frame);
    if(k%6)continue;
    assert.equal(s.phase,'fight');
    for(const a of s.actors){
      assert.equal(s.map.grid[Math.floor(a.y)][Math.floor(a.x)],0);
      if(a.x>=(bend?14.5:13.5)&&!cross.has(a.id))cross.set(a.id,{y:a.y,t:k/60});
      if(!engaged.has(a.id)&&(a.roundsFired||a.shot>0))engaged.set(a.id,k/60);
    }
    const elapsed=k/60;
    if(elapsed>=(melee?1:at)&&(melee?elapsed<=6:true))rows.push(observe(s.actors,p,S,s.map));
  }
  const times=Array.from(cross.values());
  return {...metrics(rows),lanes:new Set(times.map(c=>Math.floor(c.y))).size,through:cross.size,
    last:Math.max(...times.map(c=>c.t),0),first:Math.min(...engaged.values(),limit),engaged:engaged.size,
    shots:s.actors.reduce((n,a)=>n+(a.roundsFired||0),0)};
}

// 固定 8° 水平扫射，一匣 60 发，不按敌人坐标修准星。普通兵按第一波生命值，伤害、散布和移动照常。
function spray(S,which,i) {
  const s=course(S,which,'grunt',i),p=s.player,hp=S.create('survival','dock',5,'attack',seedAt(i),'normal').actors[0].hp;
  for(const a of s.actors)a.hp=a.maxHp=hp;
  p.owned.push('mg');
  p.slots.primary=p.weapon='mg';
  p.stock.mg={ammo:60,reserve:0};
  S.step(s,{},(which==='open'?3.5:7)/.7);
  let hits=0,damage=0;
  for(let k=0;k<360&&p.ammo>0;k++){
    const yaw=Math.PI+Math.sin(2*Math.PI*k/60)*Math.PI/45,prior=p.ammo;
    S.step(s,{turn:yaw-p.a,aim:true,fire:true},frame);
    if(p.ammo!==prior&&p.lastShot.id!=null){hits++;damage+=p.lastShot.damage;}
  }
  assert.equal(p.ammo,0);
  return {hits,damage,kills:p.kills};
}

function wave(S,map,i,n=15,level='impossible'){
  const s=S.create('survival',map,5,'attack',seedAt(i),level);
  s.wave=n-1;
  for(const a of s.actors)a.dead=true;
  S.step(s,{},frame);
  S.closeShop(s);
  S.step(s,{},3);
  assert.equal(s.wave,n);
  assert.equal(s.actors.length,S.roster(n,level).length);
  s.player.hp=s.player.maxHp=1e6;
  const rows=[],ms=[];
  let dealt=0;
  for(let k=1;k<=60*15/.7;k++){
    while(s.xp.choices.length)assert.ok(S.claim(s,s.xp.choices[0].id));
    const start=performance.now(),hp=s.player.hp;
    S.step(s,{},frame);
    if(k>120)ms.push(performance.now()-start);
    dealt+=hp-s.player.hp;
    if(k%12)continue;
    assert.equal(s.phase,'fight');
    assert.ok(s.fields.size<=24);
    if(k>=180)rows.push(observe(s.actors.filter(a=>!a.dead),s.player,S,s.map));
  }
  return {...metrics(rows),shots:s.actors.reduce((n,a)=>n+(a.roundsFired||0),0),damage:dealt,alive:s.alive[1],
    P95:pct(ms,.95),P99:pct(ms,.99)};
}

function bomb(S,map,i,side,size=20){
  const s=S.create('bomb',map,size,side,seedAt(i),'normal');
  if(side==='attack'&&S.passPack)assert.ok(S.passPack(s));
  S.step(s,{},10);
  const rows=[];
  let planted=false,first=0;
  while(s.phase==='fight'&&s.time<225){
    S.step(s,{},.1);
    if(s.bomb)planted=true;
    if(!first&&s.actors.some(a=>a.roundsFired))first=s.time-10;
    if(s.time<=20&&s.phase==='fight')rows.push(observe(s.actors.filter(a=>!a.dead)));
    assert.ok(s.fields.size<=24);
  }
  assert.equal(s.phase,'between');
  const timeout=s.result.includes('守点成功');
  const stuck=timeout&&s.actors.some(a=>a.team===s.attack&&!a.dead);
  return {...metrics(rows),first,planted:+planted,attack:+s.score[s.attack],elapsed:s.time-10,timeout:+timeout,stuck:+stuck};
}

function rollup(label,runs){
  const out={label,n:runs.length};
  for(const name of Object.keys(runs[0]))out[name]=avg(runs.map(row=>row[name]));
  return out;
}
function main(){
  const arg=process.argv.slice(2),prior=arg.includes('--before');
  const n=Number(arg.find(v=>v.startsWith('--n='))?.slice(4)||3);
  const only=arg.filter(v=>['--lane','--spray','--wave','--bomb','--bio','--shots'].includes(v));
  const run=name=>!only.length||only.includes('--'+name);
  assert.ok(Number.isInteger(n)&&n>0);
  const S=prior?before():require('./fixture20.cjs').fullRoster(load());
  console.log(prior?baseline:'working tree');
  const repeat=fn=>Array.from({length:n},(_,i)=>fn(i));
  if(run('lane'))console.table([['open','grunt'],['exit','grunt'],['bend','grunt'],['open','runner'],['open','zombie']]
    .map(([which,kind])=>rollup(which+' '+kind,repeat(i=>lane(S,which,kind,i)))));
  if(run('spray'))console.table(['open','exit'].map(which=>rollup(which+' mg',Array.from({length:8*n},(_,i)=>spray(S,which,i)))));
  if(run('wave'))console.table([[5,'normal'],[10,'normal'],[15,'impossible']].map(([num,level])=>
    rollup(level+' '+num,FIELD.flatMap(map=>repeat(i=>wave(S,map,i,num,level))))));
  if(run('bomb'))console.table([5,10,20].map(size=>rollup(size+'v'+size,BOMB.flatMap(map=>
    ['attack','defend'].flatMap(side=>repeat(i=>bomb(S,map,i,side,size)))))));
  if(run('bio'))console.table([natural(S,'normal',n,'launcher',true)]);
  if(run('shots'))console.table(['survival','bomb','bio'].flatMap(mode=>[false,true].map(str=>sample(S,mode,'normal',96,str))));
}
if(require.main===module)main();
module.exports={before,course,observe,lane,spray,wave,bomb};
