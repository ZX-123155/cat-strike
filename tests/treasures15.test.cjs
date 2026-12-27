// 使用正式的首领登记、阶段清理及控制逻辑。独立伤害记录验证每次触发的目标和次数。
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
global.window = {};
for (const name of ['bosses','rogue','treasures']) require('../game/' + name + '.js');
const { Bosses:B, Rogue:R, Treasures:T } = window;

const api = {
  dist:(a,b) => Math.hypot(a.x-b.x,a.y-b.y),
  angle:(a,b) => Math.atan2(b.y-a.y,b.x-a.x),
  visible:(m,a,b) => !m.blocked.some(([u,v]) => (u===a && v===b) || (u===b && v===a)),
  hit(s,a,n) {
    assert(!a.dead && a.team!==s.player.team && Number.isInteger(n) && n>0);
    s.hits.push([a.id,n]);
    a.hp = Math.max(0,a.hp-n);
    a.dead = !a.hp;
    if (a.bossId && a.dead) {
      B.phase(s,a);
      T.award(s,a,api);
    }
  },
  heal(p,n) { p.hp = Math.min(p.maxHp,p.hp+n); },
  arc(s,kind,a,b) { s.arcs.push([kind,b.id]); },
  boom(s,a,radius) { s.blasts.push([a.id,radius]); },
  toast(s,msg) { s.notes.push(msg); },
  sound() {},
  slow:R.slow, interrupt:R.interrupt
};
const unit = (id,x,y=0,hp=1000) => ({ id, x, y, hp, maxHp:hp, armor:0, dead:false, kind:'grunt', team:1 });
function game(mode='survival') {
  const s = { mode, seed:123, phase:'fight', wave:1, actors:[], effects:[], map:{blocked:[]},
    hits:[], arcs:[], blasts:[], notes:[], player:{ ...unit(0,0,0,100), team:0, speed:0, jump:0 } };
  B.init(s);
  T.init(s);
  T.begin(s);
  return s;
}
function spawn(s,id,wave) {
  T.end(s);
  s.phase = 'fight';
  s.wave = wave;
  s.bosses.next = id;
  const boss = { ...unit(wave,3), kind:'boss' };
  s.actors = [boss,unit(wave+1,4)];
  assert.equal(B.spawn(s,boss),id);
  T.begin(s);
  return boss;
}
function down(s,a) {
  a.dead = true;
  a.hp = 0;
  B.phase(s,a);
  assert.equal(s.bosses.owner,null);
  return T.award(s,a,api);
}
function fire(s,a,damage=100) {
  s.player.lastShot = {};
  T.hit(s,a,damage,api);
}
function step(s,frames=1) {
  for(let i=0; i<frames; i++) T.tick(s,1/60,api);
}

test('六位登记首领各自直接发奖，清图有效，悬赏和随机流不受影响',()=>{
  const s = game();
  s.bounty = { selected:'guard', active:{ failed:true }, levels:{ soup:2 } };
  const bounty = structuredClone(s.bounty);
  assert.deepEqual(T.view(s).map(c=>c.id), B.ids);
  assert(T.view(s).every(c=>!c.level && c.max===3 && c.desc.length<=16 && c.detail.length>c.desc.length));
  B.ids.forEach((id,i)=>{
    const boss = spawn(s,id,(i+1)*5);
    const seed = s.bosses.seed;
    s.clearing = i===3;
    assert.equal(s.treasures.last,null);
    assert.equal(T.award(s,boss,api),null);
    const won = down(s,boss);
    assert.equal(won.id,id);
    assert.equal(won.level,1);
    assert.equal(won.duplicate,false);
    assert.equal(s.bosses.seed,seed);
    assert(!s.actors[1].dead);
    assert.equal(T.award(s,boss,api),null);
    T.end(s);
    s.phase='buy';
    assert.equal(s.treasures.last,won);
  });
  const list = T.view(s);
  list[0].level=99;
  assert(T.view(s).every(c=>c.level===1));
  assert.equal(s.notes.length,6);
  assert.deepEqual(s.bounty,bounty);
  assert(T.view(game()).every(c=>!c.level));
});

