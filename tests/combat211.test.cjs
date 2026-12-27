'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const S=require('./pressure17.cjs').load();
const tick=(s,t=1/60,i={})=>S.step(s,i,t);
function scene(kind,id,gap){
  const s=S.create('bio','dock',12,'attack',17,'normal'),p=s.player;
  S.buy(s,'rifle');tick(s,10);
  assert(!p.team);
  const a=s.actors.find(b=>b.team===2);
  for(const b of s.actors)b.dead=b!==a;
  Object.assign(p,{x:2.5,y:11.5,a:0});
  Object.assign(a,{kind,x:p.x+gap,y:p.y,a:Math.PI,think:0,cd:0,protectedUntil:0,
    hp:kind==='mother'?2000:1000,maxHp:kind==='mother'?2000:1000,flash:0,
    mutation:{id,until:0,readyAt:0}});
  return {s,a,p};
}
for(const [kind,add] of [['zombie',100],['mother',200]]){
  test(kind+' 连续三次普通枪倒地叠加最大生命，终结不增加，重新感染从基础值开始',()=>{
    const {s,p,a}=scene(kind,'guard',2);
    const start=a.maxHp;
    a.mutation.readyAt=100;
    for(let i=1;i<=3;i++){
      Object.assign(a,{x:p.x+2,y:p.y,cd:10,hp:1});
      p.cd=0;p.pitch=S.aimAt(s,a,'body');
      tick(s,1/60,{fire:true});
      assert(a.dead&&a.reviveAt>0);
      const ready=a.mutation.readyAt;
      tick(s,3.98); assert(a.dead);
      tick(s,.02); assert(!a.dead);
      assert.equal(a.maxHp,start+i*add);
      assert.equal(a.hp,a.maxHp);
      assert.equal(a.mutation.readyAt,ready);
    }
    const total=a.maxHp;
    Object.assign(a,{x:p.x+1,y:p.y,hp:1,cd:10});
    p.pitch=S.aimAt(s,a,'body');
    tick(s,1/60,{switchTo:'knife',fire:true});
    assert(a.dead&&!a.reviveAt);assert.equal(a.maxHp,total);
    tick(s,4);assert.equal(s.phase,'buy');
    tick(s,10);
    assert(s.units.filter(u=>u.kind==='mother').every(u=>u.maxHp===2000));
  });
  for(const id of ['sprint','guard']){
    test(kind+' 主动贴近静止未开火玩家使用 '+id+'，爪击冷却不阻止技能',()=>{
      const {s,a}=scene(kind,id,1.32);
      a.cd=.34;
      tick(s);
      assert(S.mutationState(s,a).active);
      const next=a.mutation.readyAt;
      tick(s,.04);assert.equal(a.mutation.readyAt,next);
    });
    test(kind+' '+id+' 不在隔墙、单纯听到目标或冷却未结束时释放',()=>{
      const {s,a,p}=scene(kind,id,3);
      s.map={...s.map,grid:s.map.grid.map(row=>row.slice())};
      s.map.grid[11][4]=1;s.fields.clear();
      p.loud=1;tick(s,.1);
      assert(!S.mutationState(s,a).active);
      s.map.grid[11][4]=0;a.think=0;s.fields.clear();
      a.mutation.readyAt=s.time+.15;
      tick(s,.1);assert(!S.mutationState(s,a).active);
      tick(s,.1);assert(S.mutationState(s,a).active);
    });
  }
}
test('重机枪首购只有三匣备弹，付费补给、切枪与轻机枪互不影响',()=>{
  for(const mode of ['survival','bomb','bio']){
    const s=S.create(mode,mode==='bomb'?'mill':'dock',mode==='bio'?12:5,'attack',17,'normal');
    const p=s.player;
    s.phase='buy';s.timer=10;p.money=9000;
    S.buy(s,'hmg');assert.deepEqual([p.weapon,p.ammo,p.reserve],['hmg',100,300]);
    p.ammo=26;p.reserve=201;
    S.buy(s,'mg');assert.deepEqual([p.ammo,p.reserve],[60,240]);
    S.buy(s,'hmg');assert.deepEqual([p.ammo,p.reserve],[26,201]);
    if(mode==='survival'){
      S.buy(s,'ammo');assert.deepEqual([p.ammo,p.reserve],[100,601]);
      S.buy(s,'ammo');assert.equal(p.reserve,1001);
    }
  }
});
test('爆破幸存者下轮重机枪免费补至 300，不截断已保留的额外弹药',()=>{
  for(const n of [1,455]){
    const s=S.create('bomb','mill',5,'attack',18,'normal'),p=s.player;
    p.money=9000;S.buy(s,'hmg');p.reserve=n;p.ammo=1;
    s.phase='between';s.timer=1/60;tick(s);
    assert.equal(s.phase,'buy');
    assert.deepEqual([p.weapon,p.ammo,p.reserve],['hmg',100,Math.max(300,n)]);
  }
});
