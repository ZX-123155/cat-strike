// 覆盖独立 HTML 所用的真实规则。靶位只固定坐标、冷却和血量，命中、结算、道具全走游戏入口。
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
global.window={};
for(const file of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']) require('../game/'+file+'.js');
const {Sim,Growth}=window;
require('./fixture20.cjs').fullRoster(Sim);
const dt=1/60;
const start=(level='normal',seed=741,map='dock')=>Sim.create('survival',map,5,'attack',seed,level);
const frame=(s,input={},seconds=dt)=>Sim.step(s,input,seconds);
const close=s=>{assert(Sim.closeShop(s));frame(s,{},3);assert.equal(s.phase,'fight');};
function near(s,kind,x=s.player.x,y=s.player.y) { s.drops.push({kind,x,y,life:36}); }
function forceStore(s) {
  s.actors.forEach(a=>{a.dead=true;a.hp=0;});
  frame(s);
  assert.equal(s.phase,'buy');
}
function range(n=2) {
  const s=start(),p=s.player;
  // 30 格封闭训练厅，保留内核碰撞与可见性判定。
  const m=s.map;
  const grid=m.grid.map((r,y)=>r.map((_c,x)=>Number(!x||!y||x===m.w-1||y===m.h-1)));
  s.map=Object.assign({},m,{elev:null,terrain:null,grid});
  s.fields.clear();
  Object.assign(p,{x:2.5,y:5.5,a:0,pitch:0});
  s.actors=s.actors.slice(0,n);
  s.actors.forEach((a,i)=>Object.assign(a,{x:5.5+i*2,y:5.5,hp:1000,maxHp:1000,cd:100}));
  s.units=[p,...s.actors];
  s.alive=[1,n];
  return s;
}

test('四档首波、过波与单兵奖励真实结算，六图后期出兵可以容纳 57 名敌人',()=>{
  for(const [id,n,reward,clear] of [['easy',5,200,300],['normal',7,170,255],['hard',10,140,210],['impossible',15,100,150]]) {
    const s=start(id);
    assert.equal(s.actors.length,n);
    s.actors[0].hp=1;
    frame(s,{fire:true});
    assert.equal(s.player.money,reward);
    forceStore(s);
    assert.equal(s.player.money,clear+reward);
    assert.equal(s.clearGold,clear);
    for(const map of ['dock','town','pine','market','reef','park']) {
      const game=start(id,214,map);
      for(let w=1;w<=22;w++) {
        const units=game.actors;
        const count=Math.round(n*Growth.wavePercent(w)/100),easy=Math.round(count*5/n);
        assert.equal(units.length,count);
        assert.equal(new Set(units.map(a=>a.x+','+a.y)).size,units.length);
        assert.equal(units.filter(a=>a.kind==='boss').length,Number(w%5===0));
        const gap=c=>Math.hypot(c.x-game.player.x,c.y-game.player.y);
        if(w>1){
          const rear=units.slice(easy);
          assert.ok(units.every(a=>gap(a)>=6),'倒计时结束后不能贴身出生');
          const used=new Set(units.slice(0,easy).map(a=>a.x+','+a.y));
          const m=game.map,nav=game.fields.get(~(Math.floor(game.player.y)*m.w+Math.floor(game.player.x)));
          const far=game.cells.filter(c=>gap(c)>=6&&gap(c)<=18&&nav[Math.floor(c.y)*m.w+Math.floor(c.x)]<=24&&!used.has(c.x+','+c.y))
            .map(gap).sort((a,b)=>b-a);
          const limit=Math.min(14,far[rear.length-1]||0);
          assert.ok(rear.every(a=>gap(a)>=limit),'增援应从外围进场');
        }
        for(const a of units) {
          const stats=Growth.enemy(w,a.kind);
          assert.equal(a.damage,Math.round(stats.damage*(id==='impossible'?1.32:1)));
          assert.equal(game.map.grid[Math.floor(a.y)][Math.floor(a.x)],0);
        }
        forceStore(game);
        Object.assign(game.player,game.cells[w*41%game.cells.length]);
        close(game);
      }
    }
  }
});
test('枪械槽只容许在商店替换，备弹无上限、补满当前弹匣、切回不刷子弹',()=>{
  const s=start(),p=s.player;
  forceStore(s);
  p.money=50000;
  for(const id of ['smg','rifle','mg','hmg','sniper','frenzy','shorty','sheriff']) {
    const before=p.money;
    Sim.buy(s,id);
    assert.equal(p.money,before-Sim.weapons[id].price);
    assert.equal(p.weapon,id);
    assert.equal(Sim.slots(p)[Sim.weapons[id].slot],id);
  }
  assert.deepEqual(Sim.slots(p),{primary:'sniper',secondary:'sheriff',melee:'knife'});
  p.ammo=1; p.reserve=200001;
  const cash=p.money;
  Sim.buy(s,'frenzy');Sim.buy(s,'sheriff');
  assert.deepEqual([p.ammo,p.reserve,p.money],[1,200001,cash]);
  p.reload=.5;
  for(let i=0;i<4;i++) Sim.buy(s,'ammo');
  assert.deepEqual([p.ammo,p.reserve,p.reload,p.money],[6,200097,0,cash-600]);
  assert.equal(p.stock.smg.reserve,30*20);
  close(s);
  frame(s,{switchTo:'frenzy'});assert.equal(p.weapon,'sheriff');
  frame(s,{slot:'primary'});assert.equal(p.weapon,'sniper');
  frame(s,{switchTo:'mg'});assert.equal(p.weapon,'sniper');
  frame(s,{slot:'secondary'});assert.equal(p.weapon,'sheriff');
  assert.equal(p.reserve,200097);
});
test('枪械火力、移动速度和衰减分区可区分，短炮按近身、远射和遮挡结算真实 15 弹丸',()=>{
  const w=Sim.weapons;
  assert(w.smg.speed>w.rifle.speed&&w.smg.interval<w.rifle.interval);
  assert(w.mg.speed>w.hmg.speed&&w.mg.damage<w.hmg.damage);
  assert(w.pistol.speed===w.frenzy.speed&&w.sheriff.speed===w.shorty.speed);
  assert(w.pistol.speed>w.sheriff.speed);
  for(const [id,d,parts] of [['sheriff',2,[159,55,46]],['sheriff',13,[145,50,42]],['frenzy',9,[63,21,17]],
    ['shorty',3,[12,6,5]],['shorty',7,[6,3,2]],['pistol',17,[66,22,18]],['smg',10,[38,19,12]]]) {
    assert.deepEqual(['head','body','feet'].map(k=>Sim.impactPower(w[id],k,d)),parts);
  }
  function shot(distance,wall) {
    const s=start('easy');forceStore(s);Sim.buy(s,'shorty');close(s);
    const a=s.actors.find(b=>b.kind==='grunt'),p=s.player;
    s.map=Object.assign({},s.map,{elev:null,terrain:null,grid:s.map.grid.map(r=>r.slice())});
    Object.assign(p,{x:2.5,y:1.5,a:0,pitch:0});
    Object.assign(a,{x:2.5+distance,y:1.5,hp:1000,cd:80});
    s.actors=[a];s.units=[p,a];
    if(wall)s.map.grid[1][4]=1;
    frame(s,{fire:true});
    assert.equal(p.ammo,1);assert.equal(p.lastShot.damage,1000-a.hp);
    return p.lastShot.damage;
  }
  assert.equal(shot(.9,false),165);assert(shot(9,false)<80);assert.equal(shot(4,true),0);
});
test('闪电链恰好跳三次，优先近邻、递减、互不重复，不穿墙或再触发中毒',()=>{
  const s=range(5);
  Object.assign(s.growth.levels,{chain:10,poison:2});
  frame(s,{fire:true});
  assert.deepEqual(s.actors.map(a=>a.hp),[974,979,984,988,1000]);
  assert.deepEqual(s.actors.map(a=>a.poison),[4,0,0,0,0]);
  assert.equal(s.effects.filter(e=>e.kind==='chain').length,3);
  const t=range(3);t.growth.levels.chain=10;t.map.grid[5][6]=1;
  frame(t,{fire:true});
  assert(!t.effects.length);
  assert.deepEqual(t.actors.map(a=>a.hp),[974,1000,1000]);
});
test('反伤按实际损失生命结算，反杀不递归，不触发吸血、暴击和闪电链',()=>{
  const s=range(), p=s.player, a=s.actors[0];
  Object.assign(s.growth.levels,{thorns:10,crit:10,chain:10,leech:10});
  Object.assign(a,{kind:'runner',x:p.x+.75,cd:0,damage:20,hp:20});
  p.armor=12;
  frame(s);
  assert.deepEqual([p.hp,p.armor,a.hp,p.kills,p.money],[92,0,0,1,187]);
  assert.deepEqual(s.effects.map(e=>e.kind),['thorns']);
  assert.equal(s.actors[1].hp,1000);
});
test('自爆兵引信有躲避窗口，可伤友军、不可穿墙，时停不推进引信，玩家能移动开火',()=>{
  const s=range(4), [b,friend,blocked]=s.actors;
  Object.assign(b,{x:3.5,kind:'bomber',charge:.2,damage:52});
  Object.assign(friend,{x:4.2,hp:20});
  Object.assign(blocked,{x:3.5,y:7.5,hp:20});
  s.map.grid[6][3]=1;
  near(s,'freeze');
  const before=s.player.y;
  frame(s,{right:1,fire:true},.25);
  assert(s.player.y>before && s.player.ammo<12);
  frame(s,{},4.75);
  assert.equal(s.freeze,0);
  assert.equal(b.charge,.2);assert.equal(b.cd,100);
  assert(!b.dead&&!friend.dead);
  frame(s,{},.65);assert(!b.dead);
  frame(s,{},.06);
  assert(b.dead&&friend.dead&&!blocked.dead);
  assert.equal(s.player.kills,0);
  assert(s.player.hp<100);
  const t=range();Object.assign(t.actors[0],{kind:'bomber',x:3.6,hp:20,charge:.88});
  frame(t,{fire:true});frame(t,{},1);
  assert.equal(t.player.hp,100);assert.equal(t.player.kills,1);
});
test('弹药不穿墙，磁吸提高拾取距离，清波回收普通包，稀有道具跨商店继续',()=>{
  const s=range(),p=s.player;
  const stock=p.reserve;
  near(s,'ammo',p.x+2.3);frame(s);assert.equal(p.reserve,stock);
  s.growth.levels.magnet=4;
  s.map.grid[5][3]=1;frame(s);assert.equal(p.reserve,stock);
  s.map.grid[5][3]=0;frame(s);assert.equal(p.reserve,stock+12);
  near(s,'freeze',p.x+8);near(s,'ammo',p.x+8);
  forceStore(s);assert.equal(p.reserve,stock+24);assert.equal(s.drops.length,1);
  const life=s.drops[0].life;
  frame(s,{},600);close(s);assert.equal(s.drops[0].life,life);
});
test('清图炸弹无遗漏，不刷掉落、不消耗同帧子弹，计分只发生一次',()=>{
  const s=range(4),p=s.player;
  s.actors[2].kind='boss';s.actors[2].hp=8000;
  s.map.grid[5][6]=1;
  const seed=s.dropSeed;
  near(s,'nuke');frame(s,{fire:true});
  assert.deepEqual([s.phase,p.kills,p.ammo,s.nuked,s.drops.length,s.dropSeed],['buy',4,12,4,0,seed]);
  assert.equal(p.money,170*3+935+255);
  frame(s,{fire:true},3);assert.equal(p.money,170*3+935+255);
});
test('火箭筒只有 5 发，飞行时切枪或最后一发自动回主武器不吞伤害，穿墙无效',()=>{
  for(const primary of ['rifle','hmg','']) {
    const s=start(),p=s.player;
    forceStore(s);
    p.money=8500;
    if(primary)Sim.buy(s,primary);
    close(s);
    const map=s.map;
    const grid=map.grid.map((r,y)=>r.map((_c,x)=>Number(!x||!y||x===map.w-1||y===map.h-1)));
    s.map=Object.assign({},map,{elev:null,terrain:null,grid});s.fields.clear();
    Object.assign(p,{x:2.5,y:5.5,a:0,pitch:0});
    const held=p.weapon;
    p.ammo--;const original=Object.assign({},p.stock[held]);
    near(s,'crate');
    for(const [i,a] of s.actors.entries()){
      if(i>2){a.dead=true;continue;}
      Object.assign(a,{x:7.5,y:[5.5,6.6,8.5][i],hp:10000,maxHp:10000,cd:200,kind:'grunt'});
    }
    grid[7][6]=grid[7][7]=grid[7][8]=1;
    const [a,b,c]=s.actors;
    frame(s);assert.deepEqual([p.weapon,p.ammo,p.reserve],['rocket',5,0]);
    frame(s,{slot:'secondary'});assert.equal(p.weapon,'pistol');
    frame(s,{slot:'primary'});assert.equal(p.weapon,'rocket');
    frame(s,{fire:true});
    assert.equal(s.projectiles[0].kind,'rocket');
    assert.equal(p.ammo,4);
    frame(s,{slot:'melee'},.33);
    assert.equal(p.weapon,'knife');
    assert.equal(a.hp,9520);assert(b.hp<10000&&b.hp>a.hp);assert.equal(c.hp,10000);
    assert(s.effects.some(e=>e.kind==='detonation'));
    frame(s,{slot:'primary'},.45);
    for(let left=3;left>=0;left--){
      Object.assign(a,{x:7.5,y:5.5});
      const hp=a.hp;
      frame(s,{fire:true});
      assert.equal(s.projectiles.length,1);
      if(left)assert.equal(p.ammo,left);
      else {
        assert.equal(p.weapon,held);
        assert.equal(p.slots.primary,primary);
        assert(!p.owned.includes('rocket'));assert(!p.stock.rocket);
        assert.deepEqual(p.stock[held],original);
      }
      frame(s,{},.75);assert.equal(a.hp,hp-480);
    }
  }
});
test('不能用商店或拾取物续火箭，第二个箱子保留，波间重新配装不会吞临时武器',()=>{
  const s=start(),p=s.player;
  near(s,'crate');frame(s,{fire:true});
  near(s,'crate');near(s,'ammo');frame(s);
  assert.equal(s.drops.length,1);
  assert.equal(p.ammo,4);assert.equal(p.reserve,0);
  forceStore(s);p.money=9000;
  for (const id of ['smg','hmg','ammo','smg'])Sim.buy(s,id);
  assert.equal(p.previousPrimary,'smg');
  assert.equal(p.weapon,'rocket');assert.equal(p.ammo,4);assert.equal(p.reserve,0);
  assert.equal(p.stock.smg.reserve,240);
  close(s);assert.equal(p.weapon,'rocket');
  for(let i=0;i<4;i++) {
    frame(s,{fire:true});
    if(i<3)frame(s,{},.75);
  }
  assert.equal(p.weapon,'smg');
  frame(s);assert.equal(p.weapon,'rocket');assert.equal(p.ammo,5);
});
test('独立掉落随机流覆盖四种物品，分布区间合理，成绩和弹道不消耗掉落种子',()=>{
  const counts={ammo:0,freeze:0,crate:0,nuke:0};
  // 用实际攻击触发掉落，目标与下一名敌人间距足够，不会在此帧直接拾取。
  for(let i=0;i<4000;i++) {
    const s=start('easy',i);
    const before=s.dropSeed;
    Sim.target(s);Sim.items(s);Growth.items(s);
    assert.equal(s.dropSeed,before);
    s.actors[0].hp=1;
    frame(s,{fire:true});assert.equal(s.player.kills,1);
    assert.notEqual(s.dropSeed,before);
    if(s.drops.length) {
      assert.equal(s.drops.length,1);
      const loot=s.drops[0];counts[loot.kind]++;
      assert(loot.life>0);assert.equal(loot.x,s.actors[0].x);
    }
  }
  for(const {kind,odds} of Sim.lootTable)assert(Math.abs(counts[kind]-odds*.4)<Math.max(5,odds*.08),JSON.stringify(counts));
  assert(counts.ammo>counts.crate&&counts.crate>counts.freeze&&counts.freeze>counts.nuke&&counts.nuke>0);
});
test('清图优先，与时停、武器箱重叠时不浪费道具，下一波才触发',()=>{
  for(const order of [['freeze','nuke','crate'],['crate','freeze','nuke'],['nuke','crate','freeze']]){
    const s=start();
    for(const kind of order)near(s,kind);
    frame(s,{fire:true});
    assert.equal(s.phase,'buy');
    assert.equal(s.drops.length,2);assert.equal(s.freeze,0);
    assert.equal(s.player.weapon,'pistol');
    close(s);frame(s);assert.equal(s.drops.length,0);
    assert(s.freeze>4.9);assert.equal(s.player.ammo,5);
  }
});
test('速射按整匣的实际间隔生效，停火不攒射速，暴击不消耗敌军随机流',()=>{
  for(const id of ['mg','smg','hmg','frenzy'])for(const haste of [0,1,5,10]){
    const s=start('easy'),w=Sim.weapons[id],p=s.player;
    forceStore(s);p.money=9000;Sim.buy(s,id);close(s);
    s.growth.levels.haste=haste;
    s.freeze=40;p.pitch=.6;
    const shots=[];
    for(let i=0;i<1100 && p.ammo;i++) {
      const before=p.ammo;
      frame(s,{fire:true});
      if(before!==p.ammo)shots.push(i);
    }
    assert.equal(shots.length,w.mag);
    const ideal=(w.mag-1)*w.interval/(1+haste*.05);
    assert(Math.abs((shots.at(-1)-shots[0])*dt-ideal)<dt+1e-8,id+' '+haste);
    frame(s,{reload:true},5);
    frame(s,{fire:true});assert.equal(p.ammo,w.mag-1);
    assert(Math.abs(p.cd-w.interval/(1+haste*.05))<1e-8);
  }
  const a=range(),b=range();
  b.growth.levels.crit=10;
  frame(a,{fire:true});frame(b,{fire:true});
  assert.equal(a.seed,b.seed);assert.equal(a.shotSeed,b.shotSeed);
  assert.notEqual(a.critSeed,b.critSeed);
});

test('四种掉落均可由实际首杀产生，沿走廊步行就能拾取，无需修改库存或地图',()=>{
  for(const [kind,seed] of [['ammo',14],['crate',16],['freeze',155],['nuke',377]]) {
    const s=start('easy',seed),p=s.player;
    p.pitch=Sim.aimAt(s,s.actors[0],'head');
    frame(s,{fire:true,aim:true},.2);
    assert.equal(p.lastShot.headGold,100);
    assert.equal(p.kills,1);
    assert.equal(s.drops.length,1);
    assert.equal(s.drops[0].kind,kind);
    assert.deepEqual([p.ammo,p.reserve,p.money],[10,48,300]);
    frame(s,{forward:1},2.55);
    assert.equal(s.drops.length,0);
    if(kind==='ammo') assert.deepEqual([p.ammo,p.reserve],[10,60]);
    if(kind==='freeze') assert.ok(s.freeze>4.7&&s.freeze<5);
    if(kind==='nuke') assert.deepEqual([s.phase,s.nuked,p.kills,p.money],['buy',4,5,1400]);
    if(kind==='crate') {
      assert.deepEqual([p.weapon,p.ammo,p.reserve],['rocket',5,0]);
      frame(s,{tilt:.65,fire:true},3);
      assert.deepEqual([p.weapon,p.ammo,p.reserve],['pistol',10,48]);
      assert.ok(s.projectiles.some(q=>q.kind==='rocket'));
    }
  }
});
