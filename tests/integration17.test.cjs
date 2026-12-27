// 可重复交火。只布置位置、库存和血量，扣弹、命中、事件和奖励均走正式入口。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const file of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  require('../game/'+file+'.js');
}
const {Sim:S,Rogue:R,Gadgets:D,Bounty:B}=window;
require('./fixture20.cjs').fullRoster(S);
const step=(s,input={},dt=1/60)=>S.step(s,input,dt);
function field(s){
  const m=s.map;
  s.map={...m,elev:null,terrain:null,grid:m.grid.map((row,y)=>row.map((_,x)=>Number(!x||!y||x===m.w-1||y===m.h-1)))};
  s.fields.clear();
  Object.assign(s.player,{x:8.5,y:8.5,a:0,pitch:0});
}
function world(ids=[],weapon='pistol',seed=0) {
  const s=S.create('survival','dock',5,'attack',seed,'easy'),p=s.player;
  field(s);
  D.end(s);s.phase='buy';p.money=100000;
  for(const id of ids){
    if(id.startsWith('gd'))assert.match(D.buy(s,id),/^已获得/,id);
    else assert(R.acquire(s,id),id);
  }
  s.phase='fight';
  if(weapon!=='pistol'){
    const w=S.weapons[weapon];
    p.stock[weapon]={ammo:w.mag,reserve:w.mag*4};
    p.owned.push(weapon);
    p.weapon=weapon;p.slots[w.slot]=weapon;
  }
  const [a,b]=s.actors;
  s.actors.forEach((t,i)=>Object.assign(t,{kind:'grunt',a:Math.PI,x:13.5,y:8.5+i*2,
    hp:5000,maxHp:5000,cd:30,shield:0,dead:false,team:1}));
  R.begin(s);D.begin(s,{});
  s.freeze=12;
  return {s,p,a,b};
}
function lane(mode='bomb',size=5,seed=17){
  const s=S.create(mode,mode==='bomb'?'mill':'dock',size,'attack',seed,'normal'),p=s.player;
  p.money=9000;
  S.buy(s,'rifle');
  step(s,{},10);
  assert.equal(s.phase,'fight');
  field(s);
  s.actors.forEach((t,i)=>Object.assign(t,{x:1.5+i%6,y:1.5+Math.floor(i/6),cd:30}));
  const a=s.actors.find(t=>t.team!==p.team);
  Object.assign(a,{x:12.5,y:8.5,a:Math.PI});
  return {s,p,a};
}

