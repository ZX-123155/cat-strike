// 不参加日常产品构建。用相同序列复核旧版的免费报价、追踪补货及 1.9 极长局轮换。
// node tests/rotation19.cjs [--compare]，对比需要本地有 1.8.0 的提交。
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {compileFunction}=require('node:vm');
const game={};
for(const file of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  const filename=resolve(__dirname,'../game',file+'.js');
  compileFunction(readFileSync(filename,'utf8'),['window'],{filename})(game);
}
const {Sim,Market,Rogue,Engineer,Gadgets}=game;
const make=(S,seed)=>require('./fixture20.cjs').deploy(S.create('survival','dock',5,'attack',seed,'normal'));
function enter(S,s){
  if(s.phase==='buy'){
    assert(S.closeShop(s));
    S.step(s,{},3);
  }
  require('./fixture20.cjs').deploy(s);
  for(const a of s.actors)a.dead=true;
  S.step(s,{},1/60);
  assert.equal(s.phase,'buy');
}
function sixWaves(S){
  const counts={checks:0,repeatedBatches:0,repeatedItems:0,zeroPrice:0};
  for(let seed=1;seed<=36;seed++){
    const s=make(S,seed);
    let previous=[];
    for(let wave=1;wave<=6;wave++){
      enter(S,s);
      const offers=s.market.offers;
      const shared=offers.filter(o=>previous.includes(o.id)).length;
      if(previous.length)counts.checks++;
      counts.repeatedBatches+=+(shared>0);
      counts.repeatedItems+=shared;
      counts.zeroPrice+=offers.filter(o=>o.price===0).length;
      previous=offers.map(o=>o.id);
    }
  }
  return counts;
}
let step=14907210;
function random(){
  step=(Math.imul(step,1664525)+1013904223)>>>0;
  return step/4294967296;
}
function deplete(s){
  // 人为构造接近耗尽的商品池，仍然通过 Sim.buy、关店和结算刷新。
  for(const id of Object.keys(s.growth.levels))s.growth.levels[id]=random()>.08?10:9;
  for(const id of Object.keys(Rogue.skill).concat(Object.keys(Rogue.round)))s.rogue.levels[id]=random()>.013?3:2;
  for(const o of Engineer.items(s))if(o.cap)s.eng.levels[o.id]=random()>.13?o.cap:o.cap-1;
  for(const id of Gadgets.ids)s.gadgets.levels[id]=+(random()>.003);
}
function churn(){
  let batches=0,buys=0,locks=0;
  for(let seed=1;seed<=150;seed++){
    const s=make(Sim,seed);
    if(seed%5!==3)deplete(s);
    enter(Sim,s);
    s.player.money=1e8;
    for(let j=1;j<=26;j++){
      for(const o of Market.items(s)){
        const t=random();
        if(t<.28)Sim.buy(s,'lock:'+o.id);
        if(t>.69&&!o.disabled){
          const before=s.player.money;
          Sim.buy(s,o.id);
          // 一次补给可能刚好补满下件商品所需的生命或护甲。
          const row=Market.items(s).find(item=>item.id===o.id);
          assert.equal(before-s.player.money,row.sold?o.price:0);
          assert(row.sold||row.disabled);
          if(row.sold)buys++;
        }
      }
      const previous=Market.items(s);
      if(j%2)Sim.buy(s,'refresh');
      else enter(Sim,s);
      const next=Market.items(s);
      assert.equal(next.length,6);
      assert.equal(new Set(next.map(o=>o.id)).size,6);
      for(const [i,o] of next.entries()){
        assert(Number.isSafeInteger(o.price)&&o.price>0);
        if(previous[i].locked){
          assert(o.locked&&o.id===previous[i].id&&o.price===previous[i].price);
          locks++;
        }else assert(!o.locked&&!previous.some(t=>t.id===o.id),'重复商品 '+o.id+'，种子 '+seed+'，批次 '+j);
      }
      batches++;
    }
  }
  return {batches,buys,locks};
}
const current=sixWaves(Sim);
if(process.argv.includes('--compare'))console.table({'1.8':sixWaves(require('./formation19.cjs').before()),'1.9':current});
else console.log(current);
assert.deepEqual(current,{checks:180,repeatedBatches:0,repeatedItems:0,zeroPrice:0});
console.log(churn());
