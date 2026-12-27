// 真实 Sim.step。仅布置地形、站位与受击条件，检验行为结果。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {arena,frame,load}=require('./squad13.cjs');
const {sample}=require('./ai18.cjs');
const S=load();
require('./fixture20.cjs').fullRoster(S);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test('射手命中和射失曳光使用同一枪，射线停在目标或墙前，不跟踪移动目标',()=>{
  for(const mode of ['survival','bomb','bio']){
    const {s,p,a,step}=arena(S,mode);
    const events=new Set();
    for(let i=0;i<900&&events.size<2;i++){
      const before=p.hp,trace=a.tracer;
      step();
      if(!a.tracer||trace===a.tracer)continue;
      events.add(a.tracer.hit);
      assert.equal(a.tracer.hit,p.hp<before);
      assert.equal(a.tracer.id,p.id);
      assert.equal(a.tracer.time,s.aiTime);
      assert(S.visible(s.map,a,a.tracer));
      if(a.tracer.hit)assert.equal(gap(a.tracer,p),0);
      else assert(gap(a.tracer,p)>.5);
      const shot={...a.tracer};
      step(frame,{right:1});
      assert.deepEqual(a.tracer,shot);
    }
    assert.equal(events.size,2,mode);
  }
});

test('炮塔挡住来弹时，曳光停在枪线和塔身的首个交点',()=>{
  const {s,p,a,step}=arena(S,'survival');
  const tower={kind:'medic',x:9.5,y:10.5,radius:.2,hp:36,maxHp:36,cd:10,shot:0,flash:0};
  s.eng.active=true;
  s.eng.towers.push(tower);
  s.seed=0;
  step();
  assert(a.tracer.hit&&tower.hp<tower.maxHp);
  assert.equal(p.hp,p.maxHp);
  assert(Math.abs(a.tracer.x-(tower.x-tower.radius))<1e-6);
  assert.equal(a.tracer.y,tower.y);
});

test('中等三模式都能靠横移降低被击中概率，困难爆破仍擅长打固定靶',()=>{
  for(const mode of ['survival','bomb','bio']){
    const still=sample(S,mode,'normal',16),strafe=sample(S,mode,'normal',16,true);
    assert(still.accuracy<.62 && still.accuracy>.32,JSON.stringify(still));
    assert(strafe.accuracy<still.accuracy-.035,JSON.stringify({still,strafe}));
    if(mode==='bomb'){
      const hard=sample(S,mode,'hard',16);
      assert(hard.accuracy>still.accuracy+.1 && hard.accuracy<.8);
      assert(hard.headPerShot<.3 && still.headPerShot<.15);
    }
  }
});

test('受压残血步兵退入真实掩体，遮挡停火，重新露身时改变射角',()=>{
  const {s,p,a,step,block}=arena(S,'survival');
  p.x=13.5;
  block(9,11);
  Object.assign(a,{hp:a.maxHp*.4,cd:.9});
  const original={x:a.x,y:a.y};
  step(frame,{turn:Math.PI,tilt:S.aimAt(s,a,'body'),fire:true});
  assert(a.hp>0&&a.flash>0&&a.peek);
  const {exit}=a.peek;
  assert(gap(exit,original)>.4);
  let hidden=0,returned=0;
  for(let i=0;i<180;i++){
    const shots=a.roundsFired,x=a.x,y=a.y;
    step();
    assert(gap(a,{x,y})<.04);
    assert.equal(s.map.grid[Math.floor(a.y)][Math.floor(a.x)],0);
    if(!S.visible(s.map,a,p)){hidden++;assert.equal(shots,a.roundsFired);}
    else if(hidden&&a.roundsFired>shots)returned++;
  }
  assert(hidden>=6&&returned>0,JSON.stringify({hidden,returned}));
});

test('受伤队友在墙后，医疗兵会绕行到治疗距离，之前无法隔墙治疗',()=>{
  const {s,p,a,squad,step,block}=arena(S,'survival',2);
  const patient=squad[1];
  Object.assign(a,{kind:'medic'});
  Object.assign(patient,{x:13.5,kind:'sniper',hp:1,cd:100});
  p.x=17.5;
  block(11,10);
  assert(!S.visible(s.map,a,patient));
  for(let i=0;i<420&&patient.hp===1;i++){
    if(!S.visible(s.map,a,patient))assert.equal(a.healTarget,null);
    step();
  }
  assert.equal(a.healTarget,patient.id);
  assert(patient.hp>1&&gap(a,patient)<=5&&S.visible(s.map,a,patient));
  assert(Math.abs(a.y-10.5)>.3);
});

