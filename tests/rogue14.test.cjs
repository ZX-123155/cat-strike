// 通过正常输入、交易和清波流程验证天赋。靶场只控制敌人的站位、血量与冷却。
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
global.window={};
for(const file of ['maps','growth','rogue','engineer','bounty','sim'])require('../game/'+file+'.js');
const {Sim:S,Rogue:R,Bounty:B}=window;
const create=(seed=72,mode='survival')=>S.create(mode,mode==='bomb'?'mill':'dock',5,'attack',seed,'easy');
function shop(s) {
  for(const a of s.actors){a.dead=true;a.hp=0;}
  S.step(s,{},1/60);
  assert.equal(s.phase,'buy');
}
function next(s) {
  assert(S.closeShop(s));
  S.step(s,{},3);
  assert.equal(s.phase,'fight');
}
function range(skill='ambush',round='',weapon='pistol'){
  const s=create(),p=s.player,r=s.rogue;
  if(weapon!=='pistol'){
    shop(s);p.money=5000;S.buy(s,weapon);next(s);
  }
  for(const [key,id] of Object.entries({skill,round}))if(id){r.equipped[key]=id;r.levels[id]=1;}
  const m=s.map;
  s.map={...m,grid:m.grid.map((row,y)=>row.map((_,x)=>+(!x||!y||x===m.w-1||y===m.h-1)))};
  s.fields.clear();
  Object.assign(p,{x:3.5,y:6.5,a:0,pitch:0});
  s.actors=s.actors.slice(0,4);
  s.actors.forEach((a,i)=>Object.assign(a,{x:5.4+i,y:6.5+(i?1:0),a:Math.PI,kind:'grunt',
    shield:0,cd:30,hp:5000,maxHp:5000}));
  s.units=[p,...s.actors];s.alive=[1,4];
  return s;
}
function frame(s,input={}){S.step(s,input,1/60);}
function fire(s){frame(s,{fire:true});return s.player.lastShot;}
function wait(s){while(s.player.cd>1/60+1e-8)frame(s);}
test('首波开店各三选一，积攒、满级、换装、交易校验和重置',()=>{
  for(let seed=1;seed<=32;seed++){
    const s=create(seed),r=s.rogue;
    assert.deepEqual(r.credits,{skill:0,round:0});
    shop(s);
    const drawn=JSON.stringify(r.offers);
    assert.deepEqual(r.credits,{skill:1,round:1});
    R.open(s);frame(s);
    assert.equal(JSON.stringify(r.offers),drawn);
    for(const id of ['learn:constructor','learn:__proto__','equip:ambush','bounty:gear','learn:bogus'])S.buy(s,id);
    assert.equal(JSON.stringify(r.offers),drawn);
    next(s);shop(s);
    assert.deepEqual(r.credits,{skill:2,round:2});
    assert.equal(JSON.stringify(r.offers),drawn);
    for(let w=2;w<=19;w++){
      if(w>2){next(s);shop(s);}
      const money=s.player.money;
      for(const k of ['skill','round'])while(r.credits[k]){
        const pool=r.offers[k];
        assert.ok(pool.length>0&&pool.length<=3&&pool.length===new Set(pool).size);
        const id=pool[0];S.buy(s,'learn:'+id);assert.equal(r.equipped[k],id);
      }
      assert.equal(s.player.money,money);
    }
    assert.deepEqual(Object.values(r.levels),Array(12).fill(3));
    assert.deepEqual(r.offers,{skill:[],round:[]});
    S.buy(s,'equip:triple');S.buy(s,'equip:fish');
    assert.deepEqual(r.equipped,{skill:'triple',round:'fish'});
    next(s);S.buy(s,'equip:ice');assert.equal(r.equipped.round,'fish');
    assert.deepEqual(create(seed).rogue.levels,{});
  }
  for(const mode of ['bomb','bio']){
    const s=create(72,mode);const before=s.player.money;
    for(const id of ['learn:ambush','equip:ice','gunKit','bounty:base'])S.buy(s,id);
    assert.equal(s.player.money,before);assert(!s.rogue&&!s.eng&&!s.bounty);
  }
});
test('实际开枪与落空驱动六个独立触发条件，长按狙击可伏击，开火间隔边界稳定',()=>{
  const s=range();
  assert.equal(fire(s).damage,35);
  wait(s);assert.equal(fire(s).talent,undefined);
  S.step(s,{},23/60);assert.equal(fire(s).talent,'ambush');
  const sniper=range('ambush','','sniper');S.step(sniper,{fire:true},1.05);
  assert.equal(sniper.rogue.procs,2);
  const t=range('triple');S.step(t,{fire:true},.19);
  assert.equal(t.rogue.streak,2);
  wait(t);frame(t,{fire:true,turn:Math.PI});assert.equal(t.rogue.streak,0);
  wait(t);frame(t,{fire:true,turn:-Math.PI});wait(t);fire(t);wait(t);
  assert.equal(fire(t).talent,'triple');
  const u=range('hunt');fire(u);wait(u);u.actors[0].y=4;u.actors[1].y=6.5;
  assert.equal(fire(u).talent,'hunt');
  const v=range('skate');frame(v,{fire:true,forward:1});
  assert.equal(v.player.lastShot.talent,'skate');wait(v);
  frame(v,{fire:true,forward:1});assert(!v.player.lastShot.talent);
  const r=range('refit');r.player.ammo=6;S.step(r,{reload:true},1.35);
  assert.equal(fire(r).talent,'refit');wait(r);assert.equal(fire(r).talent,'refit');
  wait(r);assert(!fire(r).talent);
  const q=range('rescue');assert.equal(fire(q).talent,'rescue');wait(q);assert(!fire(q).talent);
});
test('短炮按扳机计数，三连恰好触发一次。弹匣回收只能转移备弹，不能凭空补充',()=>{
  const s=range('triple','recycle','shorty'),p=s.player;
  fire(s);wait(s);fire(s);
  assert.equal(s.rogue.streak,2);
  S.step(s,{reload:true},1.8);
  const before=p.reserve;
  assert.equal(fire(s).talent,'triple');
  assert.equal(p.reserve,before-1);assert.equal(p.ammo,2);assert.equal(s.rogue.procs,1);
  const t=range('ambush','recycle');t.player.reserve=0;
  fire(t);assert.equal(t.player.ammo,11);
});
test('跳弹追击低血目标且不能穿墙，派生伤害不增加连击',()=>{
  const s=range('ambush','bounce'),a=s.actors;
  Object.assign(a[1],{hp:8,y:9.5,x:5.4});s.map.grid[8][5]=1;
  a[2].hp=12;const money=s.player.money;
  fire(s);
  assert.equal(a[1].hp,8);assert.equal(a[2].dead,true);assert.equal(a[3].hp,5000);
  assert.equal(s.player.money,money+200);
  assert.equal(s.rogue.streak,1);assert.equal(s.rogue.procs,1);
  assert.equal(s.effects.filter(e=>e.kind==='bounce').length,1);
});
test('冰爪解除自爆与狙击蓄力，减速不叠满，时停中不消耗中断时长',()=>{
  for(const kind of ['bomber','sniper','flamer','toxic','frost']){
    const s=range('ambush','ice'),a=s.actors[0];
    Object.assign(a,{kind,charge:kind==='bomber'?.895:.001,cd:0});
    fire(s);
    assert(!a.charge&&a.jammed>0&&a.chill&&a.iceLock);
    assert.equal(s.player.hp,100);
    const left=a.jammed;
    s.freeze=1;S.step(s,{},1);assert.equal(a.jammed,left);
    S.step(s,{},.6);assert.equal(a.jammed,0);assert(!a.dead);
  }
});
test('小鱼干会在满血时保留，拾取只回缺少的生命，超时或过波消失',()=>{
  const s=range('ambush','fish'),p=s.player;
  s.actors[0].hp=1;fire(s);
  const item=s.drops.find(x=>x.kind==='fish');
  assert(item&&item.life===7);p.x=item.x;p.y=item.y;frame(s);
  assert(s.drops.includes(item));p.hp=98;frame(s);assert.equal(p.hp,100);assert(!s.drops.includes(item));
  s.drops.push({kind:'fish',x:12,y:12,life:.1,heal:8});S.step(s,{},.15);
  assert(!s.drops.some(d=>d.kind==='fish'));
  s.drops.push({kind:'fish',x:12,y:12,life:4,heal:8});shop(s);
  assert(!s.drops.some(d=>d.kind==='fish'));
});
