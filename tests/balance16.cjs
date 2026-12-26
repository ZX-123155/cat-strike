// node tests/balance16.cjs [每张图每位首领的种子数=3] [目标波数=6] [--extra] [--rifle] [--jsonl]
// [--boss=owl] [--level=impossible]
// 只用正式内核、玩家输入和公开商店。--extra 追踪同一首领的另一份配方，--rifle 在进化后仍用步枪。
'use strict';
const assert = require('node:assert/strict');
const { parseArgs } = require('node:util');
const { visible } = require('./balance.cjs');
const { values: opts, positionals } = parseArgs({ allowPositionals:true, options:{
  extra:{type:'boolean'}, rifle:{type:'boolean'}, jsonl:{type:'boolean'},
  boss:{type:'string'}, level:{type:'string'}
}});
const [count=3, horizon=6] = positionals.map(Number);
assert.ok(positionals.length <= 2 && Number.isInteger(count) && count >= 1 && count <= 100);
assert.ok(Number.isInteger(horizon) && horizon >= 5 && horizon <= 30);
global.window = {};
for (const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])
  require('../game/'+name+'.js');
const {Sim:S, Market:M, Growth:G, Bounty, Bosses:B, Evolution:E, Rogue, Gadgets} = window;
const maps = ['dock','town','pine','market','reef','park'];
const levels = Object.keys(S.rules).filter(id => !opts.level || opts.level===id);
assert.ok(levels.length,'难度不存在');
const bosses = Object.keys(B.defs);
const create = (map, seed, level) => S.create('survival',map,5,'attack',seed,level);
const extra = {rhino:'rifle', bear:'hmg', owl:'sniper', queen:'mg'};
const groups = bosses.filter(id => (!opts.extra || extra[id]) && (!opts.boss || opts.boss===id));
assert.ok(groups.length,'首领不存在或没有第二条进化路线');
const cap = (n, v) => Math.max(-v, Math.min(v,n));
const round = n => Math.round(100*n)/100;
const median = xs => {
  if (!xs.length) return null;
  xs.sort((a,b) => a-b);
  return round((xs[(xs.length-1)>>1] + xs[xs.length>>1])/2);
};

// 先按公开预告分层。每种首领取遇到的前 6 × count 个不同种子，轮流分给六张地图。
// 配方切换、难度对比和更长波次始终使用同一批开局，不筛除死亡、超时、误杀或清图。
function scenarios() {
  const found = Object.fromEntries(groups.map(id => [id,0])), rows = [];
  for (let i=0; rows.length < groups.length*maps.length*count; i++) {
    assert.ok(i<200000, '首领预告未覆盖所有分组');
    const seed = Math.imul(i+1244,1597334677) >>> 0;
    const boss = B.peek(create(maps[0],seed,levels[0]));
    if (!(found[boss] < maps.length*count)) continue;
    rows.push({seed,boss,map:maps[found[boss]++%maps.length]});
  }
  return rows;
}

