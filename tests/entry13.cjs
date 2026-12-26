// 固定开局和站位，仅观察刷兵距离与前几秒伤害。满血无甲、静止、不开火。
// node tests/entry13.cjs
'use strict';
const assert=require('node:assert/strict');
global.window={};
for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])require('../game/'+name+'.js');
const {Sim}=window;
const maps=['dock','town','pine','market','reef','park'];
function sample(level,wave,map,index){
  const seed=Math.imul(index+1244,1597334677)>>>0;
  const s=Sim.create('survival',map,5,'attack',seed,level),p=s.player;
  if(wave>1){
    // 只构造上波结束位置，下一波由正常关店倒数触发。
    s.wave=wave-1;
    for(const a of s.actors) a.dead=true;
    Sim.step(s,{},1/60);
    if(index>5) Object.assign(p,s.cells[index*41%s.cells.length]);
    assert.ok(Sim.closeShop(s));
    Sim.step(s,{},3);
  }
  assert.equal(s.wave,wave);
  assert.equal(p.hp,100);
  assert.equal(p.armor,0);
  const closest=Math.min(...s.actors.map(a=>Math.hypot(a.x-p.x,a.y-p.y)));
  assert.ok(closest>=(wave===1?5:6));
  Sim.step(s,{},2);
  const after2=100-p.hp;
  Sim.step(s,{},1);
  return {closest,after2,after3:100-p.hp};
}
const results=[];
for(const level of Object.keys(Sim.rules)) for(const wave of [1,2,5,15]){
  const rows=maps.flatMap(map=>Array.from({length:12},(_,i)=>sample(level,wave,map,i)));
  const median=key=>rows.map(r=>r[key]).sort((a,b)=>a-b)[Math.floor((rows.length-1)/2)];
  results.push({level,wave,samples:rows.length,minGap:+Math.min(...rows.map(r=>r.closest)).toFixed(2),
    lost2s:median('after2'),lost3s:median('after3')});
}
console.table(results);
