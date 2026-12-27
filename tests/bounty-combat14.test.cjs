// 固定靶位联调。前四波直接清场，击败与结算走游戏原有入口。无需安装额外依赖。
'use strict';
const assert=require('node:assert/strict');
global.window={};
for(const file of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']) require('../game/'+file+'.js');
const {Sim:S,Bounty:B}=window;
require('./fixture20.cjs').fullRoster(S);
const tick=(s,input={},time=1/60)=>S.step(s,input,time);
const add=(s,kind)=>s.drops.push({kind,x:s.player.x,y:s.player.y,life:36});
function spawn(id, mode='normal', map='dock', kit=''){
  for(let seed=0;seed<32;seed++) {
    const s=S.create('survival',map,5,'attack',seed,mode), p=s.player;
    for(let w=1;w<=4;w++) {
      for(const a of s.actors)a.dead=true;
      tick(s);assert.equal(s.phase,'buy');
      if(w===4)break;
      assert(S.closeShop(s));tick(s,{},3);
    }
    const job=B.view(s).contracts.find(c=>c.id===id);
    if(!job)continue;
    const before=p.money;
    if(id!=='base')S.buy(s,'bounty:'+id);
    assert.equal(B.view(s).selected,id);
    assert.equal(p.money,before);
    if(kit)require('./market-fixture.cjs')(s,kit);
    assert(S.closeShop(s));tick(s,{},3);
    assert.equal(s.bounty.active.id,id);
    const m=s.map;
    s.map=Object.assign({},m,{elev:null,terrain:null,grid:m.grid.map((row,y)=>row.map((_,x)=>Number(!x||!y||x===m.w-1||y===m.h-1)))});
    s.fields.clear();
    Object.assign(p,{x:4.5,y:4.5,a:0});
    const boss=s.actors.find(a=>a.kind==='boss');
    for(const a of s.actors) if(a!==boss)a.dead=true;
    Object.assign(boss,{x:7.5,y:4.5,hp:1,cd:200});
    p.pitch=S.aimAt(s,boss,'body');
    return {s,p,boss,job};
  }
  throw Error(id);
}
function confirm(s,id,reason='success'){
  const v=B.view(s);
  assert.equal(s.phase,'buy');
  assert.equal(v.result.tier,id);
  assert.equal(v.result.reason,reason);
  assert.equal(v.free,id?1:0);
  assert.equal(s.clearGold,S.gold(s.difficulty,300)+v.result.gold);
  if(!id)return;
  const money=s.player.money, key=v.offers[0].id;
  S.buy(s,'bounty:'+key); assert.equal(B.level(s,key),1);
  S.buy(s,'bounty:'+key); assert.equal(B.level(s,key),1);
  assert.equal(s.player.money,money);
  JSON.stringify(s.bounty);
}
const {test}=require('node:test');
test('120 组手枪末击通过，四档金币与遗物防重复领取一致',()=>{
  for(const mode of Object.keys(S.rules))for(const map of ['dock','town','pine','market','reef','park']){
    for(const id of ['base','rush','guard','duel','last']){
      const {s,p,job}=spawn(id,mode,map),before=p.money;
      tick(s,{fire:true});
      confirm(s,id);
      assert.equal(p.money-before,S.gold(mode,1100)+S.gold(mode,300)+job.gold);
    }
  }
});
test('机枪塔和浮游炮末击可完成悬赏',()=>{
  for(const kit of ['gunKit','orbiter']){
    const {s,p}=spawn('duel','normal','dock',kit);
    if(kit==='gunKit')Object.assign(s.eng.towers[0],{x:5,y:4.5});
    tick(s); confirm(s,'duel');assert.equal(p.kills,1);assert.equal(p.ammo,12);
  }
});
test('自爆误杀、直接清图、成功或失败后清图均按判定发奖',()=>{
  {
    const {s,p,boss}=spawn('guard');
    const foe=s.actors.find(a=>a.kind==='bomber');
    Object.assign(foe,{x:8,y:4.5,dead:false,charge:.895,damage:55});
    tick(s);confirm(s,'','friendly');assert.equal(p.kills,0);assert.equal(boss.dead,true);
  }
  {
    const {s,p}=spawn('rush');
    add(s,'nuke');tick(s,{fire:true});confirm(s,'base','nuke');assert.equal(p.ammo,12);
  }
  for(const id of ['last','rush']){
    const {s,p}=spawn(id);
    const foe=s.actors.find(a=>a.kind==='grunt');
    Object.assign(foe,{x:14,y:7,dead:false,cd:200});
    tick(s,{fire:true});assert.equal(s.phase,'fight');assert.equal(B.view(s).free,0);
    add(s,'nuke');tick(s);confirm(s,id==='last'?'':'rush',id==='last'?'failed':'success');
  }
});
test('时停计时、持续伤害与击倒首领后阵亡均通过',()=>{
  {
    const {s,p}=spawn('rush');
    for(let i=0;i<5;i++) add(s,'freeze');
    tick(s,{},20);assert(s.freeze>0);tick(s,{fire:true});confirm(s,'','failed');
  }
  {
    const {s,p}=spawn('guard');
    p.debuffs.burn=8;p.debuffs.poison=8;
    add(s,'freeze'); tick(s,{},4.4); assert.equal(s.bounty.active.loss,26);
    tick(s,{fire:true}); confirm(s,'','failed');
  }
  {
    const {s,p}=spawn('rush');
    const foe=s.actors.find(a=>a.kind==='runner');
    Object.assign(foe,{x:4,y:4.5,dead:false,cd:0,damage:1000});
    tick(s,{fire:true});assert.equal(s.phase,'end');assert.equal(B.view(s).free,0);
  }
});
test('六件遗物的 0 至 3 级效果与 32 个掉落边界通过',()=>{
  const tickets=new Map();
  for(let k=0;k<100000;k++){
    const raw=(Math.imul(k,1664525)+1013904223)>>>0;
    const ticket=Math.floor(10000*raw/4294967296);
    if(!tickets.has(ticket))tickets.set(ticket,k);
  }
  const boundaries=[[25,85,235,1135],[30,102,282,1182],[35,119,329,1229],[40,136,376,1276]];
  for(let level=0;level<=3;level++){
    {
      const {s,p,boss}=spawn('base');
      boss.hp=1000;
      s.rogue.levels.ambush=1;s.rogue.equipped.skill='ambush';
      s.bounty.levels.core=level;
      tick(s,{fire:true});
      const dmg=Math.round(26*1.35*(1+.15*level));
      assert.equal(1000-boss.hp,dmg);
      tick(s,{fire:true},.16);
      assert.equal(1000-boss.hp,dmg+26);
    }
    {
      const {s,p,boss}=spawn('base');
      boss.hp=1000;
      s.growth.levels.chain=5;
      s.bounty.levels.arc=level;
      for(let i=1;i<=7;i++){
        Object.assign(s.actors[i],{kind:'grunt',x:7.5+i*1.1,y:4.5,hp:1000,dead:false,cd:100});
      }
      tick(s,{fire:true});
      assert.equal(s.actors.filter(a=>a!==boss&&!a.dead&&a.hp<1000).length,3+level);
    }
    for(const kit of ['gunKit','medicKit']){
      const {s,p,boss}=spawn('base','normal','dock',kit);
      boss.hp=1000; p.hp=10;p.healed=0;p.hurtAt=s.time;
      Object.assign(s.eng.towers[0],{x:5,y:4.5});
      s.bounty.levels.gear=level;
      tick(s);
      if(kit==='gunKit')assert.equal(1000-boss.hp,Math.round(6*(1+.12*level)));
      else assert(Math.abs(p.hp+p.healed-10-3*(1+.12*level))<1e-8);
    }
    {
      const bounds=boundaries[level], kinds=['nuke','freeze','crate','ammo',''];
      for(let i=0;i<4;++i)for(let d=0;d<=1;d++){
        const {s}=spawn('base');
        const ticket=bounds[i]-1+d;
        assert(tickets.has(ticket));
        s.bounty.levels.luck=level;s.dropSeed=tickets.get(ticket);
        const other=s.actors[1];
        Object.assign(other,{kind:'grunt',dead:false,x:16,y:10,cd:100});
        tick(s,{fire:true});
        assert.equal(s.drops[0]?.kind||'',kinds[i+d]);
        assert.equal(s.dropSeed,(Math.imul(tickets.get(ticket),1664525)+1013904223)>>>0);
      }
    }
    {
      const {s,p}=spawn('base');
      tick(s,{fire:true}); assert.equal(s.phase,'buy');
      Object.assign(p,{hp:30,armor:3,hurtAt:s.time,maxHp:115,healed:0});
      Object.assign(s.bounty.levels,{shell:level,soup:level});
      assert(S.closeShop(s));tick(s,{},3);
      assert.equal(p.hp,30+level*18);assert.equal(p.armor,3+level*12);
    }
  }
});
