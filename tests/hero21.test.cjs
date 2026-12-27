'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const S = require('./pressure17.cjs').load();
const tick = (s,n=1,i={}) => { for(let j=0;j<n;j++)S.step(s,i,1/60); };
const hold = (s,n) => tick(s,n,{fire:true});
function start(n,seed) {
  const s=S.create('bio','dock',n,'attack',seed,'normal');
  S.step(s,{},10);
  return s;
}
function loneBot(n,seed,gap=6) {
  const s=start(n,seed),p=s.player,h=s.actors.find(a=>!a.team);
  assert.equal(p.kind,'mother');
  Object.assign(p,{x:2.5,y:11.5,a:0,protectedUntil:0});
  for(const a of s.actors){a.dead=a!==h;a.cd=.15;}
  Object.assign(h,{x:p.x+gap,y:p.y,a:Math.PI});
  tick(s);
  assert.equal(h.kind,'hero');
  assert.equal(h.hp,200);
  return {s,p,h};
}
test('严格低于房间人数的 20% 时，人机同帧独立抽武器，不重复回满。玩家三人时可选',()=>{
  for(const [n,limit] of [[7,1],[12,2],[18,3]]){
    const weapons=new Set();
    let distinct=false;
    for(let seed=0;seed<24;seed++){
      const s=start(n,seed),p=s.player;
      if(p.team) continue;
      const f=s.actors.filter(a=>!a.team).slice(0,limit+1);
      for(const a of s.actors){a.cd=99;a.dead=!a.team && !f.includes(a);}
      tick(s);
      assert.equal(s.canHero,limit+2<=3);
      assert(f.every(a=>a.kind==='human'));
      assert.equal(p.kind,'human');
      assert.equal(S.awaken(s,'launcher'),limit+2<=3);
      p.dead=true;
      tick(s);
      assert.equal(s.alive[0],limit+1);
      assert(f.every(a=>a.kind==='human'));
      f.pop().dead=true;
      tick(s);
      assert.equal(s.alive[0],limit);
      assert(f.every(a=>a.kind==='hero' && a.hp===200 && a.weapon===a.heroWeapon));
      const ids=f.map(a=>a.weapon);
      ids.forEach(id=>weapons.add(id));
      if(new Set(ids).size>1)distinct=true;
      f[0].hp=12;
      tick(s,3);
      assert.deepEqual(f.map(a=>a.weapon),ids);
      assert.equal(f[0].hp,12);
    }
    assert.deepEqual([...weapons].sort(),['blade','launcher']);
    if(limit>1)assert(distinct);
  }
});
test('玩家与人机同为最后幸存者时，只给人机自动选武器',()=>{
  for(const n of [12,18]) {
    const s=start(n,17),p=s.player,bots=s.actors.filter(a=>!a.team).slice(0,n===12?1:2);
    assert(!p.team);
    for(const a of s.actors){a.dead=!a.team&&!bots.includes(a);a.cd=99;}
    tick(s);
    assert(s.canHero&&p.kind==='human'&&bots.every(a=>a.kind==='hero'));
    assert(S.awaken(s,'blade'));
    assert.equal(p.weapon,'blade');
  }
});
for(const [n,bladeSeed,gunSeed] of [[7,18,17],[12,3,5],[18,8,0]]){
  test(n+' 人房 · 人机重剑主动蓄力、穿透并压制玩家母体，终结记在本人',()=>{
    const {s,p,h}=loneBot(n,bladeSeed);
    assert.equal(h.heroWeapon,'blade');
    const front=s.actors.find(a=>a.dead);
    Object.assign(front,{x:4.75,y:p.y,kind:'zombie',team:2,hp:5000,maxHp:5000,dead:false,
      cd:9,mutation:null,protectedUntil:0});
    let windup=false,projectile=false;
    for(let i=0;i<160&&p.hp===2000;i++){
      Object.assign(front,{x:4.75,y:p.y});
      tick(s);
      if(h.bladeCharge>0)windup=true;
      if(s.projectiles.some(q=>q.owner===h.id && q.heavy))projectile=true;
    }
    assert(windup&&projectile);
    assert.equal(h.lastShot.hits,2);
    assert.equal(p.hp,2000-Math.round(s.buff*400));
    assert(p.suppression>0&&S.suppressionScale(p)<1);
    assert(!p.lastShot && !p.hit && !p.kills);
    front.dead=true;
    p.hp=1;
    for(let i=0;i<220&&!p.dead;i++)tick(s);
    assert(p.dead&&!p.reviveAt);
    assert.deepEqual([s.feed[0].from,s.feed[0].weapon,s.feed[0].to],[h.callsign,'blade',p.callsign]);
  });
  test(n+' 人房 · 人机榴弹有弹道和爆炸，能伤及玩家并终结，未污染玩家命中反馈',()=>{
    const {s,p,h}=loneBot(n,gunSeed);
    assert.equal(h.heroWeapon,'launcher');
    let flight=false;
    for(let i=0;i<130&&p.hp===2000;i++){
      tick(s);
      if(s.projectiles.some(q=>q.kind==='grenade'&&q.owner===h.id)) flight=true;
    }
    assert(flight && s.effects.some(e=>e.kind==='detonation'));
    assert(p.hp<2000&&!p.lastShot && !p.hit && h.lastShot.hits===1);
    assert.deepEqual([h.ammo,h.reserve],[3,16]);
    p.hp=1;
    for(let i=0;i<160&&!p.dead;i++)tick(s);
    assert(p.dead&&!p.reviveAt);
    assert.deepEqual([s.feed[0].from,s.feed[0].weapon,s.feed[0].to],[h.callsign,'launcher',p.callsign]);
  });
}
test('剑士人机贴脸用近斩。榴弹人机四发后真实装填，打完二十发改持标配',()=>{
  const {s,p,h}=loneBot(7,18,1.5);
  tick(s,30);
  assert.equal(h.lastShot.zone,'slash');
  assert(!h.lastShot.heavy);
  assert.equal(p.hp,2000-500*s.buff);
  const gun=loneBot(7,17,7);
  gun.p.hp=gun.p.maxHp=1e6;
  let load=false,loaded=false;
  for(let i=0;i<60*40 && gun.h.weapon==='launcher';i++){
    tick(gun.s);
    if(gun.h.reload>0 && !gun.h.ammo && gun.h.reserve===16)load=true;
    if(gun.h.ammo>0 && gun.h.reserve===12)loaded=true;
  }
  assert(load&&loaded);
  assert.deepEqual([gun.h.weapon,gun.h.ammo,gun.h.reserve],['pistol',0,0]);
});
test('人机丢失视线后收剑，不隔墙蓄力伤人',()=>{
  const {s,p,h}=loneBot(7,18);
  for(let i=0;i<60 && !h.bladeCharge;i++)tick(s);
  assert(h.bladeCharge>0);
  s.map={...s.map,grid:s.map.grid.map(r=>r.slice())};
  for(const row of s.map.grid)row[5]=2;
  s.fields.clear();
  tick(s,70);
  assert(!h.bladeCharge&&!s.projectiles.length);
  assert.equal(p.hp,2000);
});
function swordArena(){
  const s=start(12,17),p=s.player;
  Object.assign(p,{x:2.5,y:11.5,a:0});
  for(const [i,a] of s.actors.entries())Object.assign(a,{
    x:i+4,y:p.y,dead:i>=3,team:2,kind:'zombie',hp:5000,maxHp:5000,armor:0,protectedUntil:0,cd:99,
    think:99,mutation:null
  });
  s.actors[1].x=7.5;s.actors[2].x=11;
  tick(s);
  assert(S.awaken(s,'blade'));
  return {s,p};
}
test('轻击松手才出剑。0.5 秒自动重击穿透两名远敌，同刀不重复。松手不追加轻击',()=>{
  for(const heavy of [false,true]){
    const {s,p}=swordArena();
    // 固定三名靶兵在直线上，逐帧运行真实模拟和穿透判定。
    function frame(held) {
      [4,7.5,11].forEach((x,i)=>Object.assign(s.actors[i],{x,y:p.y}));
      tick(s,1,{fire:held});
    }
    for(let i=0;i<29;i++)frame(true);
    assert(p.bladeCharge>0&&!p.lastShot && !s.projectiles.length);
    frame(heavy);
    assert.equal(p.lastShot.heavy,heavy);
    assert.equal(s.projectiles[0].heavy,heavy);
    const hit=p.lastShot,f=s.buff*(heavy?2:1);
    assert.equal(s.actors[0].hp,5000-500*f);
    for(let i=0;i<33;i++)frame(false);
    assert.equal(hit.hits,3);
    for(const a of s.actors.slice(1,3))assert.equal(a.hp,5000-200*f);
    assert(s.actors[2].stacks>0);
    tick(s,20);
    assert.equal(p.lastShot,hit);
    assert(!p.bladeCharge && !s.projectiles.length);
  }
});
test('持续重击、松手、换枪和取消输入之间不会泄露蓄力',()=>{
  const {s,p}=swordArena();
  hold(s,30);
  const first=p.lastShot;
  hold(s,63);
  assert(p.lastShot!==first&&p.lastShot.heavy);
  const next=p.lastShot;
  hold(s,40);
  assert(p.bladeCharge>0);
  tick(s);
  assert.equal(p.lastShot,next);
  hold(s,20);
  tick(s,1,{slot:'secondary'});
  tick(s,1,{slot:'melee'});
  tick(s);
  assert(!p.lastShot&&!p.bladeCharge);
  hold(s,20);S.cancelBlade(p);tick(s);
  assert(!p.lastShot&&!p.bladeCharge);
});

