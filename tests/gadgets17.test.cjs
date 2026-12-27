'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const acorn = require('acorn');
global.window = {};
for (const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution',
  'gadgets','gadget-art','rogue-art','market','sim']) require('../game/'+name+'.js');
const {Gadgets:G,Sim:S,Rogue:R,Engineer:E} = window;
require('./fixture20.cjs').fullRoster(S);
const dt = 1/60;
const rows = G.catalog(), added = rows.filter(row=>row.trigger);
const enemy = (id,gap,hp=200,extra={})=>Object.assign({
  id,x:10+gap,y:10,team:1,hp,maxHp:hp,kind:'grunt',dead:false,cd:0,charge:0,burst:0
},extra);
const api = {
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  angle:(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),
  visible:(map,a,b)=>!map.blocked && !a.hidden && !b.hidden,
  slow:R.slow,interrupt:R.interrupt,
  arc(s,kind,from,to) { s.effects.push({kind,x:from.x,y:from.y,tx:to.x,ty:to.y}); },
  heal(p,n) { p.hp=Math.min(p.hp+n,p.maxHp); },
  hit(s,a,power) {
    assert(!a.dead && !a.hidden && a.team!==s.player.team && power>0 && Number.isInteger(power));
    s.hits.push([a.id,power]);
    a.hp=Math.max(0,a.hp-power);
    if (!a.hp) {
      a.dead=true;
      G.kill(s,a,api); // 同步进入击败事件，验证即时和延迟二次伤害均不再触发道具。
    }
  }
};

function rig(...ids) {
  const p={x:10,y:10,a:0,team:0,hp:50,maxHp:100,armor:0,weapon:'rifle',money:100,
    stock:{rifle:{ammo:3,reserve:60},pistol:{ammo:2,reserve:30},knife:{ammo:0,reserve:0}},
    slots:{primary:'rifle',secondary:'pistol',melee:'knife'},debuffs:{burn:0,poison:0,slow:0},
    moving:0,speed:0,reload:0,jump:0,bloom:1,zoom:false,magBoost:0};
  for(const key of ['ammo','reserve'])Object.defineProperty(p,key,{
    get(){return p.stock[p.weapon][key];}, set(n){p.stock[p.weapon][key]=n;}
  });
  const actors=[enemy(1,1),enemy(2,2,500,{shield:100}),enemy(3,2.5,50,{kind:'drone'}),
    enemy(4,-3.5),enemy(5,11),enemy(6,3),enemy(7,8)];
  const s={mode:'survival',wave:4,phase:'buy',seed:42,player:p,map:{},actors,hits:[],drops:[],effects:[]};
  G.init(s);E.init(s);
  for (const id of ids) {
    p.money+=G.defs[id].price;
    assert.match(G.buy(s,id),/已获得/,id);
    assert.equal(p.money,100,id);
    assert.match(G.buy(s,id),/无法/,id);
  }
  const tower=enemy(9,1.2,40,{kind:'gun',team:0,maxHp:100,cd:2});
  s.eng.towers.push(tower);
  s.eng.pulseCd=4;
  s.phase='fight';G.begin(s,api);
  const [a,b,d,back,far,v,w]=actors;
  const tick=(t=.2)=>G.tick(s,t,api);
  const fire=(options={})=>{p.lastShot=options;G.fire(s,api);};
  const hit=(target=a,options={})=>{p.lastShot=options;G.hit(s,target,40,api);};
  const hurt=(amount=20,target=a)=>G.hurt(s,amount,target,api);
  const kill=target=>{target.hp=0;target.dead=true;G.kill(s,target,api);};
  const stats=()=>G.stats(s,{speed:1,haste:1,reload:1,magnet:0});
  return {s,p,a,b,d,back,far,v,w,tower,tick,fire,hit,hurt,kill,stats};
}

