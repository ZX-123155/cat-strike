// 固定种子与双方装备，防止后续调参把站桩扫射、遮蔽、换位和瞄头点射调成同一种结果。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {load,duel,line}=require('./pressure17.cjs');
const S=load();
require('./fixture20.cjs').fullRoster(S);

test('中远距离视线丢失会清锁，重新看到后仍有转向窗口，扫射时侧移躲避',()=>{
  for(const tier of ['normal','hard','impossible']){
    const {s,p,a}=line(S,tier,52);
    S.step(s,{},.06);
    const initial=a.readyAt;
    const y=Math.floor(a.y);s.map.grid[y][9]=1;
    S.step(s,{},.55);
    assert.deepEqual([p.hp,p.armor,a.lockId,a.roundsFired],[100,50,null,0]);
    s.map.grid[y][9]=0;S.step(s,{},.06);
    assert.equal(a.lockId,p.id);
    assert(a.readyAt>initial&&a.readyAt>s.aiTime&&a.roundsFired===0);
    const start=a.y,now=s.aiTime;
    S.step(s,{fire:true},.5);
    assert(a.diveUntil>now&&Math.abs(start-a.y)>.24&&a.roundsFired>=2,tier);
    assert.equal(s.map.grid[Math.floor(a.y)][Math.floor(a.x)],0);
  }
});

test('中等机枪能对抗，困难更早开火且能压住机枪，困难步枪点头仍有反击机会',()=>{
  const sample=(tier,style)=>{
    const all=Array.from({length:192},(_,i)=>duel(S,tier,199+i,style,6+i%4));
    assert(all.every(g=>g.won!==g.dead&&g.first>0));
    return {won:all.filter(g=>g.won).length/all.length,first:all.reduce((v,g)=>v+g.first,0)/all.length};
  };
  const normal=sample('normal','spray'),hard=sample('hard','spray'),heavy=sample('hard','heavy');
  const head=sample('hard','head'),max=sample('impossible','spray');
  assert(normal.won>=.25&&normal.won<=.85,JSON.stringify(normal));
  assert(hard.won<.28&&heavy.won<.5&&head.won>2/3&&max.won<.25);
  assert(normal.first>hard.first&&hard.first>max.first);
});