test('一次感染触发最后一人同帧觉醒，新回合全部清空',()=>{
  const s=start(7,17),p=s.player,bots=s.actors.filter(a=>!a.team).slice(0,2);
  for(const a of s.actors){a.dead=!bots.includes(a);a.cd=99;}
  Object.assign(p,{x:2.5,y:11.5,a:0});
  tick(s);
  const [a,b]=bots;
  assert.equal(a.kind,'human');assert.equal(b.kind,'human');
  tick(s,300);
  assert.equal(b.kind,'human');
  Object.assign(a,{x:3.1,y:11.5,armor:0});
  Object.assign(b,{x:9.5,y:11.5});
  tick(s,1,{fire:true});
  assert.equal(a.kind,'zombie');
  assert(!a.heroWeapon);
  assert.equal(b.kind,'hero');
  assert(['blade','launcher'].includes(b.weapon));
  s.timer=1/60;tick(s);
  assert.equal(s.phase,'between');
  tick(s,240);
  assert(s.units.every(u=>!u.heroWeapon&&u.kind==='human'));
});
test('两名英雄同时开火时，一人感染只清除自己的弹体，另一人照常结算',()=>{
  const s=start(12,17),p=s.player,m=s.actors.find(a=>a.team),h=s.actors.find(a=>!a.team);
  for(const a of s.actors){a.dead=a!==m&&a!==h;a.cd=100;}
  Object.assign(p,{x:2.5,y:11.5,a:0});
  tick(s);
  assert(S.awaken(s,'blade'));
  assert.equal(h.kind,'hero');
  Object.assign(m,{x:10.5,y:11.5,hp:4000,maxHp:4000,mutation:null});
  Object.assign(h,{x:3.75,y:11.5,a:0,think:0,cd:0});
  let limit=120;
  while(limit--&&!s.projectiles.some(q=>q.owner===h.id)){
    Object.assign(m,{x:10.5,y:11.5});
    tick(s);
  }
  assert(limit>0);
  h.cd=100;
  hold(s,1);
  tick(s);
  const q=s.projectiles.find(k=>k.owner===h.id);
  assert(q && s.projectiles.some(k=>k.owner===p.id));
  Object.assign(p,{hp:1,armor:0});
  Object.assign(m,{x:p.x-.65,y:p.y,cd:0,think:0});
  tick(s);
  assert.equal(p.kind,'zombie');
  assert(!p.heroWeapon&&!p.bladeCharge);
  assert.equal(s.projectiles.length,1);
  assert.equal(s.projectiles[0],q);
  Object.assign(m,{x:9.5,y:11.5,cd:100,think:0});
  for(let i=0;i<43&&!q.report.hits;i++){
    Object.assign(m,{x:9.5,y:11.5});
    tick(s);
  }
  assert(q.report.hits>0&&!p.hit&&m.hp<4000);
});