// 正例和反例使用同一物件、库存与目标，只改变输入条件。每件独立开局。
function trigger(key,r,yes) {
  const {s,p,a,b,back,far,v,w,tick,fire,hit,hurt,kill}=r;
  switch(key) {
    case 'Vault': p.moving=yes?.7:.3;p.jump=.2;tick(dt);break;
    case 'Air': p.jump=yes?.2:.1;hit();break;
    case 'Sprint': p.speed=2;p.moving=yes?.8:.6;tick(2);break;
    case 'Blade': p.weapon=yes?'knife':'rifle';p.speed=2;tick(2);break;
    case 'Brake': p.speed=2;tick(yes?.8:.7);p.speed=0;tick(dt);break;
    case 'Draw': p.weapon=yes?'pistol':'knife';tick(dt);break;
    case 'Focus': p.zoom=true;tick(yes?.6:.59);break;
    case 'Spare': p.ammo=yes?1:0;p.reload=.1;tick(dt);break;
    case 'Refill': p.ammo=yes?0:1;p.reload=.1;tick(dt);p.loads=(p.loads||0)+1;p.reload=0;p.ammo=30;tick(dt);break;
    case 'Burst': for(let i=0;i<(yes?5:4);i++)fire();break;
    case 'Flank': back.hidden=!yes;tick();break;
    case 'Siege': if(!yes)for(const t of [r.d,back,v])t.hidden=true;tick();break;
    case 'Sight': far.hidden=!yes;w.hidden=!yes;tick(1);break;
    case 'Alert': a.charge=yes?.8:0;tick();break;
    case 'Close': hurt(10,yes?a:back);break;
    case 'Rear': hurt(10,yes?back:a);break;
    case 'Heavy': hurt(yes?14:13);break;
    case 'Dodge': p.moving=yes?.6:.59;hurt();break;
    case 'Crisis': p.hp=yes?35:36;tick();break;
    case 'Recovery': hurt();tick(yes?2:1.99);break;
    case 'Fever': p.debuffs.burn=yes?2:0;tick();break;
    case 'Bare': p.armor=yes?0:1;hurt();break;
    case 'Nest': if(!yes)s.eng.towers.length=0;tick();break;
    case 'Escort': if(!yes)s.eng.towers.length=0;hit();break;
    case 'Build': if(yes)s.eng.queue.push({kind:'gun'});fire();break;
    case 'Drone': if(yes)s.eng.orbiter={x:9,y:10};for(let i=0;i<5;i++)fire();break;
    case 'Far': kill(yes?w:v);break;
    case 'Hunt': kill(yes?v:w);break;
    case 'Giant': a.kind=yes?'elite':'grunt';hit();break;
    case 'Head': hit(a,{zone:yes?'head':'body'});break;
    case 'Twin': kill(v);tick(yes?1:2.01);kill(w);break;
    case 'Start': s.map.blocked=!yes;tick();break;
    case 'Dry': fire({empty:yes});break;
    case 'Loot': s.drops.push({x:yes?15:17,y:10,kind:'ammo',life:5});tick();break;
    case 'First': s.clearing=!yes;kill(v);break;
    case 'Crit': hit(a,{crit:yes});break;
    case 'Talent': hit(a,yes?{talent:'triple',talents:['triple','pawRush']}:{});break;
    case 'Frost': a.slow=yes?.8:0;hit();break;
    case 'Ember': a.acid=yes?1:0;hit();break;
    case 'Relay': hit(b);tick(yes?1.5:1.51);hit(a);break;
    default: assert.fail(key);
  }
}

