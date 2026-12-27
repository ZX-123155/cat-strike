// 通过正常输入、交易和清波流程验证天赋。靶场只控制敌人的站位、血量与冷却。
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
global.window={};
for(const file of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])require('../game/'+file+'.js');
const {Sim:S,Rogue:R,Bounty:B}=window;
require('./fixture20.cjs').fullRoster(S);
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
  s.map={...m,elev:null,terrain:null,grid:m.grid.map((row,y)=>row.map((_,x)=>+(!x||!y||x===m.w-1||y===m.h-1)))};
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
test('天赋和弹头逐级收费，满级、换装、交易校验和重置',()=>{
  for(let seed=1;seed<=32;seed++){
    const s=create(seed),r=s.rogue,m=s.market;
    assert.equal(m.free,undefined);
    shop(s);
    const drawn=JSON.stringify(m.offers);
    assert(m.offers.every(o=>o.price>0));
    window.Market.open(s);frame(s);
    assert.equal(JSON.stringify(m.offers),drawn);
    for(const id of ['learn:constructor','learn:__proto__','equip:ambush','bounty:gear','learn:bogus'])S.buy(s,id);
    assert.equal(JSON.stringify(m.offers),drawn);
    next(s);shop(s);
    assert(m.offers.every(o=>o.price>0));
    s.player.money=30000;
    // 逐波买到第 37 波，再补齐其他已学项目，验证封顶后的库存。
    for(let w=2;w<=37;w++){
      if(w>2){next(s);shop(s);}
      let spent=0;
      const money=s.player.money;
      for(const k of ['skill','round']){
        const offer=m.offers.find(o=>o.kind===k);
        assert(offer);assert.equal(offer.price,260+140*offer.level);
        spent+=offer.price;
        const id=offer.id;S.buy(s,id);assert.equal(r.equipped[k],id);
        assert(offer.sold);assert.equal(S.buy(s,id),'当前无法购买');
      }
      if(w===2){
        S.buy(s,'refresh');
        for(const item of m.offers.filter(o=>o.kind==='skill'||o.kind==='round')){
          S.buy(s,item.id);
          spent+=item.price;
        }
        assert(m.offers.filter(o=>o.kind==='skill'||o.kind==='round').every(o=>o.sold&&o.price>0));
      }
      assert.equal(s.player.money,money-spent-(w===2?100:0));
    }
    for(const id of Object.keys(R.round)){
      while((r.levels[id]||0)<3)assert(R.acquire(s,id));
      assert.equal(r.levels[id],3);
    }
    next(s);shop(s);
    assert(!s.market.offers.some(o=>o.kind==='round'));
    const learned=Object.keys(R.skill).find(id=>r.levels[id]);
    for(const id of [learned,'fish']){
      if(R.loadout(s,R.info(id).kind).includes(id))S.buy(s,'equip:'+id);
      S.buy(s,'equip:'+id);
    }
    assert.deepEqual(r.equipped,{skill:learned,round:'fish'});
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
test('首发只提前本人指定的一座最高阶塔，保留默认队列，不能白拿图纸',()=>{
  const s=create(),e=s.eng;
  shop(s);s.player.money=12000;
  S.buy(s,'lead:flameKit');assert.equal(e.lead,'');
  for(const id of ['gunKit','gunKit','gunKit','gasKit','flameKit','flameKit']) require('./market-fixture.cjs')(s,id);
  const paid=s.player.money;
  S.buy(s,'lead:flameKit');assert.equal(e.lead,'flame');assert.equal(paid,s.player.money);
  next(s);assert.equal(e.towers[0].kind,'flame');
  assert.deepEqual(e.queue.map(x=>x.kind),['gun','gas','flame']);
  S.buy(s,'lead:gunKit');assert.equal(e.lead,'flame');
  shop(s);assert(!e.towers.length&&!e.queue.length);
  next(s);assert.equal(e.towers[0].kind,'flame');
  shop(s);S.buy(s,'lead:flameKit');next(s);
  assert.equal(e.towers[0].kind,'gun');assert.equal(e.towers[0].tier,2);
});
test('猫铃只标记一个敌人，能改变浮游炮的主动索敌并实际增伤',()=>{
  const s=range('ambush','bell'),p=s.player;
  Object.assign(s.actors[1],{x:p.x,y:p.y+1});
  const [a,b]=s.actors;
  fire(s);assert(a.bell>0);
  const before=a.hp;
  s.eng.orbiter={kind:'orbiter',level:1,a:0,phase:0,shot:0,cd:0,range:8};
  frame(s);
  assert.equal(before-a.hp,9);assert.equal(b.hp,5000);
  assert.equal(s.rogue.procs,1);
  assert.equal(p.lastShot.damage,35);
  S.step(s,{},3.1);assert(!a.bell);
});
test('焰芯跟随目标引爆，墙体截断范围且不连锁，角色阵亡或关店时清空',()=>{
  const s=range('ambush','fuse');
  const [a,b,c]=s.actors;
  Object.assign(c,{x:5.4,y:8.5});s.map.grid[7][5]=1;
  fire(s);assert.equal(s.rogue.bombs.length,1);
  const hp=a.hp;
  S.step(s,{},.56);
  assert.equal(a.hp,hp-22);assert.equal(b.hp,4978);assert.equal(c.hp,5000);
  assert.equal(s.rogue.procs,1);assert.equal(s.rogue.bombs.length,0);
  fire(s);shop(s);assert.equal(s.rogue.bombs.length,0);
});
test('同一敌人的第二颗焰芯倒计时不会被先引爆的一颗擦除',()=>{
  const s=range('ambush','fuse'),a=s.actors[0];
  fire(s);S.step(s,{},.41);fire(s);
  assert.equal(s.rogue.bombs.length,2);
  S.step(s,{},.18);
  assert.equal(s.rogue.bombs.length,1);assert(a.fuseGlow>.34);
  S.step(s,{},.4);
  assert.equal(s.rogue.bombs.length,0);assert.equal(a.fuseGlow,0);
});
test('招财铃铛使用图鉴相同的稀有掉率，弹药包概率不变',()=>{
  const s=create(), odds=()=>S.lootTable.map(item=>S.lootOdds(s,item));
  assert.deepEqual(odds(),[25,60,150,900]);
  s.bounty.levels.luck=1;
  assert.deepEqual(odds(),[30,72,180,900]);
  s.bounty.levels.luck=3;
  assert.deepEqual(odds(),[40,96,240,900]);
  assert.deepEqual(S.lootTable.map(item=>S.lootOdds(null,item)),[25,60,150,900]);
});
test('工坊各阶预览跟随工程学和遗物，部署耐久与实际开火伤害一致',()=>{
  const s=create(),p=s.player;
  shop(s);p.money=50000;
  s.bounty.levels.gear=2;
  assert.equal(S.deviceStats(s,'unknown'),null);
  assert.equal(S.deviceStats(create(74,'bio'),'gunKit'),null);
  assert.equal(S.deviceStats(s,'engineering'),null);
  const expected={orbiter:{power:10,interval:.66},
    mine:{power:99,interval:6},pulse:{power:22,seconds:.55},battery:{armor:5}};
  for(const id of Object.keys(expected))assert.deepEqual(S.deviceStats(s,id),{level:1,...expected[id]});
  for(let i=0;i<32&&!window.Growth.items(s).some(x=>x.id==='engineering');i++)S.buy(s,'refresh');
  S.buy(s,'engineering');
  assert.equal(window.Growth.stats(s).engineering,1);
  for(let i=0;i<3;i++)require('./market-fixture.cjs')(s,'gunKit');
  const spec=S.deviceStats(s,'gunKit');
  assert.deepEqual(spec.map(a=>a.power),[9,29,97]);
  assert.deepEqual(spec.map(a=>a.hp),[40,136,473]);
  assert.deepEqual(S.deviceStats(s,'medicKit').map(a=>a.power),[4.28,14.26,48.48]);
  next(s);
  const t=s.eng.towers[0],a=s.actors[0];
  assert.equal(t.maxHp,spec[1].hp);assert.equal(t.range,spec[1].range);
  for(const b of s.actors.slice(1))b.dead=true;
  Object.assign(a,{x:p.x,y:p.y,hp:1500,cd:100});
  s.freeze=1;frame(s);
  assert.equal(1500-a.hp,spec[1].power);
});