// 只对视野内且未被地图遮挡的目标瞄准，按 50 ms 更新输入，内核仍用 60 Hz。
function aim(s, idle, blocked) {
  const p=s.player, gun=S.weapons[p.weapon];
  let target, rank=Infinity, yaw=.255, near=Infinity;
  for (const a of s.actors) {
    if (a.dead || a.team===p.team) continue;
    const x=a.x-p.x, y=a.y-p.y, angle=Math.atan2(y,x)-p.a;
    const off=Math.atan2(Math.sin(angle),Math.cos(angle));
    if (Math.abs(off)>.79 || !visible(s,a)) continue;
    const d=Math.hypot(x,y), order=d+Math.abs(off)*9+(a.kind==='boss'?8:a.kind==='shield'?4:0);
    if (order >= rank) continue;
    target=a; rank=order; yaw=off; near=d;
  }
  const pitch=target?S.aimAt(s,target,'head'):0;
  const input={turn:cap(yaw,.29), tilt:cap(pitch-p.pitch,.19),
    aim:!!target && near>=1.3, fire:!!target && Math.abs(yaw)<.265 && Math.abs(pitch-p.pitch)<.2,
    jump:!target || near<=5 || !!p.reload || s.time-p.hurtAt<.6, reload:!target && p.ammo<gun.mag*.45};
  if (near<2.6) input.right=.58;
  if (idle>50 && idle%50<18) input.right=1;
  if (!gun.mag && target && near>2.8) {
    input.forward=1;
    // 贴墙时视线能过、角色半径过不去。向前受阻半秒后，朝所在格中心侧移。
    if (blocked>=10) {
      const x=Math.floor(p.x)+.5-p.x, y=Math.floor(p.y)+.5-p.y;
      input.right=Math.sign(y*Math.cos(p.a)-x*Math.sin(p.a)) || 1;
    }
  }
  if (gun.mag && !p.ammo && !p.reserve) input.switchTo=Object.values(S.slots(p))
    .find(id=>id && (p.stock[id].ammo || p.stock[id].reserve)) || 'knife';
  return input;
}

// 倒计时内根据地图找背靠墙的掩体，不读下一波刷怪点。
function cover(s) {
  const {map,player:p}=s, queue=[{x:Math.floor(p.x),y:Math.floor(p.y),path:[]}], seen=new Set();
  const limit=Math.floor(S.weapons[p.weapon].speed*2.4);
  let best;
  for (const cell of queue) {
    const {x,y,path}=cell, key=y*map.w+x;
    if (seen.has(key) || map.grid[y][x]) continue;
    seen.add(key);
    const rays=Array.from({length:24},(_,k)=>{
      const a=k*Math.PI/12;
      let d=.25;
      while (d<10 && !map.grid[Math.floor(y+.5+d*Math.sin(a))][Math.floor(x+.5+d*Math.cos(a))]) d+=.25;
      return d;
    });
    const score=rays.reduce((n,r)=>n+Math.min(r,8),0)+.1*path.length;
    if (!best || score<best.score) best={path,score,yaw:rays.indexOf(Math.max(...rays))*Math.PI/12};
    if (path.length<limit) for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const next={x:x+dx,y:y+dy};
      queue.push({...next,path:path.concat(next)});
    }
  }
  return {path:[queue[0],...best.path], yaw:best.yaw};
}
function countdown(s, weapon) {
  const p=s.player;
  assert.ok(S.closeShop(s));
  S.step(s,{switchTo:weapon,reload:true},.05);
  assert.equal(p.weapon,weapon);
  const {path,yaw}=cover(s);
  for (let i=1;i<60;i++) {
    const turn=cap(Math.atan2(Math.sin(yaw-p.a),Math.cos(yaw-p.a)),.29);
    const input={turn,level:true};
    if (path.length) {
      const dx=path[0].x+.5-p.x, dy=path[0].y+.5-p.y, d=Math.hypot(dx,dy);
      const stride=S.weapons[weapon].speed*.05*G.stats(s).speed, a=p.a+turn;
      input.forward=(dx*Math.cos(a)+dy*Math.sin(a))/Math.max(stride,d);
      input.right=(dy*Math.cos(a)-dx*Math.sin(a))/Math.max(stride,d);
      if (d<=stride+1e-6) path.shift();
    }
    S.step(s,input,.05);
  }
  assert.equal(s.phase,'fight');
}

