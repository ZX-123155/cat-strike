// 生产模拟器的可达性、库存与交易校验。靶位用例单独布置，不修改掉落和学习条件。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={}; for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])require('../game/'+name+'.js');
const {Sim:S,Market:M,Growth:G,Evolution:V,Bosses:B,Gadgets:D,Engineer:E,Treasures:T,Rogue:R}=window;
require('./fixture20.cjs').fullRoster(S);
const create=(seed=21,mode='easy',map='dock')=>S.create('survival',map,5,'attack',seed,mode);
const step=(s,input={},dt=1/60)=>S.step(s,input,dt);
const clear=s=>{s.actors.forEach(a=>{a.dead=true;a.hp=0});step(s)};const advance=s=>{assert(S.closeShop(s));step(s,{},3)};

const ids=Object.keys(V.recipes).filter(id=>id!=='rocket');
function line(s){return M.items(s).map(o=>o.id);}
function buy(s,id){
  const item=M.items(s).find(o=>o.id===id),before=s.player.money;
  assert(item&&!item.sold&&!item.disabled,id);
  assert.doesNotMatch(S.buy(s,id),/无法|不足|未/);
  assert.equal(before-s.player.money,item.price);
  const card=M.items(s).find(o=>o.id===id);
  assert(card.sold&&card.disabled);
  const snapshot=JSON.stringify([s.market,s.rogue.levels,s.eng.levels,s.player.money,s.gadgets.levels]);
  S.buy(s,id);
  assert.equal(snapshot,JSON.stringify([s.market,s.rogue.levels,s.eng.levels,s.player.money,s.gadgets.levels]));
}
test('单批六格只允许买在架项目，拒绝跨页、伪造、空钱包与重复请求',()=>{
  const s=create();
  assert.equal(s.market.offers.length,0);
  clear(s);
  const p=s.player,m=s.market;
  const list=M.items(s);
  assert.deepEqual(list.map(o=>o.kind),['growth','growth','skill','round','special','special']);
  assert.equal(new Set(line(s)).size,6);
  assert.equal(m.tracked,'pistol');
  assert.equal(list.filter(o=>o.focus).length,2);
  assert(list.every(o=>o.price>0));
  const bad=[Object.keys(s.eng.levels),Object.keys(s.growth.levels),Object.keys(R.skill),Object.keys(R.round),D.ids]
    .map(pool=>pool.find(id=>!line(s).includes(id)));
  p.money=100000;
  const snapshot=()=>JSON.stringify([s.market,s.growth,s.rogue,s.player.money,s.gadgets,s.eng]);
  const before=snapshot();
  for(const id of [...bad,'__proto__','constructor','evo:pistol','learn:triple','learn:ice','track:bad','equip:triple',{},null,0])S.buy(s,id);
  assert.equal(before,snapshot());
  for(const item of list)buy(s,item.id);
  assert.equal(m.free,undefined);
  assert(M.items(s).every(o=>o.disabled));
  assert.equal(line(s).length,6);
  assert.equal(m.offers.filter(o=>o.sold).length,6);
  assert.equal(p.money,100000-list.reduce((a,c)=>a+c.price,0));
  const paid=p.money,seed=s.seed;
  S.buy(s,'refresh');
  assert.equal(p.money,paid-100);assert.equal(G.refreshCost(s),200);
  assert(M.items(s).every(o=>!o.sold&&o.price>0));
  assert.equal(seed,s.seed);
  p.money=199;
  const blocked=snapshot();
  S.buy(s,'refresh');
  for(const item of M.items(s))if(item.price>p.money)S.buy(s,item.id);
  assert.equal(blocked,snapshot());
  advance(s);assert(M.items(s).every(o=>o.disabled));
  const old=snapshot();
  for(const id of [...line(s),'track:rifle','refresh']) S.buy(s,id);
  assert.equal(old,snapshot());
});
test('库存独立随机流，切换追踪不改现货，下一批补缺，缺项不赠送',()=>{
  const s=create(),other=create();
  clear(s);clear(other);
  s.player.money=other.player.money=100000;
  const seed=[s.seed,s.critSeed,s.shotSeed,s.dropSeed,s.bosses.seed];
  const before=JSON.stringify(s.market.offers);
  for(const id of ids)S.buy(s,'track:'+id);
  const goal=V.recipes.sniper;
  assert.equal(s.market.tracked,goal.id);
  assert.equal(JSON.stringify(s.market.offers),before);
  assert.deepEqual(line(s),line(other));
  assert.deepEqual(s.rogue.levels,{});
  S.buy(s,'refresh');
  assert.deepEqual(line(s).slice(2,4),[goal.skill,goal.round]);
  assert.equal(M.items(s).filter(o=>o.focus).length,2);
  buy(s,goal.skill);buy(s,goal.round);
  assert(!V.has(s,goal.id));
  S.buy(s,'track:off');assert.equal(s.market.tracked,'');
  S.buy(s,'track:auto');assert.equal(s.market.tracked,'pistol');
  assert.deepEqual(seed,[s.seed,s.critSeed,s.shotSeed,s.dropSeed,s.bosses.seed]);
  assert.equal(other.market.rng===s.market.rng,false);
  assert.equal(other.market.offers.filter(o=>o.sold).length,0);
});
test('所有有限商品满级，可叠加扳手和补给轮流上架，每批六格互异',()=>{
  const s=create();
  for(const id of Object.keys(s.growth.levels))s.growth.levels[id]=10;
  for(const id of [...Object.keys(R.skill),...Object.keys(R.round)])s.rogue.levels[id]=3;
  for(const id of D.ids)s.gadgets.levels[id]=1;
  for(const item of E.items(s))if(item.cap)s.eng.levels[item.id]=item.cap;
  clear(s);
  s.player.money=1e7;
  const kits=E.items(s).filter(o=>o.counts).map(o=>o.id).sort();
  for(let i=0;i<20;i++){
    const list=M.items(s);
    assert.equal(new Set(line(s)).size,6);
    assert.deepEqual(list.filter(o=>o.kind==='special').map(o=>o.id).sort(),i%2?[]:kits);
    assert.equal(list.filter(o=>o.kind==='growth').length,i%2?6:2);
    for(const id of kits)if(line(s).includes(id))buy(s,id);
    S.buy(s,'refresh');
  }
  for(const id of kits)assert.equal(s.eng.levels[id],10);
});
test('100 种天赋、100 种弹头、500 件特殊道具和17种强化均可从同一商店获得',()=>{
  const s=create(),catalog=[...D.ids,...Object.keys(s.eng.levels),...Object.keys(R.skill),
    ...Object.keys(R.round),...Object.keys(s.growth.levels)];
  assert.equal(new Set(catalog).size,717);
  assert.equal(new Set(E.items(s).concat(D.items(s)).map(o=>o.name)).size,500);
  assert.equal(new Set(Object.values(R.skill).map(d=>d[0])).size,100);
  clear(s);s.player.money=1e10;
  const seen=new Set();
  for(let i=0;i<2500&&seen.size<catalog.length;i++){
    const offers=M.items(s);
    assert.equal(new Set(line(s)).size,6);
    for(const item of offers)if(catalog.includes(item.id)&&!seen.has(item.id)){
      buy(s,item.id);seen.add(item.id);
    }
    if(i<2499)S.buy(s,'refresh');
  }
  assert.deepEqual(catalog.filter(id=>!seen.has(id)),[]);
});

