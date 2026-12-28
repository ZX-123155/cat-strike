'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const acorn = require('acorn');
global.window = {};
for (const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution',
  'gadgets','gadget-art','rogue-art','market','sim']) require('../game/'+name+'.js');
const {Gadgets:G, Sim:S, Market:M, Rogue:R, Engineer:E} = window;
require('./fixture20.cjs').fullRoster(S);
const dt = 1/60;
const point = (x,kind='grunt') => ({kind,x,y:5.5,a:0,team:1,hp:100,maxHp:100,cd:0,dead:false});
const api = {
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  angle:(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),
  visible:(map,a,b)=>!a.hidden&&!b.hidden&&!map.closed,
  slow:R.slow, interrupt:R.interrupt,
  arc(s,kind,a,b){s.effects.push({kind,x:a.x,y:a.y,tx:b.x,ty:b.y});},
  hit(s,a,power){
    assert(!a.dead && a.team!==s.player.team && !a.hidden && power>0);
    a.hp=Math.max(0,a.hp-power);
    s.hits.push([a.id,power]);
    if(!a.hp){
      a.dead=true;
      G.kill(s,a,api); // 模拟同步进入 credit，即使外层没有保护也不能递归。
    }
  },
  heal(p,n){p.hp=Math.min(p.maxHp,p.hp+n);}
};
function shop() {
  const p = Object.assign(point(5.5,'human'),{team:0,hp:50,armor:0,weapon:'rifle',
    stock:{rifle:{ammo:4,reserve:60},pistol:{ammo:2,reserve:30},knife:{ammo:0,reserve:0}},
    slots:{primary:'rifle',secondary:'pistol',melee:'knife'},debuffs:{burn:0,poison:0,slow:0},
    moving:0,speed:0,money:100,reload:0,jump:0,bloom:1});
  for(const key of ['ammo','reserve'])Object.defineProperty(p,key,{
    get(){return p.stock[p.weapon][key];}, set(n){p.stock[p.weapon][key]=n;}
  });
  const actors=[6.5,7.5,8.5,9.5,10.5].map((x,i)=>Object.assign(point(x),{id:i+1}));
  const s = {mode:'survival',wave:2,phase:'buy',seed:73,shotSeed:93,dropSeed:14,critSeed:88,freeze:0,
    player:p,map:{},actors,hits:[],effects:[],drops:[]};
  G.init(s);E.init(s);
  return s;
}
function rig(...keys) {
  const s = shop(), p = s.player, e=s.eng, [a,b,l] = s.actors;
  for (const k of keys) {
    const id='gd'+k,d=G.defs[id];
    assert(d,id);
    p.money+=d.price;
    assert.match(G.buy(s,id),/已获得/,id);
    assert.equal(p.money,100,id);
  }
  s.phase='fight';
  G.begin(s,api);
  const tick=(n=.2)=>G.tick(s,n,api);
  const stats=()=>G.stats(s,{speed:1,haste:1,reload:1,magnet:0});
  const hit=(target=a,options={})=>{p.lastShot=options;G.hit(s,target,50,api);};
  const fire=(options={})=>{p.lastShot=options;G.fire(s,api);};
  const hurt=(n=20,target=a)=>G.hurt(s,n,target,api);
  const kill=(target=a)=>{target.hp=0;target.dead=true;G.kill(s,target,api);};
  const jump=()=>{p.jump=.2;tick(dt);};
  const land=()=>{jump();p.jump=0;tick(dt);};
  const walk=()=>{p.moving=1;p.speed=2;tick(2);};
  const load=()=>{p.reload=.1;tick(dt);};
  const loaded=()=>{load();p.loads=(p.loads||0)+1;p.reload=0;tick(dt);};
  const swap=(id='pistol')=>{p.weapon=id;tick(dt);};
  const tower=(kind='gun')=>{
    const t=Object.assign(point(6.5,kind),{team:0,hp:40,cd:1,range:5.5});
    e.towers.push(t);return t;
  };
  return {s,p,e,a,b,l,tick,stats,hit,fire,hurt,kill,jump,land,walk,load,loaded,swap,tower};
}

