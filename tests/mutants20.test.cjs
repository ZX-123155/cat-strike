'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const S=require('./pressure17.cjs').load();
const frame=1/60;
const tick=(s,n=frame,i={})=>S.step(s,i,n);
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' / '+b);
const game=(size,seed=11,level='normal')=>S.create('bio','dock',size,'attack',seed,level);
const mothers=s=>s.units.filter(a=>a.kind==='mother');
function start(size=12,seed=11){
  const s=game(size,seed);
  tick(s,10);
  return s;
}
function solo(s){
  const other=s.actors.find(a=>a.team!==s.player.team);
  for(const a of s.actors){
    a.dead=a!==other;
    a.cd=100;
  }
  Object.assign(other,{x:s.player.x+6,y:s.player.y,a:Math.PI});
  return other;
}
test('房间人数包含本人，非法参数回到 12。备战 10 秒可购可移动，揭晓不产生击杀播报',()=>{
  for(const size of [undefined,0,5,7,10,12,18,20,7.5,'7',null,NaN,Infinity,{},[18]]){
    const expected=size===7||size===18?size:12;
    const n={7:1,12:2,18:3}[expected], s=game(size), p=s.player;
    assert.deepEqual([s.size,s.units.length,s.actors.length,s.motherCount],[expected,expected,expected-1,n]);
    assert.equal(new Set(s.units.map(a=>a.x+','+a.y)).size,expected);
    assert.deepEqual(s.alive,[expected,0]);
    assert(s.units.every(a=>!a.mutation && a.kind==='human'));
    assert.equal(S.mutationState(s),null);
    assert(!S.chooseMutation(s,'guard')&&!S.activateMutation(s));
    S.buy(s,'rifle');S.buy(s,'armor');
    assert.deepEqual([p.money,p.weapon,p.armor],[3500,'rifle',50]);
    const x=p.x;
    tick(s,.25,{fire:true,forward:1});
    assert(p.x>x&&p.ammo===30);
    tick(s,9.75-frame,{fire:true});
    assert(s.phase==='buy'&&S.canBuy(s)&&!mothers(s).length);
    tick(s,frame,{fire:true});
    assert(s.phase==='fight'&&!S.canBuy(s));
    assert.equal(s.timer,180);
    assert.equal(s.buff,1);
    assert.deepEqual(s.alive,[expected-n,n]);
    assert.equal(new Set(mothers(s).map(a=>a.id)).size,n);
    assert(mothers(s).every(a=>a.hp===2000&&a.maxHp===2000&&a.weapon==='claw'&&!a.armor));
    assert.equal(s.feed.length,0);
  }
  assert.equal(S.create('bomb','mill',7,'attack',11).size,5);
});
test('多轮无放回抽取覆盖所有座位，难度与上轮 AI 随机消耗不会改变下一轮身份',()=>{
  for(const size of [7,12,18]){
    const seen=new Set();
    for(let i=0;i<160;i++){
      const s=game(size,i);
      s.timer=frame;
      tick(s);
      for(const a of mothers(s))seen.add(a.id);
      assert.equal(mothers(s).length,S.bioRooms[size]);
    }
    assert.equal(seen.size,size);
    const easy=game(size,2026,'easy'),hard=game(size,2026,'hard');
    const identities=[];
    for(let k=0;k<5;k++){
      for(const s of [easy,hard])tick(s,10);
      const seats=s=>s.units.map((a,i)=>a.kind==='mother'?i:-1).filter(i=>i>=0);
      assert.deepEqual(seats(easy),seats(hard));
      identities.push(seats(easy).join(','));
      tick(hard,.8);
      for(const s of [easy,hard]){
        s.timer=frame;tick(s);
        assert(s.units.every(a=>!a.mutation));
        tick(s,4);
        assert.equal(s.phase,'buy');
      }
    }
    assert(new Set(identities).size>1);
  }
});
test('母体选一次，选中不会自动消耗。疾跑保持压制倍率，边界帧恢复，重复输入不刷新冷却',()=>{
  const s=start(), p=s.player;
  solo(s);
  assert.equal(p.kind,'mother');
  assert(S.mutationState(s).choose);
  assert(!S.activateMutation(s));
  for(const id of [false,'constructor','shield','blade',null])assert(!S.chooseMutation(s,id));
  assert(S.chooseMutation(s,'sprint'));
  assert(!S.chooseMutation(s,'guard')&&!S.awaken(s,'blade'));
  const ready=S.mutationState(s);
  assert(!ready.active&&!ready.wait);
  const x=p.x;
  tick(s,frame,{hero:true,forward:1});
  near(p.x-x,frame*.7*S.weapons.claw.speed*(1+ready.power/100));
  const until=p.mutation.until, cooldown=p.mutation.readyAt;
  Object.assign(p,{suppression:.36,stacks:3});
  const u=p.x;
  tick(s,frame,{hero:true,forward:1});
  near(p.x-u,frame*.7*S.weapons.claw.speed*(1+ready.power/100)*.4);
  assert.equal(p.mutation.readyAt,cooldown);
  assert(!S.activateMutation(s));
  tick(s,until-s.time-frame);
  assert(S.mutationState(s).active);
  tick(s);
  assert(!S.mutationState(s).active&&S.mutationState(s).wait>0);
  tick(s,cooldown-s.time-frame);
  assert(!S.activateMutation(s));tick(s);
  assert(S.activateMutation(s));
});
test('普通感染两种技能都能随机抽到且不能改选，护甲抵挡不分配，母体版本效果更强',()=>{
  const found=new Set();
  for(let seed=0;seed<80&&found.size<2;seed++){
    const s=game(12,seed), p=s.player;
    S.buy(s,'armor');tick(s,10);
    if(p.team)continue;
    const a=mothers(s)[0];
    Object.assign(a,{x:p.x+.65,y:p.y,cd:0,think:0});
    tick(s);
    assert.equal(p.team,0);
    assert(!p.armor&&!p.mutation&&!s.feed.length);
    a.cd=0;
    tick(s);
    assert(p.kind==='zombie'&&p.hp===1000&&!s.canHero);
    const before=JSON.stringify(p.mutation), m=S.mutationState(s);
    assert.equal(JSON.stringify(p.mutation),before);
    assert(['sprint','guard'].includes(m.id));
    assert(!S.chooseMutation(s,'sprint')&&!S.awaken(s,'launcher'));
    const strong=S.mutations[m.id].mother;
    assert(strong.power>m.power&&strong.cooldown<m.cooldown&&strong.duration>m.duration);
    assert(S.activateMutation(s));
    found.add(m.id);
  }
  assert.equal(found.size,2);
});
test('只用可见人类决定母体技能，疾跑不隔墙盲开。护盾只在有枪线的受压时刻启动',()=>{
  for(const group of [false,true]){
    const s=game(7,11), p=s.player;
    // 先借同种子找到自然席位，再改变站位。身份依然由游戏自行揭晓。
    const index=start(7,11).units.findIndex(a=>a.kind==='mother');
    const a=s.units[index], friend=s.actors.find(b=>b!==a);
    Object.assign(a,{x:p.x+4,y:p.y});
    for(const b of s.actors)if(a!==b)Object.assign(b,{x:p.x+12,y:p.y});
    if(group)Object.assign(friend,{x:p.x+1.2,y:p.y});
    tick(s,10);
    assert.equal(a.mutation.id,group?'guard':'sprint');
    for(const b of s.actors)b.dead=a!==b;
    a.cd=0;
    if(group){
      tick(s);
      assert(!S.mutationState(s,a).active);
      a.protectedUntil=0;a.flash=0;tick(s);
      assert(!S.mutationState(s,a).active);
      p.pitch=S.aimAt(s,a,'body');
      tick(s,frame,{fire:true});
    }else{
      s.map={...s.map,grid:s.map.grid.map(row=>row.slice())};
      s.map.grid[Math.floor(p.y)][Math.floor(p.x)+2]=1;
      s.fields.clear();
      tick(s);
      assert(!S.mutationState(s,a).active);
      s.map.grid[Math.floor(p.y)][Math.floor(p.x)+2]=0;
      s.fields.clear();a.think=0;
      tick(s);
    }
    assert(S.mutationState(s,a).active);
  }
});
test('护盾与出生减伤只取较强项。普通子弹仍造成压制，近战仍能终结开盾母体',()=>{
  for(const protection of [false,true]){
    const s=game(12,17), p=s.player;
    S.buy(s,'rifle');tick(s,10);
    const a=solo(s);
    Object.assign(a,{x:p.x+3,y:p.y,protectedUntil:protection?s.time+1.5:0});
    Object.assign(a.mutation,{id:'guard',until:s.time+3,readyAt:s.time+16});
    p.pitch=S.aimAt(s,a,'body');
    tick(s,frame,{fire:true});
    assert.equal(a.stacks,1);
    const multiplier=protection?.35:1-S.mutations.guard.mother.power/100;
    assert.equal(a.maxHp-a.hp,Math.round(S.weapons.rifle.damage*multiplier));
    Object.assign(a,{x:p.x+1,y:p.y,hp:1});
    p.cd=0;
    tick(s,frame,{switchTo:'knife',fire:true});
    assert(a.dead&&!a.reviveAt);
    assert.equal(s.phase,'between');
    assert.deepEqual(s.score,[1,0]);
  }
});
test('技能中被普通枪击倒，4 秒后保留选择与原冷却，新回合清空所有技能',()=>{
  const s=start(7,17), p=s.player, human=solo(s);
  // 保留四名人类以隔离普通枪复活。残局里的人机已经会觉醒并终结母体。
  for(const a of s.actors.filter(a=>a!==human && !a.team).slice(0,3)) a.dead=false;
  human.cd=0;p.hp=1;
  assert(S.chooseMutation(s,'guard')&&S.activateMutation(s));
  const ready=p.mutation.readyAt;
  for(let i=0;i<160&&!p.dead;i++)tick(s);
  assert.equal(human.kind,'human');
  assert(p.dead&&p.reviveAt);
  near(p.reviveAt-s.time,4);
  assert.equal(S.mutationState(s),null);
  assert(!S.activateMutation(s)&&!p.mutation.until);
  human.cd=20;
  tick(s,4-frame);assert(p.dead);
  tick(s);
  assert(!p.dead&&p.hp===2200);
  assert.equal(p.mutation.id,'guard');
  assert.equal(p.mutation.readyAt,ready);
  assert(!S.mutationState(s).active&&!S.activateMutation(s));
  s.timer=frame;tick(s);
  assert.equal(s.phase,'between');
  assert(!p.mutation&&!S.activateMutation(s));
  tick(s,4);
  assert.equal(p.kind,'human');
  assert(!p.mutation&&!S.chooseMutation(s,'guard'));
});
test('生化按减员比例提升火力，大小房均在剩三人时允许觉醒，最后一人有明确上限',()=>{
  for(const size of [7,12,18]){
    const s=start(size,size===7?11:17);
    const humans=s.actors.filter(a=>!a.team);
    assert.equal(s.player.team,0);
    assert(humans.every(a=>a.armor===(size===7?0:50)));
    for(const a of s.actors)a.cd=100;
    let last=1;
    for(const a of humans){
      a.dead=true;tick(s);
      assert(s.buff>last);
      assert.equal(s.canHero,s.alive[0]<=3);
      last=s.buff;
    }
    assert.equal(s.alive[0],1);
    near(s.buff,{7:2.4,12:3,18:3.5}[size]);
    assert(S.awaken(s,'launcher'));
    assert.equal(s.player.hp,200);
  }
});
test('生化 AI 在近身且致命时补刀，播报小刀，母体被终结不再复活',()=>{
  const s=start(7,17),p=s.player,human=solo(s);
  Object.assign(p,{hp:1,protectedUntil:0});
  Object.assign(human,{x:p.x+1,think:0,cd:0});
  tick(s);
  assert.equal(s.feed[0].weapon,'knife');
  assert(p.dead&&!p.reviveAt);
  assert.equal(s.phase,'between');
  assert.deepEqual(s.score,[1,0]);
});
test('生化战斗完整走过 180 秒后仅结算一次，随后重新备战 10 秒',()=>{
  const s=start(7,17),h=solo(s);
  h.cd=200;
  tick(s,180-frame);
  assert.equal(s.phase,'fight');
  near(s.timer,frame);
  assert.deepEqual(s.score,[0,0]);
  tick(s);
  assert.equal(s.phase,'between');
  assert.deepEqual(s.score,[1,0]);
  near(s.time,190);
  tick(s,4);
  assert.equal(s.phase,'buy');
  assert.equal(s.timer,10);
  assert.deepEqual(s.score,[1,0]);
  assert.deepEqual(s.alive,[7,0]);
});
test('爆破与生存拒绝变异操作，普通英雄选择不串到生化技能',()=>{
  for(const mode of ['survival','bomb']){
    const s=S.create(mode,mode==='bomb'?'mill':'dock',5,'attack',17);
    assert(!S.chooseMutation(s,'guard'));
    assert(!S.activateMutation(s));
    assert.equal(S.mutationState(s),null);
    assert.equal(s.player.mutation,undefined);
  }
  const s=start(12,17);
  solo(s);tick(s);
  assert(s.canHero);
  assert(!S.chooseMutation(s,'sprint')&&!S.activateMutation(s));
  tick(s,frame,{hero:'blade'});
  assert.equal(s.player.kind,'hero');
  assert.equal(S.mutationState(s),null);
});
