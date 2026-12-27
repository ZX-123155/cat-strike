// 只固定靶位、血量和装备。三种模式均用真实瞄准、射击和奖励结算。
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const S=require('./squad13.cjs').load();
require('./fixture20.cjs').fullRoster(S);
const frame=(s,input={},dt=1/60)=>S.step(s,input,dt);
function range(mode='survival',weapon='pistol') {
  const s=S.create(mode,mode==='bomb'?'mill':'dock',5,'attack',mode==='survival'?0:321,'easy'),p=s.player;
  if(mode!=='survival')S.step(s,{},10);
  assert.equal(p.team,0);
  const m=s.map;
  s.map={...m,elev:null,terrain:null,grid:m.grid.map((row,y)=>row.map((_,x)=>Number(!x||!y||x===m.w-1||y===m.h-1)))};
  s.fields.clear();
  Object.assign(p,{x:8.5,y:8.5,a:0,pitch:0});
  const w=S.weapons[weapon];
  if(!p.owned.includes(weapon))p.owned.push(weapon);
  p.stock[weapon]={ammo:w.mag,reserve:w.mag*4};p.weapon=weapon;p.slots[w.slot]=weapon;
  s.actors.forEach((t,i)=>Object.assign(t,{x:2+i%4,y:2+Math.floor(i/4),cd:30}));
  const [a,b]=s.actors.filter(t=>t.team!==p.team);
  Object.assign(a,{x:13.5,y:8.5,a:Math.PI,hp:10000,maxHp:10000,armor:0,protectedUntil:0});
  s.freeze=2;
  return {s,p,a,b};
}
function fire(s,a,zone){
  const sounds=[],awards=[];
  S.onSound=id=>sounds.push(id);
  S.onMilestone=id=>awards.push(id);
  s.player.pitch=S.aimAt(s,a,zone);
  try{frame(s,{fire:true});}finally{S.onSound=S.onMilestone=null;}
  return {sounds,awards};
}
test('普通、足部、无人机机体命中和击倒保留原音，身体暴击不能冒充爆头',()=>{
  for(const zone of ['body','feet','hull']){
    const {s,a,p}=range();
    if(zone==='hull')a.kind='drone';
    a.hp=1;
    const {sounds}=fire(s,a,zone);
    assert.equal(p.lastShot.zone,zone);
    assert.deepEqual(sounds,['pistol','hit','kill']);
    assert(!s.headMedal&&!s.headBurst);
  }
  const {s,a,p}=range();
  s.growth.levels.crit=10;s.critSeed=0;
  assert.deepEqual(fire(s,a,'body').sounds,['pistol','hit']);
  assert(p.lastShot.crit&&!s.headBurst);
});
test('三模式头部命中只响一次。致命爆头播放专属音，勋章、击杀记录和赏金按实际直接击杀结算',()=>{
  for(const mode of ['survival','bomb','bio'])for(const lethal of [false,true]){
    const {s,a,p}=range(mode);
    if(lethal)a.hp=1;
    const {sounds,awards}=fire(s,a,'head');
    assert.equal(p.lastShot.zone,'head');
    assert.equal(s.headBurst.kills,+lethal);
    assert.deepEqual(sounds,['pistol',lethal?'headKill':'headHit']);
    assert.equal(awards.includes('head'),lethal);
    assert.equal(!!s.headMedal,lethal);
    assert.equal(a.dead,lethal);
    if(mode==='survival')assert.equal(s.headGold,lethal?100:0);
    else if(lethal)assert(s.feed[0].personal&&s.feed[0].head);
  }
});
test('短炮散射同时爆头击倒两人只触发一个声源，保留两次成就和赏金',()=>{
  const {s,p,a,b}=range('survival','shorty');
  Object.assign(a,{y:8.3,hp:1});Object.assign(b,{x:13.5,y:8.9,hp:1});
  const {sounds,awards}=fire(s,a,'head');
  assert.equal(p.lastShot.pellets.length,15);
  assert.equal(p.lastShot.hits,2);
  assert.equal(p.lastShot.headKills,2);
  assert.equal(s.headMedal.kills,2);
  assert.deepEqual(sounds,['shorty','headKill']);
  assert.equal(awards.filter(x=>x==='head').length,2);
  assert.equal(p.kills,2);assert.equal(s.headGold,200);
});
test('附加爆炸击杀邻兵只给普通奖励，非致命命中不显示击杀勋章',()=>{
  const {s,a,b}=range();
  s.growth.levels.blast=10;
  Object.assign(b,{x:13.5,y:9.5,hp:1});
  const {sounds,awards}=fire(s,a,'head');
  assert(!a.dead&&b.dead&&sounds.includes('headHit')&&!sounds.includes('headKill'));
  assert(!s.headMedal&&!awards.includes('head'));
  assert.equal(s.headGold,0);assert.equal(s.player.money,200);
});
test('爆头后下一枪落空不抹掉勋章，碎光固定在命中点，按战场时间消失',()=>{
  const {s,a,p}=range('survival','mg');
  a.hp=1;fire(s,a,'head');
  const mark={...s.headBurst},medal={...s.headMedal};
  a.y+=2;
  frame(s,{fire:true,turn:1.1},.14);
  assert(!p.lastShot.zone);
  assert.deepEqual(s.headBurst,mark);
  assert.deepEqual(s.headMedal,medal);
  frame(s,{},.21);assert(!s.headBurst&&s.headMedal);
  frame(s,{},.48);assert(!s.headMedal);
});
test('爆头清最后一人保留收尾标识，波间商店和倒数后不残留',()=>{
  const {s,p,a}=range();
  s.actors=[a];s.units=[p,a];a.hp=1;
  fire(s,a,'head');
  assert.equal(s.phase,'buy');assert.equal(s.headMedal.time,s.time);
  const before=s.time;
  frame(s,{},3);assert.equal(s.time,before);
  assert(S.closeShop(s));frame(s,{},3);
  assert(!s.headMedal&&!s.headBurst);
});