test('重复击败升至三级，之后只补实际可容纳护甲，每波只发一次',()=>{
  const s = game();
  for(const [i,armor,recover] of [[1,0,0],[2,0,0],[3,0,0],[4,0,12],[5,48,2],[6,65,0]]){
    const boss = spawn(s,'rhino',10*i);
    s.player.armor = armor;
    const won = down(s,boss);
    assert.equal(won.level,Math.min(i,3));
    assert.equal(won.duplicate,i>3);
    assert.equal(won.armor,recover);
    assert.equal(s.player.armor,armor+recover);
    T.begin(s);
    assert.equal(s.treasures.last,won);
    assert.equal(T.award(s,boss,api),null);
  }
});

test('冒名首领、其他波、我方死亡和非生存模式不可领取',()=>{
  for(const change of [
    (s,a)=>{ a.id++; }, (s,a)=>{ a.bossId='owl'; }, (s,a)=>{ a.kind='elite'; },
    (s,a)=>{ a.team=0; }, s=>{ s.actors=[]; }, s=>{ s.wave=6; },
    s=>{ s.player.dead=true; }, s=>{ s.player.hp=0; }, s=>{ s.phase='between'; }
  ]){
    const s=game(), boss=spawn(s,'bear',5);
    Object.assign(boss,{hp:0,dead:true});
    change(s,boss);
    assert.equal(T.award(s,boss,api),null);
    assert.equal(s.treasures.last,null);
  }
  for(const mode of ['bomb','bio']){
    const s=game(mode);
    step(s); fire(s,unit(2,1)); T.end(s);
    assert.deepEqual(T.view(s),[]);
    assert(!s.treasures);
  }
});

test('赤钢撞角按实际行程蓄一次力，致死首枪不浪费，额外伤害限幅',()=>{
  const s=game(), a=unit(1,2), p=s.player;
  s.actors=[a];
  s.treasures.levels.rhino=1;
  step(s,120); fire(s,a);
  p.speed=2;
  step(s,119); fire(s,a);
  assert.deepEqual(s.hits,[]);
  step(s,61); fire(s,{...a,dead:true,hp:0});
  fire(s,a); fire(s,a);
  assert.deepEqual(s.hits,[[1,70]]);
  step(s,120); fire(s,a,1200);
  assert.deepEqual(s.hits.at(-1),[1,200]);
});

test('熔炉核心每次开火只计一次，击倒后也熔爆，排除两段遮挡与友军',()=>{
  const s=game(), a=unit(1,2), b=unit(2,2,1), c=unit(3,3), d=unit(4,2,-1);
  s.actors=[a,b,c,d,unit(5,5),{...unit(6,3),team:0}];
  s.map.blocked=[[s.player,c],[a,d]];
  s.treasures.levels.bear=2;
  for(let i=0; i<4; i++){
    fire(s,a);
    T.hit(s,b,100,api);
  }
  assert.deepEqual(s.blasts,[]);
  a.dead=true; a.hp=0;
  fire(s,a);
  assert.deepEqual(s.blasts,[[1,2.3]]);
  assert.deepEqual(s.hits,[[2,48]]);
  assert.equal(s.treasures.run.heat,0);
});

test('冰晶羽翎有扇角和距离，遮挡失效，首领不打断且减速减半',()=>{
  const s=game(), a=unit(1,2), c=unit(2,3,1), boss={...unit(3,4),kind:'boss',charge:.5};
  s.actors=[a,c,boss,unit(4,1,2),unit(5,10),unit(6,-2)];
  s.map.blocked=[[s.player,c]];
  s.treasures.levels.owl=3;
  fire(s,a);
  assert.deepEqual(s.arcs,[['chain',1],['chain',3]]);
  assert.equal(a.jammed,.35);
  assert.deepEqual(a.chill,{strength:.6,left:2.5,source:'ice'});
  assert.equal(boss.chill.strength,.3);
  assert.equal(boss.charge,.5);
  step(s,239); fire(s,a);
  assert.equal(s.arcs.length,2);
  step(s); fire(s,a);
  assert.equal(s.arcs.length,4);
});