test('短炮所有命中先算直击，命中附伤和击败附伤均不扣减爆头赏金',()=>{
  for(const id of ['none','gdHeadDarts','chain','gdDynamite']){
    const {s,p,a,b}=world(['ambush',...id.startsWith('gd')?[id]:[]],'shorty');
    a.y=8.3;a.hp=id==='gdDynamite'?1:10000;b.y=8.9;b.hp=1;
    if(id==='chain')s.growth.levels.chain=3;
    p.pitch=S.aimAt(s,a,'head');const money=p.money;
    step(s,{fire:true});
    const n=id==='gdDynamite'?2:1;
    assert.equal(p.lastShot.hits,2,id);
    assert.equal(p.lastShot.bonus,35,'天赋加伤与金币分开记');
    assert.equal(p.lastShot.headGold,n*100);
    assert.equal(s.headGold,n*100);
    assert.equal(p.money-money,n*300);
    if(id.startsWith('gd'))assert.equal(s.gadgets.procs[id],1);
    assert.equal(p.kills,n);
    assert(!s.feed);
  }
});
test('另一靶直接命中后还存活，已入队的二次伤害照常补算且不奖爆头',()=>{
  function shot(add,hp=1000){
    const {s,p,a,b}=world(['ambush',...add?['gdDynamite']:[]],'shorty');
    a.y=8.3;a.hp=1;b.y=8.9;b.hp=hp;
    p.pitch=S.aimAt(s,a,'head');step(s,{fire:true});return {p,b};
  }
  const base=shot(false),traced=shot(true);
  assert.equal(base.b.hp-traced.b.hp,20);
  const {p,b}=shot(true,1010-base.b.hp);
  assert(b.dead&&p.kills===2);
  assert.equal(p.lastShot.headGold,100);
});
test('风铃续时保留通缉令与猫铃各自的等级与到期时间',()=>{
  const {s,p,a}=world(['ambush','bell','capWarrant','capWarrant','capWarrant','gdBell']);
  s.freeze=0;step(s,{fire:true});
  assert.deepEqual(p.lastShot.applied,['bell','capWarrant']);
  assert.deepEqual(s.rogue.lit,['ambush','bell','capWarrant']);
  step(s,{},.22);step(s,{fire:true});
  assert.equal(a.marks.bell.time,4);assert.equal(a.expose,.19);
  assert(Math.abs(a.marks.capWarrant.time-3.46333)<.001);assert.equal(s.gadgets.procs.gdBell,1);
  step(s,{},3.5);assert.equal(a.expose,.12);step(s,{},.51);assert.equal(a.bell,0);
});
test('联动只显示已执行的弹头，满血无伤塔和无后排目标时不会误报',()=>{
  const {s,p}=world(['ambush','pawFresh','acid','mend','pierce']);
  step(s,{fire:true});
  assert.deepEqual(p.lastShot.talents,['ambush','pawFresh']);
  assert.deepEqual(p.lastShot.rounds,['acid','mend','pierce']);
  assert.deepEqual(p.lastShot.applied,['acid']);
  assert.deepEqual(s.rogue.lit,['ambush','pawFresh','acid']);
});
test('压簧装入末发不锁枪、不算手动换弹，真换弹可领取钱袋一次',()=>{
  for(const auto of [true,false]){
    const {s,p}=world(auto?['ambush','capFill','gdRefillCoin']:['gdRefillCoin']);
    p.ammo=1;p.reserve=auto?1:12;
    const money=p.money;
    if(auto){
      step(s,{fire:true},.37);assert(p.lastShot.time>.3&&p.lastShot.time<.36);
      assert.equal(p.reload,0);
    }else{step(s,{fire:true});step(s,{reload:true});}
    step(s,{},1.55);
    assert.deepEqual([p.loads,p.ammo,p.reserve,p.money-money,s.gadgets.procs.gdRefillCoin||0],
      auto?[0,0,0,0,0]:[1,12,0,25,1]);
  }
});
test('反伤击败首领时，守护悬赏必须计入同次反击的失血',()=>{
  const s=S.create('survival','dock',5,'attack',2,'normal'),p=s.player;
  for(let i=0;i<4;i++){
    s.actors.forEach(a=>a.dead=true);
    step(s);
    if(i<3){assert(S.closeShop(s));step(s,{},3);}
  }
  p.money=5000;S.buy(s,'bounty:guard');
  assert.match(D.buy(s,'gdCloseSaw'),/^已获得/);assert(S.closeShop(s));step(s,{},3);
  field(s);const boss=s.actors.find(a=>a.kind==='boss');s.actors.forEach(t=>t.dead=t!==boss);
  assert.equal(boss.bossId,'bear');
  Object.assign(p,{x:4.5,y:4.5,armor:0});Object.assign(boss,{x:6,y:4.5,hp:1,cd:2.5});
  p.debuffs.burn=p.debuffs.poison=2.25;step(s,{},8);
  assert.equal(s.phase,'buy');assert.equal(s.gadgets.procs.gdCloseSaw,1);assert.equal(p.hp,68);
  assert.equal(s.clearGold,255);assert.equal(B.view(s).result.reason,'failed');
});

test('三档人数完整播报、只留三条、加速观战时按真实时间保留 4.5 秒',()=>{
  for(const size of [5,10,20]){
    const {s,p}=lane('bomb',size);
    assert.equal(new Set(s.units.map(u=>u.callsign)).size,2*size);
    const rivals=s.actors.filter(t=>t.team!==p.team);
    for(const e of rivals.slice(0,4)){
      Object.assign(e,{x:12.5,y:8.5,a:Math.PI,hp:1,armor:0});
      p.pitch=S.aimAt(s,e,'head');p.cd=0;p.bloom=0;p.a=0;
      step(s,{fire:true});
    }
    assert.equal(p.kills,4);
    assert.deepEqual(s.feed.map(x=>x.to),rivals.slice(1,4).reverse().map(t=>t.callsign));
    assert(s.feed.every(x=>x.ally&&x.head&&x.from==='你'&&x.personal&&x.weapon==='rifle'&&!x.infected));
    p.dead=true;
    step(s,{},.68);
    assert.equal(s.feed.length,3);
    assert(s.time-s.feed[0].time>4.5);
    for(const e of s.actors)e.cd=100;
    // 分步走过观战和回合结算。观战中出现胜负时内核会提前结束当前帧。
    for(let k=0;k<40;k++)step(s,{},.1);
    assert(!s.feed.length);
    const quiet=lane('bomb',size);
    quiet.a.hp=1;step(quiet.s,{fire:true});
    step(quiet.s,{},4.48);assert.equal(quiet.s.feed.length,1);
    step(quiet.s,{},.03);assert.equal(quiet.s.feed.length,0);
  }
});
test('生化母体抽中和护甲挡爪均不播报，真实感染按转阵营前记录爪击和名字',()=>{
  const {s,p,a}=lane('bio');
  assert(!s.feed.length);assert.equal(a.kind,'mother');
  a.x=9.1;a.cd=0;p.armor=25;
  step(s);
  assert.equal(p.armor,0);assert.equal(p.team,0);assert(!s.feed.length);
  a.cd=0;step(s);
  const f=s.feed[0];assert(f.infected&&!f.head&&!f.ally&&f.personal);
  assert.deepEqual([f.fromTeam,f.toTeam,f.weapon,f.to,f.from,p.team],[2,0,'claw','你',a.callsign,2]);
});
test('生化枪击使用开火时的武器，回合切换后清空',()=>{
  const {s,p,a}=lane('bio');
  a.hp=1;p.pitch=S.aimAt(s,a,'head');step(s,{fire:true});
  assert.equal(s.phase,'fight');assert(a.reviveAt>s.time);const [f]=s.feed;
  assert(f.ally&&f.personal&&f.head&&!f.infected);
  assert.deepEqual([f.from,f.to,f.fromTeam,f.toTeam,f.weapon],['你',a.callsign,0,2,'rifle']);
  s.timer=1/60;step(s);assert.equal(s.phase,'between');step(s,{},4);assert.equal(s.phase,'buy');assert(!s.feed.length);
});