// 期望值直接取实际状态或伤害记录，不调用待测效果，也不只看触发计数。
function outcome(row,r) {
  const {s,p,a,b,d,back,far,w,tower,tick,hurt,stats}=r;
  const hp=row.trigger==='Crisis'?35:50;
  const powers=id=>s.hits.filter(x=>x[0]===id).map(x=>x[1]);
  switch(row.effect) {
    case 'Chain': return a.hp===152 && b.hp===468 && d.hp===30 && s.hits.length===3;
    case 'Darts': return a.hp===162 && (w.dead ? back.hp : w.hp)===162 && s.hits.length===2;
    case 'Saw': return a.hp===168 && a.jammed===.4 && s.hits.length===3 && back.hp===200;
    case 'Wheel': return back.hp===156 && back.chill.strength===.55 && back.chill.left===2;
    case 'Maul': return b.hp===448 && a.hp===200;
    case 'Falcon': return d.dead && p.hp===hp+5;
    case 'File': return b.hp===470 && b.shield===55;
    case 'Lance': return far.hp===150 && far.jammed===.6;
    case 'Snow': return a.chill.strength===.5 && a.chill.left===2 && b.chill.strength===.5 &&
      a.hp===(row.trigger==='Frost'?168:200);
    case 'Chime': return a.jammed===1 && b.jammed===1 && !d.jammed && !a.charge;
    case 'Swarm': tick(.81);return powers(1).join()==='28,28,28';
    case 'Spikes': tick(3);return powers(1).join()==='26,26,26' && d.dead;
    case 'Orbit': tick(1.81);return powers(1).join()==='20,20,20,20' && d.dead;
    case 'Storm': tick(.8);return a.hp===145 && d.dead && s.hits.length<=4;
    case 'Return': tick(1);return powers(1).join()==='30,50';
    case 'Ward': return hurt()===12 && hurt()===20;
    case 'Drum': return p.bloom===0 && stats().haste===1.2;
    case 'Wing': return stats().speed===1.3 && stats().reload===1.25;
    case 'Tonic': return !p.debuffs.burn && (row.trigger==='Fever'?p.hp===hp+7:p.hp===hp+4 && p.armor===2);
    case 'Vial': tick(2);return p.hp===hp+12;
    case 'Plate': return p.armor===6;
    case 'Magnet': return stats().magnet===3 && (row.trigger!=='Loot'||s.drops[0].x===p.x);
    case 'Clip': return p.stock.rifle.ammo===11 && p.stock.rifle.reserve===52 &&
      p.stock.pistol.ammo===5 && p.stock.pistol.reserve===27;
    case 'Pack': return p.stock.pistol.ammo===3 && p.stock.pistol.reserve===32 &&
      (row.trigger==='Refill' ? p.stock.rifle.reserve===65 : p.stock.rifle.ammo===4 && p.stock.rifle.reserve===64);
    case 'Coin': return p.money===125;
    case 'Fish': return s.drops.some(f=>f.kind==='fish'&&f.life===12&&f.heal===12&&f.gadget);
    case 'Tool': return tower.hp===64 && !tower.cd;
    case 'Cell': return s.eng.pulseCd===2;
    case 'Scout': return d.hp===10 && d.jammed===1;
    case 'Burst': return a.hp===165 && b.hp===465 && d.hp===15 && s.hits.length===3;
    case 'Fang': return a.hp===154 && p.hp===hp+7;
    case 'Needle': return a.hp===164 && b.hp===464 && d.hp===14 && s.hits.length===3;
    default: assert.fail(row.id);
  }
}

