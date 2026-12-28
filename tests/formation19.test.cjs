// 只查看 Sim.step 的实际越线、射击、接敌和结算结果。正常回归不依赖 Git 历史。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {load,frame}=require('./squad13.cjs');
const {course,lane,spray,wave,bomb}=require('./formation19.cjs');
const S=load();
require('./fixture20.cjs').fullRoster(S);

test('十人纵队出开阔地、单格出口和双拐角后主动散开，全队越线、开火，无人卡墙',()=>{
  for(const which of ['open','exit','bend']){
    const r=lane(S,which),note=which+' '+JSON.stringify(r);
    assert.equal(r.through,10,note);
    assert.equal(r.engaged,10,note);
    assert.ok(r.lanes>=4&&r.close<5&&r.overlap<1,note);
    assert.ok(r.queue<35&&r.cone<3.6,note);
    assert.ok(r.last<(which==='bend'?16/.7:14/.7)&&r.first<=(which==='bend'?5.1/.7:2/.7)&&r.shots>=130,note);
  }
});

test('疾行兵、感染者前排持续追击，后排包夹并在十八秒内全部打到目标',()=>{
  for(const kind of ['runner','zombie'])for(const i of [0,1,5]){
    const r=lane(S,'open',kind,i),note=kind+' '+i+' '+JSON.stringify(r);
    assert.equal(r.engaged,10,note);
    assert.equal(r.through,10,note);
    assert.ok(r.lanes>=4&&r.cone<4.5&&r.queue<30&&r.overlap<4,note);
    assert.ok(r.first<=(kind==='runner'?3.4/.7:4.6/.7)&&r.last<7/.7,note);
  }
});

test('固定八度范围来回扫射，开阔地与出口的人机能离开中央射线',()=>{
  for(const which of ['open','exit']){
    const runs=Array.from({length:6},(_,i)=>spray(S,which,i));
    const mean=key=>runs.reduce((sum,r)=>sum+r[key],0)/runs.length;
    assert.ok(mean('kills')<(which==='open'?4:5),JSON.stringify(runs));
    assert.ok(mean('hits')<(which==='open'?23:31),JSON.stringify(runs));
  }
});

test('相同出生区后方的静止玩家不影响墙外分流，时停期间保留分流进度',()=>{
  const run=(y,freeze)=>{
    const s=course(S,'bend');
    s.player.y=y;
    S.step(s,{},.3);
    if(freeze){
      s.freeze=1;
      S.step(s,{},1);
    }
    S.step(s,{},.5);
    assert.ok(s.actors.every(a=>!a.contact&&a.target==null&&!a.roundsFired));
    return s.actors.map(a=>[a.x,a.y,a.a]);
  };
  const first=run(8.5,false);
  assert.deepEqual(run(11.5,false),first);
  assert.deepEqual(run(8.5,true),first);
});

test('第十五波 36 人持续接战，身体不过度重叠，距离场不超限',()=>{
  const r=wave(S,'dock',0),note=JSON.stringify(r);
  assert.ok(r.close<30&&r.overlap<5&&r.cone<12,note);
  assert.ok(r.visible>36*.45&&r.shots>36*5&&r.damage>0,note);
});

test('20v20 两方出发时分散，安拆和守点均可结算',()=>{
  // 慢速下开阔点与窄门的交火结果不同，每张地图都从双方出生区采样。
  const games=['mill','rail','orbit','sugar','ruins','isle'].flatMap(map=>
    [0,1,2].flatMap(i=>[bomb(S,map,i,'attack'),bomb(S,map,i,'defend')]));
  for(const r of games){
    const note=JSON.stringify(r);
    assert.ok(r.close<25&&r.overlap<4&&r.first>0&&r.first<12/.7,note);
    assert.equal(r.stuck,0,note);
  }
  for(const side of [0,1]){
    const rows=games.filter((r,i)=>i%2===side);
    assert.ok(rows.some(r=>r.planted));
    assert.ok(rows.some(r=>!r.attack));
  }
});

test('单一通道全程只能单列时，后排仍沿唯一出路前进且不穿墙',()=>{
  const s=course(S,'exit');
  for(let x=12;x<s.map.w-1;x++)for(const y of [9,11])s.map.grid[y][x]=1;
  s.cells=s.cells.filter(c=>!s.map.grid[Math.floor(c.y)][Math.floor(c.x)]);
  s.fields.clear();
  for(let k=0;k<900;k++){
    S.step(s,{},frame);
    for(const a of s.actors)assert.ok(a.y>=10+a.radius&&a.y<=11-a.radius);
  }
  assert.ok(s.actors.every(a=>a.x>11&&a.roundsFired>0));
});

test('简单和中等的后排停在实际射程内，人数下降时能再次压近',()=>{
  for(const difficulty of ['easy','normal']){
    const s=course(S,'open'),p=s.player;
    s.difficulty=difficulty;
    s.actors=Array.from({length:18},(_,i)=>({
      ...s.actors[i%10],id:i+1,x:8.5-(i%3),y:5.5+(i%6)*2+Math.floor(i/6)*.63
    }));
    s.units=[p,...s.actors];
    s.alive[1]=s.actors.length;
    S.step(s,{},28);
    assert.ok(s.actors.every(a=>a.roundsFired>0));
    const gap=a=>Math.hypot(p.x-a.x,p.y-a.y);
    const rear=s.actors.slice().sort((a,b)=>gap(b)-gap(a))[0];
    const start=gap(rear);
    for(const a of s.actors)if(a!==rear)a.dead=true;
    S.step(s,{},10);
    assert.ok(gap(rear)<start-1,difficulty);
  }
});

test('中等第五和第十波有足够可见人机持续开火，避免依靠躲在墙后降低同线率',()=>{
  for(const [num,map] of [[5,'town'],[10,'market']]){
    const r=wave(S,map,0,num,'normal'),note=JSON.stringify(r);
    assert.ok(r.visible>=S.roster(num,'normal').length*.55&&r.shots>=num*5&&r.damage>0,note);
    assert.ok(r.close<15&&r.overlap<3&&r.queue<45,note);
  }
});