function route(id,last='relic'){
  const r=V.recipes[id];
  let s;
  for(let i=1;i<128;i++){
    s=create(i);
    if(B.peek(s)===r.relic)break;
  }
  assert.equal(B.peek(s),r.relic);
  // 仅在此测试提供预算和靶位，不改库存、配方、首领掉落或战斗伤害。
  s.player.money=20000;
  clear(s);
  S.buy(s,'track:'+id);
  for(const key of [r.skill,r.round])if(line(s).includes(key))S.buy(s,'lock:'+key);
  S.buy(s,'refresh');
  assert.deepEqual(line(s).slice(2,4),[r.skill,r.round]);
  if(last!=='weapon'&&!s.player.owned.includes(id))S.buy(s,id);
  buy(s,r.skill);
  if(last!=='round'&&last!=='skip')buy(s,r.round);
  else if(last==='round'&&!M.items(s).find(o=>o.id===r.round).locked)S.buy(s,'lock:'+r.round);
  assert(!V.has(s,id));
  for(let i=2;i<=4;i++){advance(s);clear(s);}
  advance(s);
  const boss=s.actors.find(a=>a.bossId),p=s.player;
  assert.equal(boss.bossId,r.relic);
  assert.equal(boss.hp,8190);
  for(const a of s.actors)if(a!==boss)a.dead=true;
  Object.assign(boss,{hp:1,x:p.x+1.8,y:p.y,cd:30});
  Object.assign(p,{a:0,pitch:0});
  step(s,{switchTo:'pistol'});
  p.pitch=S.aimAt(s,boss,'body');
  step(s,{fire:true});
  assert.equal(s.phase,'buy');assert.equal(s.treasures.levels[r.relic],1);
  if(last==='relic')assert(V.has(s,id));
  else{
    assert(!V.has(s,id));
    if(last==='weapon')assert.match(S.buy(s,id),/进化成功/);
    if(last==='round')buy(s,r.round);
  }
  if(last!=='skip'){
    assert(V.has(s,id));assert.deepEqual(V.sync(s),[]);
    assert.deepEqual(s.market.unlocked,[id]);
    assert.equal(s.market.earnedWave,5);
    assert(s.rogue.levels[r.skill]&&s.rogue.levels[r.round]);
  }
  return s;
}
test('六位首领均有首轮推荐路线。第四件材料为专属遗物、基础枪、弹头皆能激活，跨波不重发',()=>{
  const sources=new Set();
  for(const id of ids){
    const s=route(id,'round');
    sources.add(s.treasures.last.id);
    if(!['knife','pistol'].includes(id))route(id,'weapon');
    advance(s);assert(V.has(s,id));
    clear(s);
    assert.equal(s.market.earnedWave,5);assert.equal(s.wave,6);
    assert.deepEqual(V.sync(s),[]);
  }
  assert.equal(sources.size,6);
  for(const mode of ['bio','bomb']){
    const s=S.create(mode,mode==='bio'?'town':'mill',5,'attack',21);
    assert(!s.market&&!s.evolution&&!s.gadgets);
    assert.deepEqual(V.sync(s),[]);
    assert.deepEqual(M.items(s),[]);
  }
  assert.deepEqual(create().evolution.owned,{});
});
function volley(id,learn){
  const s=route(id,learn?'relic':'skip'),p=s.player;
  // 卸下可变的强化弹头，只比较同一基础枪进化与否的实际扳机效果。
  s.rogue.equipped={skill:'',round:''};
  advance(s);
  s.xpOrbs.length=0; // 靶场不拾取上一波首领经验，避免三选一打断射速计时。
  const [target,...rest]=s.actors;
  for(const a of rest)a.dead=true;
  Object.assign(target,{x:p.x+(id==='knife'?3.2:1.95),y:p.y,cd:99,hp:30000,maxHp:30000,kind:'grunt',shield:0});
  s.freeze=5;
  step(s,{switchTo:id});assert.equal(p.weapon,id);
  p.a=0;p.pitch=S.aimAt(s,target,'body');
  const startAmmo=p.stock[id].ammo;
  let shots=0,last=p.lastShot;
  const n=({hmg:8,mg:6,frenzy:2,smg:4})[id]||1;
  for(let i=0;i<150&&shots<n;i++){
    step(s,{aim:id!=='knife',fire:true});
    if(p.lastShot!==last){shots++;last=p.lastShot;}
  }
  assert.equal(shots,n);
  step(s,{},.75);
  assert.equal(p.stock[id].ammo,startAmmo-(id==='knife'?0:n),id);
  return 30000-target.hp;
}
test('十种进化逐把用模拟器开火，与同种子、同遗物和未进化枪相比有额外攻击且不多扣弹',t=>{
  const result={};
  for(const id of ids){
    const before=volley(id,false),after=volley(id,true);
    assert(after>before,id+' '+before+' → '+after);
    result[id]=after-before;
  }
  t.diagnostic(JSON.stringify(result));
});