function inventory(s, row) {
  const cards=M.items(s);
  assert.equal(cards.length,6);
  assert.equal(new Set(cards.map(o=>o.id)).size,6);
  if (s.wave<5) row.batches.push(cards.map(o=>o.id));
  return cards;
}
function purchase(s,id,row) {
  const goods=S.items(s).find(o=>o.id===id), item=goods || M.items(s).find(o=>o.id===id);
  if (!item || item.disabled) return false;
  const before=s.player.money;
  S.buy(s,id);
  assert.equal(before-s.player.money,item.price,id);
  assert.ok(s.player.money>=0);
  if (!goods) assert.ok(M.items(s).some(o=>o.id===id && o.sold && o.disabled));
  row.bought.push([s.wave,id,item.price]);
  return true;
}
function refresh(s,row) {
  const before=s.player.money, price=G.refreshCost(s);
  assert.ok(before>=price);
  S.buy(s,'refresh');
  assert.equal(before-s.player.money,price);
  row.bought.push([s.wave,'refresh',price]);
  return inventory(s,row);
}
function opening(s,row,cards) {
  const p=s.player, id=s.market.tracked, r=E.recipes[id];
  assert.equal(r.relic,row.boss);
  assert.ok(cards.some(o=>o.id===r.skill && !o.price && !o.disabled && o.focus));
  assert.ok(cards.some(o=>o.id===r.round && !o.price && !o.disabled && o.focus));
  const price=S.weapons[id].price;
  const cost=id=>S.items(s).find(o=>o.id===id).price;
  const kit=cards.find(o=>o.id.endsWith('Kit'));
  assert.ok(kit);
  row.opening={gold:p.money,recommended:id,price,gun:p.money>=price,
    armor:p.money>=price+cost('armor'),supply:p.money>=price+cost('armor')+cost('ammo'),
    kit:p.money>=price+kit.price,full:p.money>=cards.reduce((n,o)=>n+o.price,0)};
  row.route=opts.extra ? extra[row.boss] : id;
  row.opening.routeBudget=p.money>=S.weapons[row.route].price+(opts.extra ? G.refreshCost(s) : 0);
  if (opts.extra) {
    S.buy(s,'track:'+row.route);
    cards=refresh(s,row);
  }
  const recipe=E.recipes[row.route];
  assert.ok(cards.some(o=>o.id===recipe.skill && !o.price));
  assert.ok(cards.some(o=>o.id===recipe.round && !o.price));
  return cards;
}
const build=['damage','leech','health','regen','orbiter','medicKit','gunKit','aegis','haste','battery',
  'harpoon','chain','blast','crit','flameKit','gasKit','gdStraw','gdFloat','gdDonut','gdClutch','gdBattery',
  'gdFan','gdSpikes','gdHorn','gdRadar','gdHammer','gdAnvil','gdShellback','gdCrown','gdVisor','gdMask','gdFang'];
const preferences={
  skill:['triple','focus','pawKing','pinpoint','pawLast','pawCrown','pawPristine','pawSet','leap','rescue','refit','ambush','hunt','skate'],
  round:['mend','shatter','fuse','ice','scatter','bounce','bell','cleanse','pierce','acid','recycle','fish']
};
function learn(s,row,cards) {
  for (const [kind,order] of Object.entries(preferences)) {
    const item=cards.find(o=>o.kind===kind && !o.price && !o.disabled);
    if (item) assert.ok(purchase(s,item.id,row));
    const best=order.find(id=>s.rogue.levels[id]);
    if (best && s.rogue.equipped[kind]!==best) S.buy(s,'equip:'+best);
  }
}
function shop(s,row) {
  const p=s.player, wave=s.wave;
  let cards=inventory(s,row);
  if (wave===1) cards=opening(s,row,cards);
  learn(s,row,cards);
  if (wave===4 && Bounty.view(s).contracts.some(c=>c.id==='rush')) S.buy(s,'bounty:rush');
  const prize=Bounty.view(s).offers[0];
  if (prize) S.buy(s,'bounty:'+prize.id);
  if (!p.owned.includes('rifle')) purchase(s,'rifle',row);
  if (!p.owned.includes(row.route) && wave>=2) purchase(s,row.route,row);
  if (!row.prepared && p.owned.includes(row.route)) {
    const r=E.recipes[row.route];
    assert.ok(s.rogue.levels[r.skill] && s.rogue.levels[r.round]);
    row.prepared=wave;
  }
  const weapon=(!opts.rifle && E.has(s,row.route)) ? row.route : p.owned.includes('rifle')?'rifle':'pistol';
  // 有临时火箭筒时主武器槽由它占据，军需的 equipped 字段对应归还后手持的枪。
  if (weapon!=='knife' && !S.items(s).find(o=>o.id===weapon).equipped) assert.ok(purchase(s,weapon,row));
  const mag=S.weapons[weapon].mag;
  if (mag && p.stock[weapon].reserve<mag*(wave%5===4?5:3)) purchase(s,'ammo',row);
  if (p.armor<35 || wave%5===4) purchase(s,'armor',row);
  // 高价的第二配方要攒钱。补给完成后，其他闲钱择优买在售道具。
  if (p.owned.includes(row.route) || wave===1) {
    for (let batch=0;batch<3;batch++) {
      for (const id of build) if (cards.some(o=>o.id===id && !o.disabled)) purchase(s,id,row);
      if (batch===2 || p.money<G.refreshCost(s)+500) break;
      cards=refresh(s,row);
    }
  }
  return p.slots.primary==='rocket' ? 'rocket' : weapon;
}