test('目录为 488 件唯一道具，新增 398 个互异触发与效果组合，连同工程恰好 500 件',()=>{
  assert.equal(rows.length,488);
  assert.equal(added.length,398);
  assert.equal(rows.length+E.items(rig().s).length,500);
  for(const key of ['id','name','desc','detail'])assert.equal(new Set(rows.map(r=>r[key])).size,488,key);
  assert.equal(new Set(added.map(r=>r.trigger+'/'+r.effect)).size,398);
  assert.equal(new Set(added.map(r=>r.trigger)).size,40);
  assert.equal(new Set(added.map(r=>r.effect)).size,32);
  for(const row of rows) {
    assert.match(row.name,/^[\u4e00-\u9fff]{2,4}$/);
    assert(row.cap===1 && row.price>0 && row.detail.length>row.desc.length,row.id);
    assert.equal(row.icon,row.id);
    if (row.trigger) {
      assert(row.cooldown>0 || row.limit===1,row.id);
      assert(row.detail.includes(row.limit===1?'每波1次':'冷却'+row.cooldown+'秒'),row.id);
      if(row.limit>1)assert(row.detail.includes('每波最多'+row.limit+'次'),row.id);
    }
  }
});
for(const key of new Set(added.map(row=>row.trigger))) {
  const group=added.filter(row=>row.trigger===key);
  test(group[0].family+' · '+group[0].name.slice(0,2)+' · '+group.length+' 件逐一核验购买、正反条件与战斗结果',()=>{
    assert([9,10].includes(group.length));
    for(const row of group) {
      const positive=rig(row.id),negative=rig(row.id);
      const label=row.id+' '+row.name;
      trigger(key,negative,false);
      assert.deepEqual(negative.s.gadgets.procs,{},label+' 不应触发');
      assert.equal(negative.s.hits.length,0,label+' 不应造成伤害');
      trigger(key,positive,true);
      assert.equal(positive.s.gadgets.procs[row.id],1,label+' 应触发');
      assert(outcome(row,positive),label+' 实效');
      assert.equal(positive.s.gadgets.procs[row.id],1,label+' 重复结算');
    }
  });
}

