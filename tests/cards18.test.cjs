// 生存局中的即时升级、卡片说明和无上限弹头。使用正式模拟器收波、上架和射击。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
global.window={};
for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  require('../game/'+name+'.js');
}
const {Growth:A,Rogue:R,Gadgets:G,Engineer:E,Sim:S,Evolution:V}=window;
require('./fixture20.cjs').fullRoster(S);
const start=()=>S.create('survival','dock',5,'attack',42,'easy');
const step=(s,dt=1/60,input={})=>S.step(s,input,dt);
function shop(s){
  for(const a of s.actors){a.dead=true;a.hp=0;}
  step(s);
  assert.equal(s.phase,'buy');
}
function fight(s){
  assert(S.closeShop(s));
  step(s,3);
  assert.equal(s.phase,'fight');
  s.freeze=12;
}
test('100 个天赋和 100 枚弹头的三级说明显示数值、条件和冷却，和手册中的一级效果一致',()=>{
  const docs=readFileSync(require.resolve('../docs/cards18.md'),'utf8');
  const ids=Object.keys(R.skill).concat(Object.keys(R.round));
  assert.equal(ids.length,200);
  for(const id of ids){
    const text=new Set();
    for(const lv of [1,2,3]){
      const a=R.info(id,lv);
      text.add(a.explain);
      assert(a.desc.includes(''+a.value),id+' 短说明缺本级数值');
      assert(a.explain.includes(''+a.value),id+' 详情缺本级数值');
      assert(a.explain.includes(a.cooldown?'冷却'+a.cooldown+'秒':'冷却'),id);
      assert(!/强化命中|undefined|NaN|[{}#]/.test(a.explain),id);
      if(a.kind==='skill')assert(a.explain.includes('直接伤害+'+a.value+'%'),id);
      else assert(a.explain.includes('触发任一天赋'),id);
      if(lv===1)assert(docs.includes('| '+a.name+' | '+a.explain+' | '),id);
    }
    assert.equal(text.size,3,id);
  }
  assert.match(R.info('pinpoint',1).explain,/头部或无人机机体.*直接伤害\+23%.*冷却0.55秒/);
  assert.match(R.info('shatter',1).explain,/触发任一天赋.*36点盾值.*12点伤害.*24点.*无额外冷却/);
  assert.match(R.info('shatter',3).explain,/78点盾值.*26点伤害.*52点/);
});
test('500 种特殊道具与 17 项强化均可核对效果、冷却或每波次数，分级展示与手册一致',()=>{
  const s=start(), all=G.catalog().concat(E.items(s));
  const docs=readFileSync(require.resolve('../docs/cards18.md'),'utf8');
  assert.equal(all.length,500);
  assert.equal(new Set(all.map(row=>row.explain)).size,500);
  for(const a of all){
    assert(a.desc&&a.explain&&/秒|无冷却|每波1次/.test(a.explain),a.id);
    assert(docs.includes('| '+a.name+' | '+a.price+' | '+a.explain+' | '),a.id);
    if(a.cooldown)assert(a.explain.includes('冷却'+a.cooldown+'秒'),a.id);
    if(a.limit===1)assert(a.explain.includes('每波1次'),a.id);
    if(a.limit>1)assert(a.explain.includes('每波最多'+a.limit+'次'),a.id);
  }
  for(const {id} of A.details(s)){
    const a=A.preview(s,id);
    assert.equal(a.level,0);
    assert.equal(a.explain,A.explain(id,1));
    assert(docs.includes('| '+a.name+' | '+a.desc+' | '+A.explain(id,10)+' | '),id);
    assert(A.grant(s,id));
    assert.equal(A.preview(s,id).explain,A.explain(id,2));
  }
});
test('即时领取不能重复拿唯一道具，不重置已有冷却、天赋记录、延时队列和事件计数',()=>{
  const s=start(),p=s.player,g=s.gadgets,r=g.run;
  const cash=p.money;
  assert(G.grant(s,'gdBoot'));
  assert(G.grant(s,'gdStartSwarm'));
  assert(!G.grant(s,'gdStartSwarm'));
  assert(!g.procs.gdBoot);
  Object.assign(s.actors[0],{x:p.x+1,y:p.y,hp:2000,maxHp:2000});
  s.freeze=10;
  step(s,.2);
  assert.equal(g.procs.gdStartSwarm,1);
  assert.equal(r.jobs.length,1);
  const job=r.jobs[0],time=r.t;
  assert(G.grant(s,'gdGyro'));
  assert.equal(g.run,r);assert.equal(r.t,time);
  assert.equal(r.jobs[0],job);
  step(s,.81);
  assert.equal(r.jobs.length,0);
  assert(!g.procs.gdBoot);
  assert(R.grant(s,'pinpoint'));
  s.rogue.readyBy.pinpoint=s.time+.55;
  assert(R.grant(s,'pinpoint'));
  assert.equal(s.rogue.readyBy.pinpoint,s.time+.55);
  assert.equal(s.rogue.levels.pinpoint,2);
  assert.equal(p.money,cash);
  shop(s);fight(s);
  assert.equal(g.procs.gdBoot,1);
});
test('开波与过时的首杀类奖励注明延后，当波不补触发，下一波起算',()=>{
  const s=start(),g=s.gadgets;
  const first=s.actors[0];first.dead=true;first.hp=0;
  G.kill(s,first,{});
  assert.equal(g.run.kills,1);
  const pending=G.items(s).filter(a=>a.id==='gdFirstSwarm'||a.id==='gdBoot');
  assert.equal(pending.length,2);
  for(const a of pending){
    assert(a.explain.startsWith('从下一波生效。'));
    assert(G.grant(s,a.id));
  }
  const b=s.actors[1];b.dead=true;b.hp=0;G.kill(s,b,{});
  assert(!g.procs.gdFirstSwarm&&!g.procs.gdBoot);
  shop(s);fight(s);
  const victim=s.actors[0];victim.dead=true;victim.hp=0;
  G.kill(s,victim,{dist:()=>99});
  assert.equal(g.procs.gdFirstSwarm,1);assert.equal(g.procs.gdBoot,1);
});
test('成长奖励即时更新生命、弹匣、塔耐久，死亡、非生存、商店、非法编号、满级均拒绝',()=>{
  const s=start(),p=s.player;
  const pairs=[[A,'health'],[R,'ambush'],[G,'gdGyro']];
  for(const [module,id] of pairs){
    for(const bad of ['','__proto__','constructor',null,[id]])assert(!module.grant(s,bad));
    for(const mode of ['bio','bomb'])assert(!module.grant(S.create(mode,'dock',5,'attack',1,'easy'),id));
    p.dead=true;assert(!module.grant(s,id));p.dead=false;
  }
  assert(!R.grant(s,'shatter'));
  shop(s);
  for(const [module,id] of pairs)assert(!module.grant(s,id));
  p.money=3000;
  E.buy(s,'gunKit');
  fight(s);
  const cash=p.money, hp=p.hp,max=p.maxHp,t=s.eng.towers[0];
  t.hp-=5;
  const oldMax=t.maxHp;
  assert(A.grant(s,'engineering'));
  assert(t.maxHp>oldMax);assert.equal(t.hp,t.maxHp-5);
  assert(A.grant(s,'health'));
  assert.equal(p.hp,hp+15);assert.equal(p.maxHp,max+15);
  p.ammo-=4;
  for(let i=0;i<10;i++){assert(A.grant(s,'capacity'));assert.equal(p.ammo,S.capacity(p)-4);}
  assert(!A.grant(s,'capacity'));
  assert.equal(p.money,cash);
});
test('一枪可同时判定全部100枚弹头，效果不按天赋重算，波末释放延时队列',()=>{
  const s=start(),p=s.player,m=s.map;
  shop(s);
  const rounds=Object.keys(R.round);
  for(const id of rounds)assert(R.acquire(s,id));
  for(const id of ['hunt','rescue','ambush','pawFresh'])assert(R.acquire(s,id));
  assert.deepEqual(R.loadout(s,'round'),rounds);
  assert.deepEqual(R.loadout(s,'skill'),['hunt','rescue','ambush','pawFresh']);
  fight(s);
  s.map={...m,elev:null,terrain:null,grid:m.grid.map((row,y)=>row.map((_,x)=>+(!x||!y||x===m.w-1||y===m.h-1)))};
  s.fields.clear();
  Object.assign(p,{x:3.5,y:6.5,a:0,pitch:0});
  s.actors.forEach((a,i)=>Object.assign(a,{x:5.4+i*.4,y:6.5+(i?1:0),a:Math.PI,kind:'grunt',
    hp:100000,maxHp:100000,cd:30,shield:0}));
  step(s,1/60,{fire:true});
  const shot=p.lastShot;
  assert.equal(shot.talents.length,3);
  assert.deepEqual(shot.rounds,rounds);
  assert.equal(new Set(shot.applied).size,shot.applied.length);
  assert(shot.applied.length>=25);
  assert(shot.applied.includes('shatter')&&shot.applied.includes('capTwin')&&!shot.applied.includes('capDuel'));
  assert.equal(s.rogue.procs,1);assert(s.rogue.queue.length);
  step(s,3.2);
  assert.equal(s.rogue.queue.length,0);
  for(const a of s.actors)assert(Number.isFinite(a.hp)&&a.hp>0);
  shop(s);
  assert.deepEqual(R.loadout(s,'round'),rounds);
  assert.equal(s.rogue.bombs.length,0);
});
test('全部 483 条进化路线均可在手动卸下天赋后完成，材料不受换装影响',()=>{
  const s=start();
  shop(s);
  let checked=0;
  for(const rows of Object.values(V.paths)){
    for(const recipe of rows){
      const {id,skill,round,relic,route}=recipe;
      assert(R.skill[skill]&&R.round[round]);
      if(!s.player.owned.includes(id))s.player.owned.push(id);
      if(!s.rogue.levels[skill])assert(R.acquire(s,skill));
      if(!s.rogue.levels[round])assert(R.acquire(s,round));
      if(R.loadout(s,'skill').includes(skill))assert(R.select(s,'equip',skill));
      s.treasures.levels[relic]=1;
      assert.equal(V.stage(s,id,route),3);
      checked++;
    }
  }
  assert.equal(checked,483);
});
