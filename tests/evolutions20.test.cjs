'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {deploy,flat}=require('./fixture20.cjs');
global.window={};
for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])
  require('../game/'+name+'.js');
const {Evolution:E,Sim:S,Bosses:B}=window;
const rows=Object.values(E.paths).flatMap(list=>list.slice(3));
const frame=(s,input={},dt=1/60)=>S.step(s,input,dt);
function openShop(seed=21){
  const s=flat(deploy(S.create('survival','dock',5,'attack',seed,'easy')));
  s.player.money=20000;
  clearWave(s);
  return s;
}
function clearWave(s){
  for(const a of s.actors){a.hp=0;a.dead=true;}
  frame(s);assert.equal(s.phase,'buy');
}
function proceed(s){
  assert(S.closeShop(s));
  frame(s,{},3);
  deploy(s);
  assert.equal(s.phase,'fight');
}
function order(s,row,level){
  const p=s.player,{id,route}=row;
  const offers=structuredClone(s.market.offers);
  const stock=structuredClone(p.stock),money=p.money;
  S.buy(s,'path:'+id+':'+route);
  assert.equal(E.recipe(s,id),row);assert.equal(s.market.tracked,id);
  assert.deepEqual(s.market.offers,offers);assert.deepEqual(p.stock,stock);assert.equal(p.money,money);
  if(!p.owned.includes(id))S.buy(s,id);
  const items=[row.skill,row.round],current=items.filter(k=>offers.some(a=>a.id===k));
  if(current.length<2){
    for(const k of current)S.buy(s,'lock:'+k);
    S.buy(s,'refresh');
  }
  for(const [index,k] of items.entries()){
    assert(s.market.offers.some(o=>o.id===k&&o.price===260));
    if(level>index){
      S.buy(s,k);assert.equal(s.rogue.levels[k],1);
      S.buy(s,'equip:'+k);
    }
  }
  assert.equal(E.stage(s,id),Math.min(level,2));
}
function fire(row,stage){
  const s=openShop(),p=s.player;
  order(s,row,stage);
  if(stage===3){
    s.treasures.levels[row.relic]=1;
    E.sync(s);
  }
  assert.equal(E.stage(s,row.id),stage);
  proceed(s);
  const [a,...rest]=s.actors;
  for(const b of rest){b.dead=true;b.hp=0;}
  Object.assign(a,{x:p.x+2,y:p.y,hp:60000,maxHp:60000,kind:'grunt',shield:0,armor:0,cd:99});
  s.freeze=30;
  frame(s,{switchTo:row.id});assert.equal(p.weapon,row.id);
  p.a=0;p.pitch=S.aimAt(s,a,'body');
  const mag=p.ammo;
  frame(s,{fire:true,aim:true});
  assert.equal(p.lastShot.id,a.id,row.name);
  if(stage>0)assert.equal(s.evolution.run.patterns[row.id].count,1);
  assert.equal(p.ammo,mag-1);assert.equal(s.rogue.procs,0);
  frame(s,{},1.12);
  assert.equal(s.evolution.run.pending.length,0);
  return {hp:a.hp,seed:s.shotSeed};
}
test('正式商店选路、买料、卸下材料和单发射击。450 条路线分别对照零至三阶，弹药和散布一致',()=>{
  for(const row of rows){
    const result=[0,1,2,3].map(stage=>fire(row,stage));
    for(let i=1;i<4;i++){
      assert.equal(result[i].seed,result[0].seed,row.name);
      assert(result[i].hp<result[i-1].hp,row.name+' '+JSON.stringify(result));
    }
  }
});
test('第五波正式首领奖励激活每条新路线，转走和恢复不改材料、金币或现货',()=>{
  const seeds={};
  for(let i=1;i<=128&&Object.keys(seeds).length<B.ids.length;i++){
    const s=S.create('survival','dock',5,'attack',i,'easy');
    seeds[B.peek(s)]=i;
  }
  assert.equal(Object.keys(seeds).length,6);
  for(const row of rows){
    const s=openShop(seeds[row.relic]),p=s.player;
    order(s,row,2);
    if(p.slots.secondary!=='pistol')S.buy(s,'pistol');
    for(let wave=1;wave<5;wave++){
      proceed(s);
      if(wave<4)clearWave(s);
    }
    const boss=s.actors.find(b=>b.bossId);
    assert.equal(boss.bossId,row.relic);
    for(const b of s.actors)if(b!==boss){b.hp=0;b.dead=true;}
    Object.assign(boss,{hp:1,x:p.x+1.8,y:p.y,cd:99});s.freeze=3;
    frame(s,{switchTo:'pistol'});p.a=0;p.pitch=S.aimAt(s,boss,'body');frame(s,{fire:true});
    assert.equal(s.phase,'buy',row.name);assert.equal(E.stage(s,row.id),3);
    assert(s.market.unlocked.includes(row.id));assert.equal(s.treasures.levels[row.relic],1);
    const current=()=>JSON.stringify([s.market.offers,p.money,p.stock,s.rogue.levels,s.treasures.levels]);
    const owned=current();
    S.buy(s,'path:'+row.id+':0');assert.equal(E.stage(s,row.id),0);
    S.buy(s,'path:'+row.id+':'+row.route);assert.equal(E.stage(s,row.id),3);
    assert.equal(current(),owned);assert.deepEqual(E.sync(s),[]);
  }
});
test('越界、非整数、前导零和临时武器伪造索引均被拒绝，战斗阶段禁止转线',()=>{
  const s=openShop();
  for(const arg of ['knife:3','rocket:3','rifle:53','pistol:00','smg:03','sniper:-1','mg:5.2','hmg:foo','blade:1','constructor:1']){
    assert.equal(S.buy(s,'path:'+arg),'当前无法选择');
  }
  assert.deepEqual(s.evolution.selected,{});
  proceed(s);S.buy(s,'path:rifle:52');assert.deepEqual(s.evolution.selected,{});
});