test('远处单个目标超出冰风距离时保留冷却，不向墙后直接起效',()=>{
  const s=game(), a=unit(1,10);
  s.treasures.levels={owl:1,bear:1};
  s.actors=[a];
  fire(s,a);
  assert.equal(s.treasures.run.ice,0);
  a.x=8;
  s.map.blocked=[[s.player,a]];
  fire(s,a);
  assert.equal(s.treasures.run.heat,1);
  assert.equal(s.treasures.run.ice,0);
  s.map.blocked=[];
  fire(s,a);
  assert.equal(s.treasures.run.ice,4);
});

test('雷鸣獠牙只在落地沿触发，半跳、连跳与墙后目标均有限制',()=>{
  const s=game(), p=s.player;
  s.treasures.levels.wolf=2;
  s.actors=[unit(1,3),unit(2,-2),unit(3,4.1)];
  s.map.blocked=[[p,s.actors[1]]];
  function jump(h){ p.jump=h; step(s); p.jump=0; step(s); }
  step(s); jump(.05);
  assert.deepEqual(s.hits,[]);
  jump(.3); jump(.3); step(s,146); jump(.3);
  assert.deepEqual(s.hits,[[1,82],[1,82]]);
  assert.equal(s.effects.filter(e=>e.type==='pulse').length,2);
});

test('沼泽宝珠单池有时限，距离、遮挡、重复击杀和治疗时间均受限',()=>{
  const s=game(), p=s.player, a={...unit(1,1),hp:0,dead:true};
  s.treasures.levels.frog=2;
  p.hp=40;
  fire(s,a);
  const pool=s.treasures.run.pool;
  s.map.blocked=[[pool,p]];
  step(s,60);
  p.x=4; step(s,60);
  assert.equal(p.hp,40);
  s.map.blocked=[]; p.x=1;
  fire(s,{...a,id:2,x:6});
  assert.equal(s.treasures.run.pool,pool);
  step(s,180);
  assert(Math.abs(p.hp-55)<1e-6);
  assert.equal(s.treasures.run.pool,null);
  fire(s,a);
  assert.equal(s.treasures.run.pool,null);
  step(s,120); fire(s,a);
  assert(s.treasures.run.pool);
});

test('蜂后王冠优先残血，至多三目标，集火合并，二次伤害可结算击败',()=>{
  const s=game(), [a,b,c,d,e]=[unit(1,1,0,50),unit(2,2,0,100),unit(3,3,0,80),unit(4,4,0,90),unit(5,5,0,5)];
  s.treasures.levels.queen=1;
  s.actors=[a,b,c,d,e,unit(6,9.1,0,1)];
  s.map.blocked=[[s.player,e]];
  step(s,179);
  assert.deepEqual(s.hits,[]);
  step(s);
  assert.deepEqual(s.hits,[[1,16],[3,16],[4,16]]);
  s.actors=[b,c]; step(s,180);
  assert.deepEqual(s.hits.slice(-2),[[3,32],[2,16]]);
  const boss=spawn(s,'frog',5);
  boss.hp=48;
  s.actors=[boss];
  step(s,180);
  assert.equal(s.treasures.last.id,'frog');
  assert.equal(s.treasures.run.pool,null);
  assert.deepEqual(s.hits.at(-1),[5,48]);
});

test('非战斗帧不推进，时停中随玩家推进，跨波清理临时状态且保留等级',()=>{
  const s=game(), a=unit(2,3);
  s.actors=[a];
  s.treasures.levels={bear:1,queen:1};
  s.phase='buy'; step(s,200); fire(s,a);
  s.phase='fight'; s.countdown=1; step(s,200); fire(s,a);
  s.countdown=0; s.player.dead=true; step(s,200); fire(s,a);
  assert.equal(s.treasures.run.heat,0);
  assert.deepEqual(s.hits,[]);
  s.player.dead=false; s.freeze=5; step(s,180); fire(s,a);
  assert.deepEqual(s.hits,[[2,48]]);
  assert.equal(s.treasures.run.heat,1);
  T.end(s); step(s,200);
  s.wave++; T.begin(s);
  assert.equal(s.treasures.run.heat,0);
  assert.equal(s.treasures.levels.bear,1);
});

