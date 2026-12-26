// node tests/stress16.cjs
// 波一清场和资金单独预置。正式购买全部强化、天赋、弹头和特殊道具，随后正常作战至第 35 波。
// 此脚本只检测满配联动和跨波回收，难度及经济使用 balance16.cjs 评估。
'use strict';
const assert=require('node:assert/strict');
const {track}=require('./balance.cjs');
global.window={};
for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  require('../game/'+name+'.js');
}
const {Sim:S,Market:M,Gadgets:D,Engineer:E,Rogue:R}=window;
function fillShop(s){
  for(const a of s.actors){a.dead=true;a.hp=0;}
  S.step(s,{},1/60);
  assert.equal(s.phase,'buy');
  s.player.money=1e9;
  const full=()=>Object.values(s.growth.levels).every(n=>n===10)&&
    D.ids.every(id=>s.gadgets.levels[id])&&E.items(s).every(it=>it.level>=(it.cap||9))&&
    [...Object.keys(R.skill),...Object.keys(R.round)].every(id=>s.rogue.levels[id]===3);
  let draws=0;
  while(draws<800&&!full()){
    const items=M.items(s);
    assert.equal(new Set(items.map(o=>o.id)).size,6);
    for(const o of items){
      if(o.cap?o.id!==o.icon:o.level>=9)continue;
      S.buy(s,o.id);
      assert(M.items(s).find(r=>r.id===o.id).sold,o.id);
    }
    S.buy(s,'refresh');
    draws++;
  }
  assert(full(),'有限池未满');
  for(const id of ['smg','mg','hmg','sniper','shorty','sheriff','frenzy','pistol','rifle'])S.buy(s,id);
  for(const id of ['equip:triple','equip:bounce','lead:gunKit'])S.buy(s,id);
  return draws;
}
function trial(map){
  const s=S.create('survival',map,5,'attack',21,'impossible'),p=s.player;
  const draws=fillShop(s);
  let peak=0,first=0;
  const bosses=new Set();
  for(let n=2;n<=35;n++){
    assert.equal(s.phase,'buy');
    assert(!s.eng.active&&!s.eng.towers.length&&!s.gadgets.run&&!s.evolution.run);
    const offers=M.items(s);
    assert.equal(offers.length,6);
    assert.equal(new Set(offers.map(o=>o.id)).size,6);
    S.buy(s,'armor');S.buy(s,'ammo');S.buy(s,['hmg','mg','rifle','smg'][n%4]);
    assert(S.closeShop(s));S.step(s,{},3);
    assert.equal(s.wave,n);
    if(n%5===0)bosses.add(s.actors[0].bossId);
    for(let i=0;i<900&&s.phase==='fight';i++){
      const {nearest,turn,tilt,fire}=track(S,s,'head',.21,.3),near=Number.isFinite(nearest);
      S.step(s,{turn,tilt,fire,jump:i%22===0,right:nearest<4?(i%30<15?.25:-.25):0,
        reload:!near&&p.ammo<4,aim:near&&nearest>=4&&Math.abs(turn)<.1},.1);
      peak=Math.max(peak,s.effects.length);
      for(const a of s.units)assert([a.x,a.y,a.hp,a.maxHp].every(Number.isFinite)&&a.hp<=a.maxHp);
      for(const e of s.effects)assert([e.life,e.x,e.y].every(Number.isFinite),e.kind);
      assert(p.ammo>=0&&p.reserve>=0&&p.money>=0);
    }
    if(s.phase==='end')break;
    assert.equal(s.phase,'buy',map+' 第 '+n+' 波超时');
    if(Object.keys(s.evolution.owned).length&&!first)first=n;
  }
  assert(!s.eng.active&&!s.eng.towers.length&&!s.gadgets.run&&!s.evolution.run);
  assert.equal(first,5);
  return {map,draws,peak,kills:p.kills,owned:Object.keys(s.evolution.owned).length,
    bosses:bosses.size,phase:s.phase,wave:s.wave,hp:p.hp,items:Object.keys(s.gadgets.procs).length};
}
const results=['dock','town','pine','market','reef','park'].map(trial);
console.table(results);
assert(results.some(r=>r.owned===10&&r.bosses===6),'缺少同局进化全部武器的样本');
assert(results.every(r=>r.wave>=10&&r.items>0),'未覆盖多次首领战与道具触发');