test('经典脚本兼容 ES2017。所有图标四个采样起点缩至 16 像素后均独立可辨',()=>{
  for(const name of ['gadgets','gadget-art']) {
    acorn.parse(readFileSync(require.resolve('../game/'+name+'.js'),'utf8'),{ecmaVersion:2017});
  }
  global.document={createElement(tag) {
    assert.equal(tag,'canvas');
    const pixels=Array(1024).fill('');
    return {pixels,getContext(kind) {
      assert.equal(kind,'2d');
      return {fillRect(x,y,w,h) {
        assert(Number.isInteger(x) && Number.isInteger(y) && x>=0 && x<32 && y>=0 && y<32 && w*h===1);
        assert.match(this.fillStyle,/^#[0-9a-f]{6}$/i);
        pixels[y*32+x]=this.fillStyle;
      }};
    }};
  }};
  try {
    const variants=Array.from({length:5},()=>new Set());
    for (const row of rows) {
      const cv=window.GadgetArt.icon(row.id);
      assert.equal(cv.width,32);assert.equal(cv.height,32);
      assert.equal(cv,window.RogueArt.icon(row.id));
      assert(cv.pixels.filter(Boolean).length>140,row.id);
      assert(new Set(cv.pixels).size>=5,row.id);
      variants[0].add(cv.pixels.join());
      for (let i=0;i<4;i++) {
        variants[i+1].add(cv.pixels.filter((_,n)=>((n&1)+((n>>5)&1)*2)===i).join());
      }
    }
    for (const icons of variants) assert.equal(icons.size,488);
    for (const id of [undefined,'__proto__','gdStartDrop','constructor']) assert.equal(window.GadgetArt.icon(id),null);
  } finally { delete global.document; }
});

test('反射、地刺、火环和飞蜂依照各自起点重新判定，不递归触发击败、不穿墙漏伤友军',()=>{
  const returning=rig('gdAirReturn','gdPig');
  returning.p.jump=.3;
  returning.hit();
  assert.equal(returning.a.hp,170);
  returning.a.hidden=true;
  returning.tick(1.2);
  assert.equal(returning.a.hp,170);
  const swarm=rig('gdStartSwarm','gdPig');
  swarm.a.hp=20;
  swarm.b.team=0;
  swarm.tick(.2);
  assert(swarm.a.dead);
  swarm.d.hidden=true;
  swarm.tick(.4);
  assert.deepEqual(swarm.s.hits,[[1,28],[6,28]]);
  swarm.s.map.blocked=true;
  swarm.tick(.4);
  assert.equal(swarm.s.hits.length,2);
  assert.equal(swarm.s.gadgets.run.kills,0);
  assert.equal(swarm.p.money,100);
  const spikes=rig('gdVaultSpikes','gdPig');
  spikes.a.hp=10;spikes.p.jump=.2;spikes.p.moving=1;spikes.tick(dt);
  spikes.p.x=30;
  spikes.tick(1);
  assert(spikes.a.dead);
  assert.equal(spikes.p.money,100);
  assert.equal(spikes.s.gadgets.run.kills,0);
  const orbit=rig('gdSprintOrbit');
  trigger('Sprint',orbit,true);
  orbit.p.x=21;
  orbit.tick(.6);
  assert.equal(orbit.far.hp,180);
  assert.equal(orbit.a.hp,180);
  const storm=rig('gdAirStorm');
  trigger('Air',storm,true);
  storm.a.x=25;storm.b.hidden=true;
  storm.tick(.8);
  assert.equal(storm.a.hp,200);
  assert.equal(storm.b.hp,500);
  assert(storm.d.dead);
});

test('临时减伤上限 60%，月盾只消费一次，不叠层，超时不生效，逻辑恢复早于下次冷却',()=>{
  const r=rig('gdVaultWard','gdStartWard','gdVisor');
  r.p.zoom=true;
  trigger('Vault',r,true);r.tick(.2);
  assert.equal(r.hurt(20),8);
  assert.equal(r.hurt(20),20);
  r.tick(4.5);
  assert.equal(r.hurt(20),13);
  const expired=rig('gdVaultWard');
  trigger('Vault',expired,true);expired.tick(4);
  assert.equal(expired.hurt(20),20);
  const one=rig('gdStartWard');
  one.tick();assert.equal(one.hurt(),12);
  one.tick(9);assert.equal(one.hurt(),20);
  assert.equal(one.s.gadgets.procs.gdStartWard,1);
});

test('冷却前后、金币上限、波次重置和暂停清理不泄漏',()=>{
  const r=rig('gdCritCoin','gdCritStorm','gdCritReturn');
  trigger('Crit',r,true);
  const shot=r.p.lastShot;
  G.hit(r.s,r.b,100,api);
  assert.equal(r.p.lastShot,shot);
  assert.equal(r.p.money,125);
  const jobs=r.s.gadgets.run.jobs.length;
  assert.equal(jobs,2);
  for(const phase of ['buy','countdown','end']) {
    r.s.phase=phase;
    const before=structuredClone(r.s);
    r.tick(12);
    assert.deepEqual(structuredClone(r.s),before);
  }
  r.s.phase='fight';r.tick(6-dt);trigger('Crit',r,true);
  assert.equal(r.p.money,125);
  r.tick(dt);trigger('Crit',r,true);assert.equal(r.p.money,150);
  r.tick(6);trigger('Crit',r,true);assert.equal(r.p.money,175);
  r.tick(6);trigger('Crit',r,true);assert.equal(r.p.money,175);
  r.p.dead=true;
  const hitCount=r.s.hits.length;
  r.tick(3);assert.equal(r.s.hits.length,hitCount);
  G.end(r.s);
  assert(!r.s.gadgets.run && !r.s.effects.some(e=>e.gadget));
  r.p.dead=false;r.s.wave++;G.begin(r.s,api);
  assert.equal(r.s.gadgets.run.jobs.length,0);
  trigger('Crit',r,true);
  assert.equal(r.p.money,200);
});

test('扩容后按新匣容量取整，补弹守恒且换枪、随身装填均跳过临时火箭',()=>{
  const r=rig('gdSprintSpikes','gdBladeClip','gdCase');
  r.p.magBoost=50;
  r.p.weapon='knife';r.tick(dt);
  const {rifle,pistol}=r.p.stock;
  assert.equal(rifle.ammo,3+Math.ceil(S.capacity(r.p,'rifle')/2));
  r.p.speed=2;r.tick(2);
  assert.equal(rifle.ammo,3+23+12);
  assert.equal(rifle.ammo+rifle.reserve,63);
  assert.equal(pistol.ammo,2+5);
  assert.equal(pistol.ammo+pistol.reserve,32);
  r.tick(4);
  assert.equal(rifle.ammo,45);
  const r2=rig('gdBladeClip','gdBladePack','gdTrain','gdCase','gdBeads','gdCheese');
  r2.p.stock.rocket={ammo:2,reserve:0};r2.p.slots.primary='rocket';
  r2.p.weapon='rocket';r2.tick(dt);r2.p.weapon='knife';r2.p.speed=2;r2.tick(2);
  r2.kill(r2.a);G.end(r2.s);r2.s.wave++;G.begin(r2.s,api);
  assert.deepEqual(r2.p.stock.rocket,{ammo:2,reserve:0});
});

test('首领打断免疫、减速减半。塔和盾牌不满足条件时采用明示的替代效果',()=>{
  const r=rig('gdSiegeSaw','gdSiegeSnow','gdSiegeChime');
  r.a.kind='boss';r.a.charge=.7;r.tick();
  assert.equal(r.a.charge,.7);
  assert.equal(r.a.jammed,undefined);
  assert.equal(r.a.chill.strength,.25);
  const fallback=rig('gdBrakeFile','gdVaultTool','gdSpareCell');
  fallback.s.eng.towers.length=0;fallback.s.eng.pulseCd=0;
  fallback.b.shield=0;
  trigger('Brake',fallback,true);
  assert.equal(fallback.a.hp,156);
  trigger('Vault',fallback,true);
  assert.equal(fallback.p.armor,4);
  trigger('Spare',fallback,true);
  assert.equal(fallback.stats().speed,1.25);
});

test('图鉴 488 项的名称、价格、规则、编号与文档逐行一致',()=>{
  const docs=readFileSync(require.resolve('../docs/cards18.md'),'utf8');
  const table=new Set(docs.split(/\r?\n/).filter(line=>line.includes('`gd')));
  assert.equal(table.size,488);
  for (const d of rows) assert(table.has('| '+d.name+' | '+d.price+' | '+d.detail+' | `'+d.id+'` |'),d.id);
});

test('正式模拟器在时停中完成开镜、开火和延迟追击，敌方清空时收尾',()=>{
  const s=S.create('survival','dock',5,'attack',42,'easy'),p=s.player;
  for (const a of s.actors) {a.dead=true;a.hp=0;}
  S.step(s,{},dt);assert.equal(s.phase,'buy');
  p.money=10000;
  for(const id of ['gdFocusSwarm','gdBurstDrum','gdDryOrbit'])assert.match(G.buy(s,id),/已获得/);
  assert(S.closeShop(s));S.step(s,{},3);
  p.a=0;s.freeze=10;
  for(const a of s.actors) a.dead=true;
  const a=s.actors[0];
  Object.assign(a,{kind:'grunt',team:1,dead:false,x:p.x+2,y:p.y,hp:5000,maxHp:5000,shield:0,armor:0});
  S.step(s,{aim:true},.59);
  assert.equal(a.hp,5000);
  S.step(s,{aim:true},dt);
  assert.equal(a.hp,4972);
  S.step(s,{aim:true},.8);
  assert.equal(a.hp,4916);
  p.ammo=5;p.pitch=S.aimAt(s,a,'body');
  S.step(s,{aim:true,fire:true},.7);
  assert.equal(p.ammo,0);
  for(const id of ['gdFocusSwarm','gdBurstDrum','gdDryOrbit'])assert.equal(s.gadgets.procs[id],1,id);
  assert(s.gadgets.run.jobs.length);
  a.dead=true;a.hp=0;S.step(s,{},dt);
  assert.equal(s.phase,'buy');assert.equal(s.gadgets.run,null);
  assert(!s.effects.some(e=>e.gadget));
});