// 端到端走正式模拟器。仅在进入第五波后固定场景，所有奖励都由模拟器的击败路径产生。
for(const name of ['maps','growth','engineer','bounty','evolution','gadgets','market','sim'])require('../game/'+name+'.js');
const S=window.Sim;
require('./fixture20.cjs').fullRoster(S);
function fifth(id,device=false){
  const s=S.create('survival','dock',5,'attack',113,'normal');
  for(let n=1;n<=4;n++){
    for(const a of s.actors){ a.hp=0; a.dead=true; }
    S.step(s,{},1/60);
    if(n===4){
      s.bosses.next=id;
      if(device)assert.doesNotMatch(require('./market-fixture.cjs')(s,'gunKit'),/无法/);
    }
    assert(S.closeShop(s));
    S.step(s,{},3);
  }
  const p=s.player, boss=s.actors.find(a=>a.bossId);
  assert.equal(boss.bossId,id);
  const m=s.map;
  s.map={...m,elev:null,terrain:null,grid:m.grid.map((row,y)=>row.map((_,x)=>Number(!y||!x||y===m.h-1||x===m.w-1)))};
  s.fields.clear();
  Object.assign(p,{x:4.5,y:7.5,a:0,pitch:0,cd:0});
  Object.assign(boss,{x:8.5,y:7.5,cd:2,hp:1});
  for(const a of s.actors)if(a!==boss){ a.hp=0; a.dead=true; }
  return {s,p,boss};
}
test('正式模拟器中枪击未满足挑战，仍在清场之前获得遗物，下一波正常触发',()=>{
  const {s,p,boss}=fifth('bear');
  const guard=s.actors.find(a=>a.kind==='grunt');
  Object.assign(guard,{dead:false,hp:100,x:12,y:9});
  s.bounty.active.id='last';
  p.pitch=S.aimAt(s,boss,'body');
  S.step(s,{fire:true},1/60);
  assert(boss.dead);
  assert.equal(s.phase,'fight');
  assert.equal(s.bounty.active.outcome.reason,'failed');
  assert.equal(s.treasures.last.id,'bear');
  guard.dead=true;
  S.step(s,{},1/60);
  assert.equal(s.phase,'buy');
  assert.equal(s.treasures.last.level,1);
  assert(S.closeShop(s));
  S.step(s,{},3);
  assert.equal(s.treasures.last,null);
  assert.equal(s.treasures.levels.bear,1);
  const target=s.actors[0];
  for(const a of s.actors)a.dead=a!==target;
  Object.assign(target,{x:p.x+3,y:p.y,hp:1000,maxHp:1000,armor:0,shield:0});
  p.pitch=S.aimAt(s,target,'body');
  s.freeze=4;
  let direct=0;
  for(let i=0;i<5;i++){
    S.step(s,{fire:true},1/60);
    assert.equal(p.lastShot.id,target.id);
    direct+=p.lastShot.damage;
    S.step(s,{},.2);
  }
  assert.equal(1000-target.hp,direct+28);
});
test('正式模拟器中清图炸弹和机枪塔均能获得专属遗物',()=>{
  for(const device of [false,true]){
    const {s,p,boss}=fifth(device?'queen':'wolf',device);
    if(device){
      assert.equal(s.eng.towers.length,1);
      Object.assign(s.eng.towers[0],{x:5.5,y:7.5,cd:0});
    }else s.drops.push({kind:'nuke',life:3,x:p.x,y:p.y});
    S.step(s,{},1/60);
    assert(boss.dead);
    assert.equal(s.phase,'buy');
    assert.equal(s.treasures.last.id,boss.bossId);
    assert.equal(s.treasures.levels[boss.bossId],1);
    assert.equal(s.bounty.result.reason,device?'success':'nuke');
  }
});
test('正式模拟器中敌方自爆误杀首领不发专属遗物',()=>{
  const {s,boss}=fifth('wolf');
  const bomber=s.actors.find(a=>a.kind==='bomber');
  Object.assign(bomber,{dead:false,hp:20,x:8.5,y:8.5,charge:.89,damage:50});
  S.step(s,{},1/60);
  assert(boss.dead);
  assert.equal(s.phase,'buy');
  assert.equal(s.player.kills,0);
  assert.equal(s.bounty.result.reason,'friendly');
  assert.equal(s.treasures.last,null);
  assert(T.view(s).every(c=>!c.level));
});