// 每一例只买一件。断言玩家、敌人、塔或真实库存的变化，不能仅看触发计数或提示文本。
const cases = {
  Boot:({stats})=>stats().speed===1.35,
  Kite:({jump,stats})=>{jump();return stats().magnet===2;},
  Hammer:({land,a,l})=>{land();return a.jammed===.65 && l.jammed===.65;},
  Beads:({walk,p})=>{walk();return p.ammo===6 && p.reserve===58;},
  Skates:({load,p,stats})=>{p.moving=1;load();return stats().speed===1.4;},
  Scarf:({hit,p,b})=>{p.moving=1;hit();return b.chill.strength===.35;},
  Rotor:({jump,a,b})=>{b.kind='drone';jump();return b.hp===82 && b.jammed===1 && a.hp===100;},
  Pillow:({land,p})=>{p.debuffs.slow=3;land();return !p.debuffs.slow && p.armor===0;},
  Ribbon:({walk,stats})=>{walk();return stats().haste===1.18;},
  Tail:({hurt,a,stats})=>{a.x=4;hurt();return a.chill.strength===.6 && stats().speed===1.25;},

  Case:({swap,p})=>{swap();return p.stock.rifle.ammo===19 && p.stock.rifle.reserve===45;},
  Clutch:({load,p,stats})=>{p.ammo=0;load();return stats().reload===1.6;},
  Pouch:({tick,p})=>{p.ammo=p.reserve=0;tick();return p.reserve===30;},
  Fan:({loaded,a,b,l})=>{loaded();return a.jammed===.7 && b.jammed===.7 && !l.jammed;},
  Gyro:({fire,p})=>{for(let i=0;i<4;i++)fire();return p.bloom===0;},
  Satchel:({swap,stats})=>{swap();return stats().haste===1.32;},
  Shell:({fire,a,l})=>{fire({empty:true});return a.hp===78 && l.hp===100;},
  Clamp:({loaded,stats})=>{loaded();return stats().magnet===2.8;},
  Spool:({fire,tick,a})=>{tick(1.6);fire();return a.hp===72;},
  Clip:({hit,p,a})=>{hit(a,{empty:true});return p.ammo===5 && p.reserve===59;},

  Radar:({tick,a})=>{a.charge=.7;tick();return a.charge===0 && a.jammed===.8;},
  Net:({tick,b})=>{b.kind='runner';tick();return b.chill.strength===.65;},
  Saw:({tick,a,p})=>{a.shield=95;tick();return a.shield===65 && p.armor===5;},
  Owl:({tick,a})=>{a.x=4;tick();return a.hp===84 && a.chill.strength===.4;},
  Lamp:({tick,a})=>{a.x=19;tick(1);return a.hp===75 && a.jammed===.4;},
  Trap:({tick,b})=>{b.hp=25;tick();return b.dead;},
  Hush:({tick,a,p})=>{a.kind='medic';tick();return a.cd===1.8 && p.hp===56;},
  Flare:({tick,a,l})=>{tick();return a.hp===85 && l.chill.strength===.3;},
  Sand:({tick,a,p,stats})=>{a.kind='boss';a.charge=.6;tick();return p.armor===4 && stats().speed===1.45;},
  Prism:({tick,a,b,l})=>{tick();return a.hp===83 && b.hp===83 && l.hp===100;},

  Visor:({hurt,p})=>{p.zoom=true;return hurt()===13;},
  Vest:({hurt,a,b})=>{a.kind='bomber';a.dead=true;return hurt()===9 && b.jammed===.5;},
  Fist:({hurt,a})=>{hurt();return a.hp===76 && a.jammed===.55;},
  Mirror:({hurt,a})=>{a.x=12;hurt();return a.hp===60;},
  Shellback:({hurt,tick})=>{tick(1);hurt();return hurt()===12;},
  Whistle:({hurt,p,b})=>{p.jump=.2;hurt();return b.chill.strength===.45;},
  Tin:({hurt,load,stats})=>{load();return hurt()===15 && stats().reload===1.75;},
  Spikes:({hurt,a,l})=>{hurt();return a.hp===87 && l.hp===87;},
  Crab:({hurt,a})=>{hurt();return a.cd===1.5;},
  Float:({hurt})=>hurt(50)===0 && hurt(50)===50,

  Soda:({p,tick,stats})=>{p.debuffs.burn=3;tick();return !p.debuffs.burn && stats().haste===1.25;},
  Filter:({p,tick,a})=>{p.debuffs.poison=2;tick();return !p.debuffs.poison && a.chill.strength===.5;},
  Mug:({p,tick})=>{p.debuffs.slow=1;tick();return !p.debuffs.slow && p.hp===58;},
  Donut:({p,tick})=>{p.hp=28;tick();return p.hp===52;},
  Tent:({p,tick})=>{tick(2);return p.hp===56 && p.armor===2;},
  Dagger:({p,swap,walk})=>{swap('knife');walk();return p.hp===57;},
  Heart:({p,tick})=>{p.hp=40;p.armor=22;tick();return p.hp===54 && p.armor===17;},
  Box:({s,kill})=>{s.actors.slice(0,3).forEach(kill);return s.drops.length===1 && s.drops[0].heal===10;},
  Straw:({p,hurt,hit})=>{hurt();hit();return p.hp===60;},
  Seal:({p,loaded})=>{p.hp=100;loaded();return p.armor===7;},

  Drill:({e,fire})=>{e.queue.push({kind:'gun'});e.buildCd=3;fire();return e.buildCd===2.75;},
  Tape:({loaded,tower})=>{const t=tower();loaded();return t.hp===60;},
  Relay:({hit,tower,a})=>{tower();hit();return a.hp===80;},
  Battery:({e,kill})=>{e.aegisCd=10;kill();return e.aegisCd===8;},
  Caltrop:({e,tick,a})=>{e.mines.push({x:6.5,y:5.5,arm:0});tick();return a.chill.strength===.55;},
  Horn:({tower,tick,stats})=>{tower();tick();return stats().haste===1.16;},
  Beacon:({tower,tick})=>{const t=tower('medic');tick();return t.cd===0;},
  Plug:({e,a,load})=>{e.orbiter={x:a.x,y:a.y};load();return a.hp===72;},
  Alarm:({tower,tick,a})=>{const t=tower();t.flash=.16;tick(dt);return a.jammed===1;},
  Gauge:({e,hurt})=>{e.pulseCd=3;hurt();return e.pulseCd===1;},

  Hook:({hit,a,b})=>{hit(a);hit(b);return a.hp===80 && b.hp===100;},
  Dart:({hit,a})=>{hit();hit();return a.hp===92;},
  Fang:({kill,p})=>{kill();return p.hp===59;},
  Drum:({kill,a,b,stats})=>{kill(a);kill(b);return stats().haste===1.22 && stats().speed===1.22;},
  Dice:({hit,a})=>{hit();return [4,8,12,16,20,30].includes(100-a.hp);},
  Anvil:({hit,a})=>{a.stage=2;a.kind='boss';hit();return a.hp===15;},
  Pin:({kill,a,p})=>{a.kind='elite';kill();return p.ammo===30 && p.reserve===34;},
  Mask:({hit,a,b})=>{hit(a,{zone:'head'});return b.jammed===.9;},
  Bola:({hit,a})=>{a.charge=1;hit(a,{zone:'feet'});return a.jammed===.4 && a.chill.strength===.65;},
  Dynamite:({kill,a,b,l})=>{kill(a);return b.hp===80 && l.hp===80;},

  Pig:({kill,p})=>{kill();return p.money===145;},
  Wallet:({p})=>p.money===170 && p.armor===4,
  Train:({p})=>p.reserve===75 && p.stock.pistol.reserve===36,
  Parcel:({p,hit})=>{hit();return p.stock.pistol.ammo===5 && p.stock.pistol.reserve===27;},
  Tag:({kill,a,p})=>{a.x=15;kill();return p.money===125;},
  Lottery:({p})=>p.money===150 || p.armor===8 || p.stock.pistol.reserve===42,
  Clock:({s,tick})=>{s.freeze=5;tick();return s.freeze===6.5;},
  Icebox:({s,tick})=>{s.drops.push({kind:'ammo',life:5});tick(.6);return s.drops[0].life===13;},
  Rod:({s,tick,p})=>{s.drops.push({kind:'ammo',x:10,y:5.5,life:5});tick();return s.drops[0].x===p.x;},
  Radio:({s,kill})=>{s.actors.forEach(kill);return s.drops.length===1 && s.drops[0].kind==='ammo';},

  Coal:({kill,a,b})=>{a.burn=.4;kill();return b.burn===2 && b.hp===88;},
  Vial:({hit,a,p})=>{a.acid=2;hit();return a.chill.strength===.55 && p.hp===54;},
  Pick:({hit,a,b})=>{a.slow=.6;hit();return a.hp===86 && b.hp===86;},
  Snowman:({s,hit,a,b})=>{s.freeze=3;hit();return a.hp===75 && b.hp===75;},
  Key:({hit,a,p})=>{a.jammed=.4;hit();return p.ammo===6 && p.reserve===60;},
  Bell:({hit,a,p})=>{a.bell=3;hit();return a.bell===4 && p.armor===4;},
  Crown:({hit,a,stats})=>{hit(a,{talent:'triple'});return stats().reload===1.45;},
  Comet:({hit,a,b,l})=>{l.kind='elite';hit(a,{crit:true});return b.hp===100 && l.hp===72;},
  Cheese:({swap,kill,p})=>{swap('knife');kill();return p.stock.pistol.ammo===6 && p.stock.rifle.ammo===14;},
  Baton:({tick,a,tower})=>{a.kind='elite';a.slow=1;tower();tick();return a.hp===46;}
};
test('1.6 逐件购买并触发，逐一核实 90 种武器、补给、工程和防护结果',()=>{
  assert.deepEqual(Object.keys(cases).sort(),G.ids.filter(id=>!G.defs[id].trigger).map(id=>id.slice(2)).sort());
  for (const [key,verify] of Object.entries(cases)) {
    const env=rig(key),id='gd'+key;
    assert(verify(env),id+' '+G.defs[id].name);
    assert.equal(env.s.gadgets.procs[id],1,id);
  }
});