test('侧翼按目击的扫射方向改道，实际穿越枪线的帧数减少',()=>{
  const run=loud=>{
    const {p,squad,step}=arena(S,'survival',3);
    Object.assign(p,{x:19.5,a:Math.PI+.8,loud});
    squad.forEach((b,i)=>Object.assign(b,{cd:50,y:10.5+[0,-1,1][i]}));
    const flank=squad[1],dx=Math.cos(p.a),dy=Math.sin(p.a);
    let exposure=0;
    for(let i=0;i<900 && gap(flank,p)>3.5;i++){
      step();
      const u=flank.x-p.x,v=flank.y-p.y,front=u*dx+v*dy;
      if(front>0&&Math.abs(v*dx-u*dy)<.72+front*.31)exposure++;
    }
    assert(gap(flank,p)<=3.5);
    return exposure;
  };
  assert(run(1.2)<run(0)*.75);
});

test('自爆兵点火后同伴主动撤出爆圈，离爆心过近的仍会吃到友伤',()=>{
  const {p,a,squad,step}=arena(S,'survival',3);
  const [,near,far]=squad;
  Object.assign(a,{kind:'bomber',damage:60});
  Object.assign(near,{x:7.5,y:11.5,cd:30});
  Object.assign(far,{x:7.5,y:13,cd:30});
  p.x=8.5;
  step(.9);
  assert(a.dead&&near.hp<near.maxHp);
  assert(gap(far,a)>3.25);
  assert.equal(far.hp,far.maxHp);
});

test('安拆时两翼分站交互圈外，中路接替阵亡操作员',()=>{
  const {s,p,squad,step}=arena(S,'bomb',4);
  const [first,left,right,backup]=squad;
  p.x=16.5;
  s.bomb={x:8.5,y:10.5,name:'A'};
  s.timer=30;
  Object.assign(first,s.bomb);
  Object.assign(left,{x:7.5,y:9});
  Object.assign(right,{x:7.5,y:12});
  Object.assign(backup,{x:7.5,y:10.5});
  step(2);
  assert.equal(s.operator,first.id);
  assert(first.roundsFired===0&&s.progress>.4);
  for(const b of [left,right]){
    assert.equal(b.screen.operator,first.id);
    assert(gap(b,s.bomb)>1.65&&S.visible(s.map,b,s.bomb));
  }
  assert(gap(left,right)>1.2);
  first.dead=true;
  step(.25);
  assert.equal(s.operator,backup.id);
  assert(s.progress>0&&s.progress<.1);
});

function remoteSite(n) {
  const {s,p,squad,step,block}=arena(S,'bomb',4);
  s.attack=1;
  s.timer=171;
  s.route=0;
  s.map.sites=[{x:13.5,y:7.5,name:'A'},{x:13.5,y:16.5,name:'B'}];
  const wing=squad[3];
  squad.forEach((b,i)=>Object.assign(b,{x:11.5,y:[6.5,9.5,7.5,16.5][i],site:b===wing?1:0,cd:10}));
  Object.assign(p,{x:13.5,y:6.5});
  if(n===2)Object.assign(s.actors.find(b=>b.dead),{dead:false,x:13.5,y:9.5,cd:10});
  for(let x=6;x<19;x++)block(x,12);
  step(.3);
  return {s,squad};
}

test('远点有侦察员时，识别主路两个不同的守卫才转点，单人多次报点不会误判',()=>{
  const one=remoteSite(1),two=remoteSite(2);
  assert.equal(one.s.route,0);
  assert.equal(two.s.route,1);
  assert(two.squad.every(b=>b.site===1));
  assert.equal(two.s.redirected,two.s.round);
});

test('感染者看见成对人类和落单人类时会先追落单的人，隔墙同伴不计入保护',()=>{
  for(const hidden of [false,true]){
    const {s,p,a,step,block}=arena(S,'bio');
    Object.assign(a,{team:2,kind:'mother',cd:1});
    Object.assign(p,{x:12.5,team:0,kind:'human'});
    const [buddy,lone]=s.actors.filter(x=>x.dead);
    Object.assign(buddy,{team:0,dead:false,x:12.5,y:12.5,cd:2});
    Object.assign(lone,{team:0,dead:false,x:7.5,y:16,cd:2});
    if(hidden)block(12,11);
    step();
    assert.equal(s.units[a.target],hidden?p:lone);
  }
});

test('两只感染者左右夹击时，人类向开放的侧方撤退',()=>{
  const {s,p,a,step}=arena(S,'bio');
  p.x=9.5;
  const other=s.actors.find(b=>b.dead);
  Object.assign(other,{x:5.3,y:10.5,kind:'zombie',team:2,dead:false,cd:10});
  step(.28);
  assert(Math.abs(a.y-10.5)>.32);
  assert.equal(a.team,0);
});