function fight(s,row) {
  const p=s.player, wave=s.wave, actor=s.actors.find(a=>a.bossId), job=s.bounty.active;
  let idle=0, blocked=0;
  if (actor) {
    const n=wave-1, hp=3*Math.round(650*(1+.08*n+.0045*n*n));
    assert.equal(actor.hp,hp);
    if (wave===5) {
      assert.equal(actor.bossId,row.boss);
      row.fifth={hp,job:job.id,shots:0,weapon:p.weapon,ammo:p.ammo+p.reserve,guard:false,empty:false};
    }
  }
  for (let i=0; i<2400 && s.phase==='fight'; i++) {
    const input=aim(s,idle,blocked), before=p.lastShot;
    idle=input.fire?0:idle+1;
    if (wave===5) {
      if (B.guard(s,actor)?.active) row.fifth.guard=true;
      if (p.weapon!=='rocket' && S.weapons[p.weapon].mag && !p.ammo && !p.reserve) row.fifth.empty=true;
    }
    S.step(s,input,.05);
    blocked=input.forward && p.speed<.15 ? blocked+1 : 0;
    if (p.lastShot && p.lastShot!==before) {
      if (wave===5) row.fifth.shots++;
      if (wave===6 && p.lastShot.weapon===row.route && E.has(s,row.route)) row.used=true;
    }
  }
  if (wave===5) {
    const earned=s.treasures.awarded===wave, evolved=E.has(s,row.route);
    assert.equal(evolved,earned && !!row.prepared);
    if (earned) assert.equal(s.treasures.last.id,row.boss);
    const unlocked=Object.keys(E.recipes).filter(id=>E.has(s,id));
    Object.assign(row.fifth,{second:actor.stage===2,earned,evolved,unlocked,
      seconds:job.outcome?round(job.elapsed):null,reason:job.outcome?.reason,
      payout:s.phase==='buy' && job.outcome?.tier==='rush'});
  }
  if (wave===10) row.tenth={hp:actor.maxHp, boss:actor.bossId, second:actor.stage===2,
    earned:s.treasures.awarded===wave, seconds:job.outcome?round(job.elapsed):null, reason:job.outcome?.reason};
}
function run(scenario,level) {
  const {map,seed,boss}=scenario, s=create(map,seed,level);
  assert.equal(B.peek(s),boss);
  const row={...scenario,level,cleared:0,batches:[],bought:[]};
  for (;;) {
    fight(s,row);
    if (s.phase!=='buy') break;
    row.cleared=s.wave;
    if (row.cleared===horizon) break;
    const weapon=shop(s,row);
    countdown(s,weapon);
  }
  row.stop=row.cleared===horizon?'target':s.player.dead?'dead':'timeout';
  return row;
}
function summarize(label,rows) {
  const openings=rows.flatMap(r=>r.opening || []);
  const fifth=rows.flatMap(r=>r.fifth || []);
  const killed=fifth.filter(r=>r.earned && r.reason!=='nuke');
  const count=(xs,key)=>xs.filter(o=>o[key]).length;
  const pass=wave=>rows.filter(r=>r.cleared>=wave).length;
  return {label,n:rows.length,w1:openings.length,gun:count(openings,'gun'),armor:count(openings,'armor'),
    supply:count(openings,'supply'),kit:count(openings,'kit'),full:count(openings,'full'),
    routeBudget:count(openings,'routeBudget'),ready:count(rows,'prepared'),arrived:fifth.length,
    guard:count(fifth,'guard'),second:count(fifth,'second'),
    empty:count(fifth,'empty'),earned:count(fifth,'earned'),evolved:count(fifth,'evolved'),
    dual:fifth.filter(r=>r.unlocked.length>1).length,
    nuke:fifth.filter(r=>r.reason==='nuke').length,w5:pass(5),used:count(rows,'used'),
    w6:horizon>=6 ? pass(6) : null,at10:horizon>=10 ? count(rows,'tenth') : null,target:pass(horizon),
    rush:fifth.filter(r=>r.job==='rush').length,paid:count(fifth,'payout'),
    within:killed.filter(r=>r.seconds<=20).length,killSec:median(killed.map(r=>r.seconds)),
    waveShots:median(killed.map(r=>r.shots)),
    timeout:rows.filter(r=>r.stop==='timeout').length};
}
function coverage(rows) {
  const s=create(maps[0],1,levels[0]);
  const catalog={skill:Object.keys(Rogue.skill), round:Object.keys(Rogue.round),
    growth:Object.keys(G.levels(s)), tools:Object.keys(s.eng.levels), gadgets:Gadgets.ids};
  const seen=new Set(rows.flatMap(r=>r.batches.flat()));
  const sold=new Set(rows.flatMap(r=>r.bought.filter(([w])=>w<5).map(([,id])=>id)));
  return Object.entries(catalog).map(([kind,pool])=>({kind,total:pool.length,
    seen:pool.filter(id=>seen.has(id)).length,bought:pool.filter(id=>sold.has(id)).length}));
}
const rows=[];
for (const scenario of scenarios()) for (const level of levels) {
  try {
    const row=run(scenario,level);
    rows.push(row);
    if (opts.jsonl) console.log(JSON.stringify(row));
  } catch (error) {
    console.error({...scenario,level});
    throw error;
  }
}
function report(data,keys) {
  console.table(data.map(row=>Object.fromEntries(keys.split(' ').map(key=>[key,row[key]]))));
}
if (!opts.jsonl) {
  console.log({count,horizon,opts,samples:rows.length,
    batches:rows.reduce((n,r)=>n+r.batches.length,0)});
  const summary=levels.map(level=>summarize(level,rows.filter(r=>r.level===level)));
  const detail=levels.flatMap(level=>groups.map(id=>
    summarize(level+'/'+id,rows.filter(r=>r.level===level && r.boss===id))));
  report(summary,'label n w1 gun armor supply kit full routeBudget ready arrived');
  report(summary,'label arrived guard second empty earned evolved dual nuke w5 used w6 at10 target timeout');
  report(summary,'label arrived rush paid within killSec waveShots');
  report(detail,'label n arrived guard second earned evolved nuke w5 used w6 target killSec');
  console.table(coverage(rows));
  console.log('非清图通关且已进化的首个样本',Object.fromEntries(groups.map(id=>{
    const row=rows.find(r=>r.boss===id && r.cleared>=5 && r.fifth.evolved && r.fifth.reason!=='nuke');
    return [id,row?[row.map,row.seed,row.level,row.route]:null];
  })));
}
