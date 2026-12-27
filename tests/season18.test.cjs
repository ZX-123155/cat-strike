'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const f of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])require('../game/'+f+'.js');
const {Sim:S,Market:M,Bosses:B,Growth:G,Rogue:R}=window;
require('./fixture20.cjs').fullRoster(S);
const make=(mode='survival',seed=17)=>S.create(mode,'dock',5,'attack',seed,'normal');
const tick=(s,t=1/60,input={})=>S.step(s,input,t);
function buyPhase(s){
  for(const a of s.actors)a.dead=true;
  tick(s);
  assert.equal(s.phase,'buy');
}
function next(s){assert(S.closeShop(s));tick(s,3);assert.equal(s.phase,'fight');}
test('每个格子可独立锁定，跨刷新和换波保留位置、价格，满锁不扣费，购买自动解锁',()=>{
  for(let mask=1;mask<64;mask++){
    const s=make('survival',mask+50),p=s.player;
    buyPhase(s);
    const cards=M.items(s);
    assert.equal(cards.length,6);assert(cards[2].price>0);
    p.money=0;
    cards.forEach((c,i)=>{if(mask>>i&1)assert.match(S.buy(s,'lock:'+c.id),/已锁定/);});
    assert.equal(S.buy(s,cards[2].id),'当前无法购买');
    p.money=50000;
    S.buy(s,'refresh');
    assert.equal(p.money,mask===63?50000:49900);
    const check=()=>{
      const items=M.items(s);
      assert.equal(new Set(items.map(o=>o.id)).size,6);
      for(let i=0;i<6;i++)if(mask>>i&1){
        assert.equal(items[i].id,cards[i].id);
        assert.equal(items[i].price,cards[i].price);
        assert(items[i].locked&&!items[i].sold);
      }
    };
    check();next(s);
    assert.equal(S.buy(s,'lock:'+cards[0].id),'当前无法购买');
    s.xp.points=s.xp.next;M.draft(s);
    assert(s.xp.choices.every(c=>!s.market.offers.some(o=>o.locked&&o.id===c.id)));
    assert(S.claim(s,s.xp.choices[0].id));
    buyPhase(s);check();
    for(const c of M.items(s).filter(o=>o.locked)){
      const before=p.money;
      S.buy(s,c.id);
      assert.equal(before-p.money,c.price,c.id);
      const row=M.items(s).find(o=>o.id===c.id);
      assert(row.sold&&!row.locked&&!M.lock(s,c.id));
    }
  }
});
test('锁定后可解锁，重新抽签不继续占用上波库存',()=>{
  const s=make();buyPhase(s);const old=s.market.offers[2];
  S.buy(s,'lock:'+old.id);assert(old.locked);
  S.buy(s,'lock:'+old.id);assert(!old.locked);
  S.buy(s,'track:off');S.buy(s,'refresh');
  assert.notEqual(old.id,s.market.offers[2].id);
});
test('真实射击按兵种掉经验。离得远不收取，走近吸取，不穿墙，未拾取跨波留存',()=>{
  const s=make(),p=s.player;
  for(const a of s.actors)a.cd=200;
  s.freeze=20;
  s.map={...s.map,elev:null,terrain:null,grid:s.map.grid.map((row,y)=>row.map((v,x)=>+(x===0||y===0||x===s.map.w-1||y===s.map.h-1)))};
  s.fields.clear();
  Object.assign(p,{x:2.5,y:18.5,a:0,pitch:0});
  for(const [i,kind] of ['grunt','elite','boss'].entries()){
    const a=s.actors[i];
    Object.assign(a,{kind,x:8.5+i,y:p.y,hp:1,maxHp:100,shield:0});
    p.pitch=S.aimAt(s,a,'body');
    tick(s,1/60,{fire:true});tick(s,.25);assert(a.dead);
  }
  assert.deepEqual(s.xpOrbs.map(o=>o.amount),[10,32,120]);
  assert.equal(s.xp.points,0);
  buyPhase(s);next(s);assert.equal(s.xpOrbs.length,3);
  s.map={...s.map,elev:null,terrain:null,grid:s.map.grid.map(row=>row.slice())};s.map.grid[18][7]=1;
  p.x=6.8;s.freeze=10;tick(s,.8);
  assert.equal(s.xp.points,0);
  s.map.grid[18][7]=0;tick(s,.8);
  assert.equal(s.xp.points,10);
  assert.equal(s.xpOrbs.length,2);
});
test('升级三选一冻结战斗，独立随机数，连续升级不丢经验，三类奖励均不花钱',()=>{
  for(const k of [0,1,2]){
    const s=make(),p=s.player; p.money=1337;
    const seed=s.seed;
    s.xpOrbs.push({x:p.x,y:p.y,amount:160,age:1});
    tick(s);
    assert.equal(s.seed,seed);
    const now=s.time;
    assert(S.frozen(s)&&!S.canBuy(s)&&!S.closeShop(s));
    assert(!S.claim(s,'not-offered'));
    const price=s.market.rng;
    let count=0,prev=0;
    while(s.xp.choices.length){
      assert(++count<=4);
      assert.equal(s.xp.level,count+1);
      assert(s.xp.next>prev);prev=s.xp.next;
      const choices=s.xp.choices;
      assert.deepEqual(choices.map(o=>o.kind),['growth','special','skill']);
      assert(choices.every(o=>o.explain&&o.name));
      tick(s,10,{fire:true,forward:1});
      assert.equal(s.time,now);
      const pick=choices[k];
      assert(S.claim(s,pick.id));assert.equal(p.money,1337);
      const owner=[s.growth,s.gadgets,s.rogue][k];
      assert.equal(owner.levels[pick.id],pick.level);
      if(k===2)assert(R.loadout(s,'skill').includes(pick.id));
    }
    assert.equal(count,3);assert.equal(s.xp.points,2);
    assert.equal(s.market.rng,price);assert(!S.frozen(s));
    tick(s);assert(s.time>now);
  }
});
test('耗尽所有可升级项目仍发三张有效补给卡，不重复领取',()=>{
  const s=make();
  for(const id of Object.keys(s.growth.levels))s.growth.levels[id]=10;
  for(const id of Object.keys(R.skill))s.rogue.levels[id]=3;
  for(const id of Object.keys(s.gadgets.levels))s.gadgets.levels[id]=1;
  s.xp.points=36;M.draft(s);assert.equal(s.xp.choices.length,3);
  assert(S.claim(s,'xpCash'));assert.equal(s.player.money,500);assert(!S.claim(s,'xpCash'));
});
test('玩家成为母体后被普通枪击倒，以正常速度等满 4 秒，满血回场且能重新移动',()=>{
  const s=make('bio',11),p=s.player;
  tick(s,10);
  assert.equal(p.kind,'mother');
  Object.assign(p,{x:2.5,y:11.5,hp:1});
  Object.assign(s.actors.find(b=>!b.team),{x:5.5,y:11.5,a:Math.PI,cd:0});
  for(let i=0;i<300&&!p.dead;i++)tick(s);
  assert(p.dead&&p.reviveAt);
  const down=s.time;
  assert(Math.abs(p.reviveAt-down-4)<1e-6);
  tick(s,3.98,{forward:1});
  assert(p.dead&&Math.abs(s.time-down-3.98)<1e-6);
  tick(s,.03);
  assert(!p.dead&&!p.reviveAt);
  assert.deepEqual([p.kind,p.weapon,p.hp,p.maxHp,p.suppression],['mother','claw',2200,2200,0]);
  const x=p.x,y=p.y;
  tick(s,.04,{forward:1});
  assert(Math.hypot(p.x-x,p.y-y)>.01);
});
function finalMother(){
  const s=make('bio'),p=s.player;S.buy(s,'rifle');tick(s,10);
  const a=s.actors.find(o=>o.team===2);
  assert(a&&s.timer===180);
  for(const b of s.actors){b.dead=b!==a;b.cd=999;}
  Object.assign(p,{x:2.5,y:11.5,a:0});
  Object.assign(a,{x:3.6,y:11.5,hp:1});
  tick(s);p.pitch=S.aimAt(s,a,'body');
  return {s,p,a};
}
test('仅存母体被普通枪击倒不提前结束，4秒复活且不在身旁，仍可重复复活',()=>{
  const {s,p,a}=finalMother();
  for(let i=0;i<2;i++){
    Object.assign(a,{x:3.6,y:11.5,hp:1,cd:100});
    tick(s,1/60,{fire:true});
    assert(a.dead&&a.reviveAt);assert.equal(s.phase,'fight');assert(s.canHero);
    tick(s,3.98);assert(a.dead);
    tick(s,.02);assert(!a.dead);assert.equal(a.hp,2200+i*200);assert.equal(a.reviveAt,0);
    assert(Math.hypot(p.x-a.x,p.y-a.y)>5);
  }
});
test('小刀、英雄的副武器、剑气、榴弹击杀都可终结，决定第12分',()=>{
  for(const weapon of ['knife','pistol','blade','launcher']){
    const {s,p,a}=finalMother();s.score=[11,11];
    if(weapon!=='knife')assert(S.awaken(s,weapon==='launcher'?'launcher':'blade'));
    if(weapon==='blade')a.x=7;
    tick(s,1/60,{switchTo:weapon,fire:true});
    tick(s,.6);
    assert.equal(s.phase,'end',weapon);
    assert.equal(a.reviveAt,0);
    assert.deepEqual(s.score,[12,11]);assert(s.won);
  }
});
test('感染方先到12分胜，重生倒计时不能越过180秒回合边界',()=>{
  const {s,p,a}=finalMother();s.timer=.1;
  tick(s,1/60,{fire:true});assert(a.reviveAt);
  tick(s,.1);assert.equal(s.phase,'between');assert.equal(a.reviveAt,0);
  tick(s,4);assert.equal(s.phase,'buy');assert(!p.dead&&!p.reviveAt);
  s.score=[9,11];tick(s,10);for(const b of s.units)b.team=2;
  tick(s);assert.equal(s.phase,'end');assert.deepEqual(s.score,[9,12]);
});