test('ES2017 兼容，独立名称和每个图标在 32 与 16 像素下均可区分',()=>{
  for(const name of ['gadgets','gadget-art']){
    acorn.parse(readFileSync(require.resolve('../game/'+name+'.js'),'utf8'),{ecmaVersion:2017});
  }
  const rows=G.catalog();
  assert.equal(rows.length,488);
  for (const key of ['id','name','desc','detail']) assert.equal(new Set(rows.map(d=>d[key])).size,488,key);
  const groups = new Set(rows.map(d=>d.family));
  assert.equal(groups.size,9);
  for(const k of groups)assert.equal(rows.filter(d=>!d.trigger&&d.family===k).length,10);
  const sizes = [new Set(),new Set()];
  global.document={createElement(type){
    assert.equal(type,'canvas');
    const pixels=Array(1024).fill('');
    return {pixels,getContext(id){
      assert.equal(id,'2d');
      return {fillRect(x,y,w,h){
        assert.equal(w*h,1);
        assert(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<32&&y<32);
        assert.match(this.fillStyle,/^#[a-f0-9]{6}$/i);
        pixels[32*y+x]=this.fillStyle;
      }};
    }};
  }};
  try {
    for(const d of rows) {
      assert.match(d.name,/^[\u4e00-\u9fff]{2,4}$/);
      assert.equal(d.category,'special');assert.equal(d.cap,1);
      assert(d.price>0 && d.detail.length>d.desc.length,d.name);
      const cv=window.GadgetArt.icon(d.id);
      assert.equal(window.RogueArt.icon(d.id),cv);
      assert.equal(cv.width,32);assert.equal(cv.height,32);
      assert(cv.pixels.filter(Boolean).length>140,d.id);
      assert(new Set(cv.pixels).size>=5,d.id);
      sizes[0].add(cv.pixels.join(','));
      sizes[1].add(cv.pixels.filter((_,i)=>!(i%2)&&!(Math.floor(i/32)%2)).join(','));
    }
    for(const set of sizes) assert.equal(set.size,488);
    for(const id of [null,'constructor','gdAny','__proto__'])assert.equal(window.GadgetArt.icon(id),null);
  } finally {delete global.document;}
});

function market(seed=5) {
  const s=S.create('survival','dock',5,'attack',seed,'easy');
  for(const a of s.actors)a.dead=true;
  S.step(s,{},dt);
  assert.equal(s.phase,'buy');
  return s;
}
test('在模拟内核按正式六格库存、报价及刷新逐一买下全部 488 件，满池后退出抽池',()=>{
  const s=market(),p=s.player,seen=new Set();
  p.money=1e9; // 只用于穷举可达性，正常对局没有无限刷新资金。
  const outside=G.ids.find(id=>!M.items(s).some(row=>row.id===id));
  assert.match(S.buy(s,outside),/无法/);
  assert.equal(p.money,1e9);
  for(let round=0;round<=G.ids.length;round++){
    const rows=M.items(s);
    assert.equal(rows.length,6);
    assert.equal(new Set(rows.map(r=>r.id)).size,6);
    for(const row of rows){
      if(!G.defs[row.id])continue;
      assert.equal(row.kind,'special');
      assert.equal(row.price,G.defs[row.id].price);
      assert(!seen.has(row.id));
      const before=p.money;
      S.buy(s,row.id);
      assert.equal(before-p.money,row.price);
      assert.equal(s.gadgets.levels[row.id],1);
      assert(M.items(s).find(d=>d.id===row.id).sold);
      assert.match(S.buy(s,row.id),/无法/);
      assert.equal(before-p.money,row.price);
      seen.add(row.id);
    }
    const before=p.money,price=window.Growth.refreshCost(s);
    S.buy(s,'refresh');assert.equal(before-p.money,price);
  }
  assert.equal(seen.size,488);
  assert(G.items(s).every(d=>d.disabled&&d.level===1));
  assert(!M.items(s).some(d=>G.defs[d.id]));
  const frozen=structuredClone(s.gadgets);
  S.step(s,{fire:true,jump:true},10);assert.deepEqual(s.gadgets,frozen);
  S.closeShop(s);S.step(s,{},2.9);assert.deepEqual(s.gadgets,frozen);
  S.step(s,{},.1);assert.equal(s.wave,2);assert.equal(s.gadgets.run.t,0);
  S.step(s,{fire:true},1.1);assert(s.gadgets.procs.gdGyro>0);
  for (const a of s.actors) a.dead=true;
  S.step(s,{},dt);assert.equal(s.gadgets.run,null);
  assert(G.items(s).every(d=>d.level===1));
  assert(G.items(market()).every(d=>d.level===0));
});

test('拒绝无效编号、重复购买、余额不足、死亡、战斗和其他模式',()=>{
  const s=shop(),id=G.ids[0],price=G.defs[id].price;
  const attempt=key=>{
    const before=structuredClone(s.gadgets),cash=s.player.money;
    assert.match(G.buy(s,key),/无法/);
    assert.deepEqual(s.gadgets,before);
    assert.equal(s.player.money,cash);
  };
  s.player.money=price-1;attempt(id);
  s.player.money=price;
  for(const bad of ['__proto__','constructor','gd','',null,{},[id]])attempt(bad);
  s.player.dead=true;attempt(id);s.player.dead=false;
  for(const phase of ['fight','countdown','end']){s.phase=phase;attempt(id);}
  s.phase='buy';G.buy(s,id);assert.equal(s.player.money,0);
  s.player.money=price*2;attempt(id);
  for (const mode of ['bomb','bio']) {
    const other=S.create(mode,'dock',5,'attack',3,'easy');
    assert(!other.gadgets);
    assert.deepEqual(G.items(other),[]);
    G.begin(other,api);G.tick(other,1,api);G.end(other);
    assert.equal(G.hurt(other,3,point(6),api),3);
    assert.match(G.buy(other,id),/无法/);
  }
});

test('冷却边界、同类取高、商店和倒计时冻结，结束清理，跨波保留持有关系',()=>{
  const {s,p,a,tick,stats,jump,hurt}=rig('Boot','Tail','Rotor','Float');
  const foe=point(4);
  s.actors.push(foe);
  assert.equal(stats().speed,1.35);
  tick(4);hurt(5,foe);
  assert.equal(stats().speed,1.35);
  tick(1);assert.equal(stats().speed,1.25);
  tick(1);assert.equal(stats().speed,1);
  jump();assert.equal(a.hp,82);
  p.jump=0;tick(3-2*dt);
  jump();assert.equal(a.hp,82);
  p.jump=0;tick(dt);jump();assert.equal(a.hp,64);
  assert.equal(hurt(120),0);assert.equal(hurt(120),120);
  for(const phase of ['buy','countdown','end']) {
    s.phase=phase;
    const snap=structuredClone(s);
    G.tick(s,20,api);G.kill(s,a,api);G.hit(s,a,15,api);G.fire(s,api);G.hurt(s,3,foe,api);
    assert.deepEqual(structuredClone(s),snap);
    assert.equal(stats().speed,1);
  }
  s.phase='fight';G.end(s);
  assert.equal(s.gadgets.run,null);
  assert(!s.effects.some(e=>e.gadget));
  s.wave++;G.begin(s,api);assert.equal(hurt(120),0);
  assert.equal(stats().speed,1.35);
});

test('单枪命中去重、次生击败不连炸，不穿墙，不误伤友军，清图不记道具击败',()=>{
  const {s,a,b,l,hit,kill,fire}=rig('Dynamite','Dice','Pig','Shell','Box');
  hit();const after=a.hp;
  G.hit(s,b,80,api);assert.equal(a.hp,after);assert.equal(b.hp,100);
  s.map.closed=true;fire({empty:true});assert.equal(b.hp,100);
  s.map.closed=false;
  b.hp=10;l.team=0;
  kill(a);
  assert(b.dead);assert.equal(s.gadgets.run.kills,1);
  assert.equal(s.gadgets.procs.gdDynamite,1);
  assert.equal(s.player.money,145);assert.equal(l.hp,100);
  kill(a);assert.equal(s.gadgets.run.kills,1);
  s.clearing=true;kill(s.actors[3]);kill(s.actors[4]);
  assert.equal(s.gadgets.run.kills,1);
  assert.equal(s.drops.length,0);
  const hidden=rig('Prism','Spool','Alarm','Hammer','Rotor','Saw','Dynamite','Scarf','Comet');
  hidden.s.map.closed=true;
  hidden.a.shield=95;
  hidden.tower().flash=.1;hidden.land();hidden.tick();hidden.fire();hidden.hit(hidden.a,{crit:true});
  hidden.kill(hidden.b);assert.equal(hidden.s.hits.length,0);assert.equal(hidden.a.shield,95);
  assert(!hidden.a.jammed&&!hidden.a.chill);
});

test('独立的随机序列、只读目录，换枪和走动不会补火箭，不能叠加同次返弹',()=>{
  const run=()=>{
    const {s,p,a,tick,hit,fire,swap,walk}=rig('Lottery','Dice','Case','Train','Beads','Parcel','Shell','Clip','Pouch');
    const ids=['seed','dropSeed','critSeed','shotSeed'];
    const seeds=ids.map(k=>s[k]);
    const seed=s.gadgets.seed;
    for(let i=0;i<5;i++){G.items(s);G.catalog();G.stats(s,{speed:1,haste:1,reload:1,magnet:0});}
    assert.equal(s.gadgets.seed,seed);
    hit();assert.notEqual(s.gadgets.seed,seed);
    assert.deepEqual(ids.map(k=>s[k]),seeds);
    p.stock.rocket={ammo:2,reserve:0};p.slots.primary='rocket';swap('rocket');walk();tick(.6);
    hit(a,{empty:true});fire({empty:true});swap();hit();swap('rocket');walk();
    assert.deepEqual(p.stock.rocket,{ammo:2,reserve:0});
    assert.deepEqual(ids.map(k=>s[k]),seeds);
    return [s.gadgets.seed,p.money,p.armor,p.stock.pistol.reserve,a.hp];
  };
  assert.deepEqual(run(),run());
  const {s,p,a,hit}=rig('Clip');p.ammo=1;hit(a,{empty:true});
  G.hit(s,a,10,api);assert.equal(p.ammo,2);assert.equal(p.reserve,59);
});

test('正式短炮同一枪的末发回填与群伤均生效，二次爆炸计金币但不连炸，致命防护只挡一次',()=>{
  const s=market(),p=s.player;
  p.money=1e9;
  const wanted=new Set(['gdClip','gdShell','gdPig','gdFloat','gdDynamite','gdBoot']);
  for(let i=0;i<5000 && wanted.size;i++){
    for(const row of M.items(s)){
      if(!wanted.delete(row.id))continue;
      assert.match(S.buy(s,row.id),/已获得/);
    }
    if(wanted.size)S.buy(s,'refresh');
  }
  assert.equal(wanted.size,0);
  S.buy(s,'shorty');S.closeShop(s);S.step(s,{},3);
  p.a=0;s.freeze=6;
  S.step(s,{forward:1},dt);
  assert(Math.abs(p.speed-S.weapons.shorty.speed*.7*1.35)<1e-6);
  for(const enemy of s.actors)enemy.dead=true;
  const [a,b,c]=s.actors;
  for(const [who,x,y,hp] of [[a,1.4,0,1],[b,1.4,.7,1],[c,1.6,-1.3,100]]){
    Object.assign(who,{kind:'grunt',team:1,dead:false,x:p.x+x,y:p.y+y,hp,maxHp:100,shield:0,cd:40});
  }
  p.pitch=S.aimAt(s,a,'body');p.ammo=1;
  const coins=p.money,reserve=p.reserve;
  S.step(s,{fire:true,aim:true},dt);
  assert.equal(p.lastShot.empty,true);
  assert.equal(p.lastShot.hits,1);
  assert.equal(p.ammo,1);assert.equal(p.reserve,reserve-1);
  assert.equal(p.kills,2);assert.equal(p.money-coins,445);
  assert.equal(c.hp,58);
  for(const id of ['gdClip','gdShell','gdPig','gdDynamite'])assert.equal(s.gadgets.procs[id],1,id);
  Object.assign(c,{kind:'runner',x:p.x+.7,y:p.y,damage:500,cd:0});
  s.freeze=0;
  S.step(s,{},dt);assert.equal(p.hp,100);assert.equal(s.gadgets.procs.gdFloat,1);
  c.cd=0;S.step(s,{},dt);
  assert(p.dead);assert.equal(s.phase,'end');assert.equal(s.gadgets.run,null);
});

test('持刀赶路单独累计距离，墙边空踏和持枪移动都不计入草药',()=>{
  const {p,tick,swap}=rig('Dagger');
  p.speed=2;tick(1.9);p.speed=0;
  swap('knife');p.speed=2;tick(.1);assert.equal(p.hp,50);
  p.speed=0;p.moving=1;tick(5);assert.equal(p.hp,50);
  swap('rifle');p.speed=2;tick(2);p.speed=0;
  swap('knife');p.speed=2;tick(1.9);assert.equal(p.hp,57);
});
test('友军、上一波对象、复制出来的敌人不能触发奖励或消耗一次性防护',()=>{
  const {s,a,b,hit,hurt,kill}=rig('Pig','Dice','Float');
  const stale=Object.assign({},a);
  b.team=0;
  for(const who of [stale,b]){
    hit(who);assert.equal(hurt(200,who),200);kill(who);
  }
  assert.equal(s.player.money,100);assert.deepEqual(s.gadgets.procs,{});
  assert.equal(hurt(200,a),0);kill(a);assert.equal(s.player.money,145);
});
test('目录与实际报价、中文说明保持一致',()=>{
  const docs=readFileSync(require.resolve('../docs/cards18.md'),'utf8');
  for (const d of G.catalog()) {
    assert(docs.includes('| '+d.name+' | '+d.price+' | '+d.detail+' | `'+d.id+'` |'),d.id);
  }
});
