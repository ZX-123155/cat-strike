// 新购、升级、锁定和换波各自独立，使用与玩家相同的交易入口。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const mod of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  require('../game/'+mod+'.js');
}
const {Sim,Market,Growth,Rogue,Engineer}=window;
require('./fixture20.cjs').fullRoster(Sim);
function create(seed=21){return Sim.create('survival','dock',5,'attack',seed,'normal');}
function clear(s){
  if(s.phase==='buy'){
    assert(Sim.closeShop(s));
    Sim.step(s,{},3);
  }
  for(const a of s.actors){a.dead=true;a.hp=0;}
  Sim.step(s,{},1/60);
  assert.equal(s.phase,'buy');
  return Market.items(s);
}
function checkCards(old,next){
  const previous=new Set(old.map(o=>o.id));
  assert.equal(next.length,6);
  assert.equal(new Set(next.map(o=>o.id)).size,6);
  next.forEach((o,i)=>{
    assert(Number.isSafeInteger(o.price)&&o.price>0,o.name+' 报价 '+o.price);
    assert(!o.sold);
    const last=old[i];
    if(last&&last.locked&&!last.sold){
      assert.equal(o.id,last.id);
      assert.equal(o.price,last.price);
      assert(o.locked);
    }else{
      assert(!previous.has(o.id),'未锁定却重复 '+o.id);
      assert(!o.locked);
    }
  });
}
test('商店所有新购都要花金币，弹头价格不随波次赠送或累计，已购换装不重复收费',()=>{
  const s=create();
  for(let w=1;w<=7;w++){
    const list=clear(s);
    assert.equal(s.market.free,undefined);
    const items=list.concat(Sim.items(s).filter(o=>!o.owned));
    for(const o of items){
      assert(o.price>0&&Number.isInteger(o.price),o.id);
      if(o.kind==='round'||o.kind==='skill')assert.equal(o.price,260+140*o.level);
      s.player.money=o.price-1;
      const before=JSON.stringify([s.rogue.levels,s.player,s.growth,s.market,s.eng.levels,s.gadgets.levels]);
      assert.equal(Sim.buy(s,o.id),'当前无法购买');
      assert.equal(JSON.stringify([s.rogue.levels,s.player,s.growth,s.market,s.eng.levels,s.gadgets.levels]),before);
    }
    s.player.money=50000;
    for(const o of list){
      const money=s.player.money;
      Sim.buy(s,o.id);
      assert.equal(s.player.money,money-o.price,o.id);
    }
  }
  assert.equal(s.player.owned.includes('shorty'),false);
  Sim.buy(s,'shorty');
  const before=s.player.money;
  Sim.buy(s,'pistol');Sim.buy(s,'shorty');
  assert.equal(s.player.money,before);
  assert.equal(s.player.slots.secondary,'shorty');
});
test('所有 64 种锁法均能按格跨波保留，未锁货物不能被配方优先或部分扳手反复填回',()=>{
  for(let mask=0;mask<64;mask++){
    const s=create(21+mask);
    s.player.money=1e6;
    const cards=clear(s);
    for(let i=0;i<6;i++)if(mask>>i&1)Sim.buy(s,'lock:'+cards[i].id);
    for(let j=0;j<5;j++){
      const old=Market.items(s),gold=s.player.money;
      if(j===2)Sim.buy(s,'track:'+s.market.tracked);
      const now=clear(s);
      checkCards(old,now);
      assert.equal(Growth.refreshCost(s),100);
      assert(s.player.money>=gold);
      const balance=s.player.money;
      Sim.buy(s,'refresh');
      assert.equal(s.player.money,balance-(mask===63?0:100));
      checkCards(now,Market.items(s));
    }
  }
});
test('暂时不买进化材料就轮空一批，单独锁定可保留；已购商品不立即返场',()=>{
  const s=create(),a=clear(s);
  const skill=a.find(o=>o.kind==='skill'),round=a.find(o=>o.kind==='round');
  assert(skill.focus&&round.focus);
  Sim.buy(s,'lock:'+skill.id);
  const b=clear(s);
  assert(b.some(o=>o.id===skill.id&&o.locked));
  assert(!b.some(o=>o.id===round.id));
  const c=clear(s);
  assert(c.some(o=>o.id===round.id&&o.focus));
  s.player.money=520;
  Sim.buy(s,round.id);Sim.buy(s,skill.id);assert.equal(s.player.money,0);
  assert(!s.market.offers.some(o=>o.locked));
  checkCards(Market.items(s),clear(s));
});
test('极长局所有有限项目耗尽，四把工程扳手与后备补给仍可轮换，支持交错锁定',()=>{
  const s=create();
  for(const id of Object.keys(s.growth.levels))s.growth.levels[id]=10;
  for(const id of [...Object.keys(Rogue.skill),...Object.keys(Rogue.round)])s.rogue.levels[id]=3;
  for(const o of Engineer.items(s))if(o.cap)s.eng.levels[o.id]=o.cap;
  for(const id of Object.keys(s.gadgets.levels))s.gadgets.levels[id]=1;
  s.player.money=1e8;
  clear(s);
  for(let i=0;i<100;i++){
    for(const [j,o] of Market.items(s).entries())if((j*23+i*61)%7<3)Sim.buy(s,'lock:'+o.id);
    const a=Market.items(s);
    if(i%4===0)clear(s);else Sim.buy(s,'refresh');
    checkCards(a,Market.items(s));
  }
});
test('接近满级时，隔批回来的天赋不能挤出第七件货物',()=>{
  // 一类商品暂时没有新货时可能多抽特殊道具。保留其中三个再等天赋回池。
  const s=create(93);
  for(const id of Object.keys(Rogue.skill))s.rogue.levels[id]=3;
  s.rogue.levels.triple=2;
  let list=clear(s);
  assert(list.some(o=>o.id==='triple'));
  list=clear(s);
  assert(!list.some(o=>o.kind==='skill'));
  const specials=list.filter(o=>o.kind==='special');
  assert.equal(specials.length,3);
  for(const o of list.filter(o=>o.kind!=='growth'))Sim.buy(s,'lock:'+o.id);
  const old=Market.items(s);
  checkCards(old,clear(s));
  Sim.buy(s,'lock:'+specials[0].id);
  const fresh=clear(s);
  assert.equal(fresh.length,6);assert(fresh.some(o=>o.id==='triple'&&o.price===540));
});
test('零价或无效报价不可交易，经验升级三选一不扣钱、不改任何一格库存',()=>{
  const s=create();
  clear(s);
  s.player.money=10000;
  for(const o of s.market.offers){
    const current=o.price;
    for(const value of [0,-1,NaN,Infinity]){
      o.price=value;
      assert.equal(Sim.buy(s,o.id),'当前无法购买');
      assert(!o.sold);
    }
    o.price=current;
  }
  assert.equal(s.player.money,10000);
  assert(Sim.closeShop(s));Sim.step(s,{},3);
  const saved=JSON.stringify(s.market.offers);
  s.xpOrbs.push({x:s.player.x,y:s.player.y,amount:160,age:1});
  Sim.step(s,{},1/60);
  for(const kind of ['growth','skill','special']){
    const card=s.xp.choices.find(o=>o.kind===kind);
    assert(card&&Sim.claim(s,card.id));
    assert.equal(s.player.money,10000);
    assert.equal(JSON.stringify(s.market.offers),saved);
  }
});
