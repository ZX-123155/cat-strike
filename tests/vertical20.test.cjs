// 真实地图、初始手枪，不把楼梯铺平，也不另造掩体。
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./squad13.cjs').load();
function fire(map,from,to,zone){
  const s=S.create('survival',map,5,'attack',321,'normal'),p=s.player,a=s.arrivals.shift();
  s.arrivals=[];s.actors=[a];s.units=[p,a];s.alive=[1,1];
  Object.assign(p,{x:from[0]+.5,y:from[1]+.5,a:Math.atan2(to[1]-from[1],to[0]-from[0])});
  Object.assign(a,{x:to[0]+.5,y:to[1]+.5,kind:'grunt',cd:90,hp:2000,maxHp:2000});
  for(const unit of [p,a])assert.equal(s.map.grid[unit.y|0][unit.x|0],0);
  p.pitch=S.aimAt(s,a,zone);
  const ready=S.target(s);
  S.step(s,{fire:true,aim:true},1/60);
  assert.equal(ready===a,p.lastShot.id===a.id);
  assert.equal(a.hp<2000,p.lastShot.zone===zone);
  return p.lastShot.zone;
}
for(const [map,low,high,body] of [['school',[17,14],[17,7],false],['tower',[6,15],[12,15],true],['tower',[6,15],[13,15],false]]){
  test(map+' 上下层互射，核对站位 '+high+' 处楼梯对身体和脚的遮挡',()=>{
    for(const [from,to] of [[low,high],[high,low]]){
      assert.equal(fire(map,from,to,'head'),'head');
      assert.equal(fire(map,from,to,'body'),body?'body':'');
      // 大楼上口前缘可向下瞄到脚，后退一格则重新被楼板遮挡。
      assert.equal(fire(map,from,to,'feet'),body&&from===high?'feet':'');
    }
  });
}
test('学校课桌能露出头顶，黑板墙后全身被挡',()=>{
  const shot=(x,y,xx,z)=>fire('school',[x,y],[xx,y],z);
  assert.equal(shot(1,14,7,'head'),'head');
  assert.equal(shot(1,14,7,'body'),'');
  assert.equal(shot(1,14,7,'feet'),'');
  for(const z of ['head','body','feet'])assert.equal(shot(3,16,14,z),'');
});