test('扩容从六格逐级买到十级，枪店补弹、换装、新枪、手动装填、特殊武器容量一致',()=>{
  const s=S.create('survival','dock',5,'attack',21,'easy'),p=s.player;
  s.actors.forEach(a=>a.dead=true);step(s);
  p.ammo=3;p.money=250000;
  const buy=require('./market-fixture.cjs');
  for(let i=1;i<=10;i++){
    buy(s,'capacity');
    assert.equal(p.magBoost,12*i);
    for(const [id,w] of Object.entries(S.weapons)){
      const expected=Number.isFinite(w.price)?Math.ceil(w.mag*(100+12*i)/100):w.mag;
      assert.equal(S.capacity(p,id),expected,id);
    }
    assert.equal(p.stock.pistol.ammo,S.capacity(p,'pistol')-9);
    assert.equal(p.stock.pistol.reserve,48);
    if(i===1){
      S.buy(s,'rifle');assert.equal(p.ammo,34);assert.equal(p.reserve,136);
      p.ammo-=7;
    }
  }
  assert.deepEqual([p.ammo,p.reserve,p.stock.pistol.ammo],[59,136,18]);
  S.buy(s,'hmg');assert.equal(p.ammo,220);p.reserve=20000;p.ammo=2;
  S.buy(s,'ammo');
  assert.equal(p.ammo,220);assert.equal(p.reserve,20880);
  assert.equal(p.stock.pistol.ammo,27);
  S.buy(s,'rifle');assert.equal(p.ammo,66);assert.equal(p.reserve,400);
  assert.equal(S.capacity(p,'rocket'),5);
  assert(S.closeShop(s));step(s,{},3);
  p.ammo=6;step(s,{reload:true});step(s,{},1.7);
  assert.deepEqual([p.ammo,p.reserve],[66,340]);
});
test('沿用基础生命并按分段基数累加，难度只影响数量、收益与攻击',()=>{
  const base={grunt:50,shield:72,runner:42,drone:36,medic:58,sniper:56,flamer:54,bomber:62,elite:125,boss:650,toxic:50,frost:52};
  assert.deepEqual(Object.keys(base).sort(),Object.keys(S.enemies).sort());
  for(const kind of Object.keys(base))for(const wave of [1,2,5,10,30,60,100]){
    const rate=wave<=20?100+10*(wave-1):wave<=40?290+20*(wave-20):690+30*(wave-40);
    const expected=Math.round(base[kind]*rate*(kind==='boss'?9:3)/100);
    assert.equal(window.Growth.enemy(wave,kind).hp,expected,kind+' '+wave);
  }
});
test('困难档爆破步枪爆头一发穿过满甲，生存步枪仍按头部倍率结算',()=>{
  const {s,p,a}=lane('bomb');
  s.difficulty='hard';a.hp=100;a.armor=50;
  p.pitch=S.aimAt(s,a,'head');step(s,{fire:true});
  assert.equal(p.lastShot.damage+p.lastShot.absorbed,156);
  assert(a.dead&&s.feed[0].head);assert.equal(p.kills,1);
  const f=world([],'rifle');
  f.p.pitch=S.aimAt(f.s,f.a,'head');step(f.s,{fire:true});
  assert.equal(f.p.lastShot.damage,S.impactPower(S.weapons.rifle,'head',5));
});
