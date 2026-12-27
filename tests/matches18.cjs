// 完整对局耐久检查。玩家留在出生点，无输入，不跳回合、不改生命或比分。
'use strict';
const assert=require('node:assert/strict');
global.window={};
for(const mod of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  require('../game/'+mod+'.js');
}
const {Sim}=window;
for(const [mode,map,size,side,seed] of [
  ['bio','dock',7,'attack',11],['bio','reef',12,'attack',17],['bio','park',18,'attack',741],
  ['bomb','mill',5,'attack',35],['bomb','sugar',10,'defend',37],['bomb','rail',20,'attack',40]
]){
  const s=Sim.create(mode,map,size,side,seed,'normal');
  let prev=[0,0],starts=0,round=0,downs=0;
  const waiting=new Set();
  for(let n=0;s.phase!=='end'&&n<120000;n++){
    if(s.phase==='buy'&&s.round!==round){
      assert.equal(s.round,prev[0]+prev[1]+1);
      assert(s.units.every(a=>!a.dead&&!a.reviveAt));
      round=s.round;
      starts++;
    }
    Sim.step(s,{},.1);
    assert(Number.isFinite(s.time)&&s.timer>=0);
    if(mode==='bio'){
      if(s.phase==='fight')assert(s.timer<=180);
      for(const a of s.units){
        if(a.reviveAt){
          assert(a.dead&&a.team===2);
          if(!waiting.has(a))downs++;
          waiting.add(a);
        }else waiting.delete(a);
      }
    }
    if(s.score[0]!==prev[0]||s.score[1]!==prev[1]){
      assert.deepEqual(s.score.map((v,i)=>v-prev[i]).sort(),[0,1]);
      assert.equal(s.phase,Math.max(...s.score)===12?'end':'between');
      prev=s.score.slice();
    }
  }
  assert.equal(s.phase,'end');
  assert.equal(Math.max(...s.score),12);
  assert.equal(starts,s.score[0]+s.score[1]);
  assert.equal(s.round,starts);
  if(mode==='bio')assert(downs>0);
  Sim.step(s,{},10);
  assert.deepEqual(s.score,prev);
  console.log(mode,map,size,side,starts+' 回合',s.score.join(' 比 '),mode==='bio'?'可复活倒地 '+downs+' 次':'');
}
