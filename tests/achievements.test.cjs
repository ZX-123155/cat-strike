'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const key='cat_strike.achievements.v1';
function boot(api,version=9510,game=false){
  const context=vm.createContext({window:{Ranks:{version:async()=>version},xhs:{miniTool:api}},setTimeout,clearTimeout});
  for(const name of game?['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim','achievements']:['achievements']){
    const file=name+'.js';
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../game',file),'utf8'),context,{filename:file});
  }
  return context.window;
}
const goalIDs=['first','head','upgrade','elite','boss','survive','bomb','bio'];
const empty=()=>({progress:Object.fromEntries(goalIDs.map(id=>[id,0])),equipped:0});
function device(data=''){
  const writes=[];
  return {writes,async getStorage(o){assert.equal(o.key,key);return {data,errMsg:'getStorage:ok'};},
    async setStorage(o){assert.equal(o.key,key);data=o.data;writes.push(JSON.parse(data));return {errMsg:'setStorage:ok'};}};
}
test('每一个新目标只发一次奖励，任意次序均可自动佩戴，手动切回后保留选择',async()=>{
  const api=device(), events=[], a=boot(api).Achievements;
  await a.init(goal=>{if(goal)events.push([goal.id,a.equipped()]);});
  assert.equal(a.count(),0);assert.equal(a.equip(1),false);
  const order=['bio','survive','first','elite','head','boss','bomb','upgrade'];
  order.forEach((id,i)=>{
    a.record(id,100);
    assert.equal(a.count(),i+1);assert.equal(a.equipped(),i+1);
    if(i===2)assert.equal(a.equip(1),true);
    a.record(id,1);
    assert.equal(a.equipped(),i===2?1:i+1);
  });
  assert.deepEqual(events,order.map((id,i)=>[id,i+1]));
  assert.equal(a.equip(2),true);
  for(const invalid of [0,-1,2.1,'3',9,NaN])assert.equal(a.equip(invalid),false);
  await a.settled();
  assert.equal(api.writes.at(-1).equipped,2);
  const other=boot(api).Achievements;
  await other.init();
  assert.equal(other.count(),8);assert.equal(other.equipped(),2);
  const snapshot=other.snapshot();
  snapshot.progress.boss=0;
  assert.equal(other.count(),8);
});
test('胜过第十波按单局最高进度，爆头与强化累计，非法事件不计',async()=>{
  const a=boot().Achievements;
  await a.init();assert.equal(a.storage(),'session');
  for(const v of [3,2,4,6,4])a.record('survive',v);
  for(const id of ['__proto__','bad','constructor','refresh'])a.record(id,1);
  for(const v of [0,-3,1.1,undefined,NaN,'1',Infinity])a.record('boss',v);
  assert.equal(a.snapshot().progress.survive,6);assert.equal(a.count(),0);
  for(let i=0;i<5;i++){a.record('head',1);a.record('upgrade',1);}
  assert.equal(a.snapshot().progress.upgrade,3);assert.equal(a.count(),2);
  a.record('survive',10);assert.equal(a.equipped(),3);
});
test('旧客户端、损坏读档或写失败都能继续玩，损坏档案不会被覆盖',async()=>{
  const bad=empty();bad.equipped=8;
  for(const [source,version,state] of [['{',9510,'readError'],[JSON.stringify(bad),9510,'readError'],
    ['{"progress":{}}',9510,'readError'],['',9459,'session']]){
    const api=device(source), a=boot(api,version).Achievements;
    await a.init();assert.equal(a.storage(),state);
    a.record('first',1);await a.settled();
    assert.equal(a.count(),1);assert.equal(api.writes.length,0);
  }
  const api=device(), a=boot(api).Achievements, save=api.setStorage;
  api.setStorage=async()=>{throw Error('offline');};
  await a.init();a.record('first',1);await a.settled();assert.equal(a.storage(),'writeError');
  api.setStorage=save;a.record('head',1);await a.settled();
  assert.equal(a.storage(),'device');assert.equal(api.writes[0].progress.first,1);
});
test('异步读档合并早期击杀，快速连续写入时最新进度最后落盘',async()=>{
  const saved=empty();saved.progress.head=4;
  const api=device(),a=boot(api).Achievements;
  let resolve,flush;
  const read=new Promise(r=>{resolve=r;});
  api.getStorage=()=>read;
  const gate=new Promise(r=>{flush=r;});
  let active=0;
  const original=api.setStorage;
  api.setStorage=async payload=>{assert.equal(++active,1);await gate;active--;return original(payload);};
  const started=a.init();
  a.record('head',1);a.record('first',1);
  resolve({errMsg:'getStorage:ok',data:JSON.stringify(saved)});await started;
  assert.equal(a.count(),2);
  a.record('elite',1);a.equip(1);a.record('boss',1);a.equip(2);
  flush();await a.settled();
  assert.equal(api.writes.at(-1).progress.head,5);assert.equal(api.writes.at(-1).equipped,2);
  assert.equal(api.writes.at(-1).progress.boss,1);assert.equal(active,0);
});
test('模拟事件联通首杀、爆头、特殊敌人、真实购买、清波和两种回合胜利',async()=>{
  const {Sim,Growth,Achievements:a}=boot(null,9510,true);
  require('./fixture20.cjs').fullRoster(Sim);
  await a.init();Sim.onMilestone=a.record;
  const fight=(kind,zone,wave)=>{
    const s=Sim.create('survival','dock',5,'attack',2026);
    const enemy=s.actors[0];s.wave=wave;
    for(const other of s.actors)other.dead=other!==enemy;
    Object.assign(enemy,{x:s.player.x+3,y:s.player.y,hp:1,kind,armor:0,cd:2});
    Sim.step(s,{fire:true,aim:true,tilt:Sim.aimAt(s,enemy,zone)},1/60);
    assert.equal(s.player.lastShot.zone,zone);assert(enemy.dead);
    assert.equal(s.phase,'buy');return s;
  };
  const s=fight('elite','body',4);
  assert.equal(a.count(),2);assert.equal(a.snapshot().progress.head,0);
  s.player.money=20000;
  Sim.buy(s,'refresh');Sim.buy(s,'armor');Sim.buy(s,'wrong');
  assert.equal(a.snapshot().progress.upgrade,0);
  for(const item of Growth.items(s)) {Sim.buy(s,item.id);Sim.buy(s,item.id);}
  assert.equal(a.snapshot().progress.upgrade,2);
  Sim.buy(s,'refresh'); Sim.buy(s,Growth.items(s)[0].id);
  assert.equal(a.snapshot().progress.upgrade,3);
  for(let i=0;i<5;i++)fight('boss','head',10);
  assert.equal(a.count(),6);
  const bomb=Sim.create('bomb','mill',5,'attack',42);
  Sim.step(bomb,{},10);
  for(const actor of bomb.actors) if(actor.team!==bomb.player.team)actor.dead=true;
  Sim.step(bomb,{},1/60);
  assert.equal(a.count(),7);
  const bio=Sim.create('bio','town',5,'attack',17);
  Sim.step(bio,{},10);
  for(const actor of bio.actors)if(actor.team!==bio.player.team)actor.dead=true;
  Sim.step(bio,{},1/60);
  assert.equal(a.count(),8);assert.equal(a.equipped(),8);
});
