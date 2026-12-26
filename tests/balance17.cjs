// node tests/balance17.cjs [每图每首领的种子数=1] [终止波次=10] [--player=regular|expert|both]
// 可选 --level=normal --map=dock --boss=rhino --body --plan=auto|linked|rescue|paths|rocket|catalog --jsonl
// node tests/balance17.cjs --report=artifacts/balance17-main.jsonl
// 只调用正式开局、玩家输入、商店与关店接口。输出中保留所有死亡与超时。
'use strict';
const assert = require('node:assert/strict');
const {parseArgs} = require('node:util');
const {visible} = require('./balance.cjs');
const {values:args,positionals} = parseArgs({allowPositionals:true,options:{
  level:{type:'string'}, map:{type:'string'}, boss:{type:'string'}, player:{type:'string',default:'regular'},
  plan:{type:'string',default:'linked'},body:{type:'boolean'},jsonl:{type:'boolean'},report:{type:'string'}
}});
const [count=1,limit=10]=positionals.map(Number);
assert.ok(positionals.length<=2 && Number.isInteger(count) && count>0 && count<=100);
assert.ok(Number.isInteger(limit) && limit>0 && limit<=30);
assert.ok(['linked','auto','rescue','paths','rocket','catalog'].includes(args.plan));
global.window={};
for(const id of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])
  require('../game/'+id+'.js');
const {Sim:S,Growth:G,Market:M,Rogue:R,Bosses:B,Evolution:E,Bounty,Gadgets}=window;
const maps=['dock','town','pine','market','reef','park'], bosses=Object.keys(B.defs);
const levels=Object.keys(S.rules).filter(id=>!args.level || args.level===id);
const players=['regular','expert'].filter(id=>args.player==='both'||args.player===id);
const create=(map,seed,level)=>S.create('survival',map,5,'attack',seed,level);
// 参照 1.6 已结算的整数生命，避免只拿新版本的 Growth.enemy 与其自身对比。
const bases={grunt:50,drone:36,shield:72,sniper:56,boss:650,runner:42,bomber:62,medic:58,
  flamer:54,elite:125,toxic:50,frost:52};
assert.deepEqual(Object.keys(S.enemies).sort(),Object.keys(bases).sort());
assert.equal(S.gold('impossible',200),100);
function verifySpawn(s) {
  const n=s.wave-1;
  assert.equal(s.phase,'fight');
  assert.equal(s.actors.length,S.roster(s.wave,s.difficulty).length);
  for(const a of s.actors) {
    const old=Math.round(bases[a.kind]*(1+.08*n+.0045*n*n))*(a.kind==='boss'?3:1);
    assert.equal(a.maxHp,old*3,a.kind+' wave '+s.wave);
    assert.equal(a.hp,a.maxHp,a.kind+' wave '+s.wave);
  }
}
assert.ok(levels.length && players.length && (!args.map || maps.includes(args.map)) &&
  (!args.boss || bosses.includes(args.boss)), '请检查地图、难度、玩家或首领参数');
const clamp=(v,m)=>Math.min(m,Math.max(-m,v));
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
const fix=v=>Math.round(v*100)/100;
function median(values) {
  if(!values.length) return null;
  values.sort((a,b)=>a-b);
  return fix((values[(values.length-1)>>1]+values[values.length>>1])/2);
}

// 复用 1.6 的分层方法。只看公开首领预告，按顺序轮流分图，再筛选命令行指定的分组。
function* scenarios() {
  const found=Object.fromEntries(bosses.map(id=>[id,0]));
  for(let i=0;Object.values(found).some(n=>n<maps.length*count);i++) {
    assert.ok(i<200000);
    const seed=Math.imul(i+1244,1597334677)>>>0;
    const boss=B.peek(create(maps[0],seed,levels[0]));
    if(found[boss]>=maps.length*count) continue;
    const map=maps[found[boss]++%maps.length];
    if(args.map && map!==args.map || args.boss && boss!==args.boss)continue;
    if(args.plan==='rocket' && !E.paths.rocket.some(r=>r.relic===boss))continue;
    const routes=args.plan==='paths'?Object.values(E.paths).flat().filter(r=>r.id!=='rocket' && r.relic===boss)
      .map(r=>[r.id,r.route]):[null];
    for(const level of levels)for(const player of players)for(const route of routes)
      yield {seed,map,boss,level,player,requested:route};
  }
}
// 火箭筒专项。仅向面前未隔墙的可见箱子靠近，途中仍按原来的速度、碰撞与射速行动。
function seekCrate(s,keys) {
  const p=s.player;
  if(p.owned.includes('rocket'))return;
  const zoom=p.zoom?(p.weapon==='sniper'?2.75:1.43):1;
  let nearest=10;
  for(const item of s.drops) {
    if(item.kind!=='crate')continue;
    const dx=item.x-p.x,dy=item.y-p.y,d=Math.hypot(dx,dy),off=wrap(Math.atan2(dy,dx)-p.a);
    if(d>=nearest || Math.abs(off)>Math.atan(.89/zoom) || !visible(s,item))continue;
    if(Math.abs((.16-S.eyeHeight(p))/Math.max(.1,d)-p.pitch)>.49/zoom)continue;
    nearest=d;
    keys.forward=Math.cos(off-keys.turn);
    keys.right=Math.sin(off-keys.turn);
  }
}

// 以 16:9 横屏视野保守取样。只有画面内、未隔墙的目标可用于瞄准。
function look(s) {
  const p=s.player,zoom=p.zoom?(p.weapon==='sniper'?2.75:1.43):1;
  let pick, best=Infinity;
  for(const a of s.actors) {
    if(a.dead || a.team===p.team)continue;
    const dx=a.x-p.x,dy=a.y-p.y,yaw=wrap(Math.atan2(dy,dx)-p.a);
    if(Math.abs(yaw)>Math.atan(.89/zoom)||!visible(s,a))continue;
    const d=Math.hypot(dx,dy);
    const pitch=S.aimAt(s,a,args.body || a.kind==='drone'?'body':'head');
    if(Math.abs(pitch-p.pitch)>.49/zoom+.23/d)continue;
    const danger=a.kind==='boss'?7:a.kind==='shield'?4:a.kind==='bomber'?-3:0;
    const rank=d+Math.abs(yaw)*8+danger;
    if(rank<best){pick={id:a.id,d,yaw,pitch,body:S.aimAt(s,a,'body')};best=rank;}
  }
  return pick;
}
function inputs(s,brain,tick) {
  const p=s.player,gun=S.weapons[p.weapon],expert=brain.expert,target=look(s);
  const {d=Infinity,yaw=expert ? .25 : .24,pitch=0}=target || {};
  brain.lock=target && target.id===brain.id?brain.lock+1:0;
  if(target && !brain.lock)brain.contacts++;
  brain.id=target?.id;
  const error=expert?0:.022;
  const turn=clamp(yaw+(target?error*Math.sin(1.73*tick):0),expert ? .29 : .32);
  // 普通组每次新接敌先向胸口压枪，三次里有一次前 0.9 秒停在胸口，其余在 0.2 秒内抬枪。
  const low=!args.body && !expert && target && brain.lock<(brain.contacts%3===0?9:2);
  const tilt=clamp((low?target.body:pitch)-p.pitch+(target?error*(1.2*Math.cos(1.17*tick)-.35):0),.18);
  const ready=target && (expert || brain.lock>=1) && Math.abs(yaw)<.27 && Math.abs(pitch-p.pitch)<.18;
  const input={turn,tilt,fire:!!ready,aim:!!target && d>=1.35,
    reload:!target && p.ammo<S.capacity(p)*.4 && !p.reload && p.reserve>0};
  brain.idle=ready?0:brain.idle+brain.dt;
  const hurt=s.time-p.hurtAt<.6;
  input.jump=expert?(!target || d<5 || !!p.reload || hurt):!!p.reload || (hurt && tick%12===0);
  if(d<(expert?2.6:4) || p.reload || hurt && !target)input.right=expert ? .58 : tick%24<12 ? .45 : -.45;
  if(brain.idle>2.5 && brain.idle%2.5<.95)input.right=1;
  if(!gun.mag && target && d>1.05) {
    input.forward=1;
    if(brain.stuck>.45){
      const dx=Math.floor(p.x)+.5-p.x,dy=Math.floor(p.y)+.5-p.y;
      input.right=Math.sign(dy*Math.cos(p.a)-dx*Math.sin(p.a))||1;
    }
  }
  if(gun.mag && !p.ammo && !p.reserve)input.switchTo=Object.values(S.slots(p))
    .find(id=>id && (p.stock[id].ammo||p.stock[id].reserve)) || 'knife';
  return input;
}

// 倒计时只看地形。找附近能背靠墙站立的格子，经中心点逐格移动。
function cover(s,expert) {
  const {map:{grid,w},player:p}=s,reach=Math.floor(S.weapons[p.weapon].speed*(expert?2.35:1.65));
  const start={x:Math.floor(p.x),y:Math.floor(p.y)};
  const queue=[{...start,path:[start]}],seen=new Set();
  let best;
  for(const {x,y,path} of queue) {
    if(seen.has(y*w+x) || grid[y][x])continue;
    seen.add(y*w+x);
    const rays=Array.from({length:16},(_,i)=>{
      const angle=i*Math.PI/8;
      let d=.25;
      while(d<9 && !grid[Math.floor(y+.5+d*Math.sin(angle))][Math.floor(x+.5+d*Math.cos(angle))])d+=.25;
      return d;
    });
    const score=rays.reduce((n,d)=>n+Math.min(8,d),0)+path.length*(expert ? .1 : 1);
    if(!best || score<best.score)best={score,path,yaw:rays.indexOf(Math.max(...rays))*Math.PI/8};
    if(path.length<=reach)for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
      const step={x:x+dx,y:y+dy};
      queue.push({...step,path:path.concat(step)});
    }
  }
  return best;
}
function countdown(s,weapon,expert) {
  const p=s.player,dt=expert ? .05 : .1,time=s.time,wave=s.wave;
  assert.ok(S.closeShop(s));
  S.step(s,{switchTo:weapon,reload:true},dt);
  assert.equal(weapon,p.weapon);
  const {path,yaw}=cover(s,expert),stride=dt*S.weapons[weapon].speed*G.stats(s).speed;
  for(let i=1;i<3/dt;i++) {
    const turn=clamp(wrap(yaw-p.a),.29),keys={turn,level:true};
    if(path.length) {
      const dx=path[0].x+.5-p.x,dy=path[0].y+.5-p.y,d=Math.hypot(dx,dy),a=p.a+turn;
      keys.forward=(dx*Math.cos(a)+dy*Math.sin(a))/Math.max(stride,d);
      keys.right=(dy*Math.cos(a)-dx*Math.sin(a))/Math.max(stride,d);
      if(d<=stride+1e-6)path.shift();
    }
    S.step(s,keys,dt);
  }
  assert.ok(Math.abs(s.time-time-3)<1e-7);
  assert.equal(s.phase,'fight');
  assert.equal(s.wave,wave+1);
}

function stock(s,store) {
  const cards=M.items(s);
  assert.equal(cards.length,6);
  assert.equal(new Set(cards.map(c=>c.id)).size,6);
  store.batches.push(cards.map(c=>c.id));
  return cards;
}
function buy(s,store,id) {
  const p=s.player,before=p.money;
  const item=id==='refresh'?{price:G.refreshCost(s)}:S.items(s).find(c=>c.id===id)||M.items(s).find(c=>c.id===id);
  if(!item || item.disabled || item.price>before)return false;
  if(id==='ammo')assert.equal(item.price,150);
  const prior=id==='ammo' && p.owned.filter(key=>key!=='rocket' && S.capacity(p,key))
    .map(key=>[key,p.stock[key].reserve]);
  S.buy(s,id);
  assert.equal(before-p.money,item.price,id);
  assert.ok(p.money>=0);
  if(item.kind)assert.ok(M.items(s).some(c=>c.id===id && c.sold && c.disabled));
  if(id==='armor')assert.equal(p.armor,50);
  if(id==='capacity')for(const key of p.owned)assert.ok(p.stock[key].ammo<=S.capacity(p,key));
  if(prior)for(const [key,reserve] of prior) {
    assert.equal(p.stock[key].ammo,S.capacity(p,key));
    assert.equal(p.stock[key].reserve,reserve+4*S.capacity(p,key));
  }
  store.bought.push([id,item.price]);
  return true;
}
function choose(s,id) {
  const before=s.player.money;
  assert.notEqual(S.buy(s,id),'当前无法选择',id);
  assert.equal(s.player.money,before,id);
}
// 按公开首领预告决定主武器和分支。自动推荐组保持默认配方，同样先买步枪过渡。
function plan(s,game,store,cards) {
  const linked={rhino:['rifle',0],wolf:['rifle',1],frog:['rifle',2],
    queen:['mg',0],bear:['hmg',0],owl:['hmg',1]};
  const auto=s.market.tracked;
  if(s.wave===1)assert.equal(E.recipe(s,auto).relic,game.boss);
  const [weapon,path]=game.requested || (args.plan==='auto'?[auto,0]:linked[game.boss]);
  if(path)choose(s,'path:'+weapon+':'+path);
  if(s.market.tracked!==weapon)choose(s,'track:'+weapon);
  const r=E.recipe(s,weapon);
  assert.equal(r.relic,game.boss);
  assert.equal(E.route(s,weapon),path);
  game.route={weapon,path,auto};
  if(weapon!==auto || path || !cards.some(c=>c.id===r.skill && !c.price)) {
    assert.ok(buy(s,store,'refresh'));
    cards=stock(s,store);
  }
  for(const id of [r.skill,r.round])assert.ok(cards.some(c=>c.id===id && c.focus && !c.price && !c.disabled));
  return cards;
}
// 高难配装对照。首波先付 100 刷出标配的汲取路线，再付 200 追踪正义的鹰眼与碎盾。
// 从第二家商店起再补主武器材料，未买武器也可以先学该路线的天赋与弹头。
function rescue(s,store) {
  choose(s,'path:pistol:2');
  assert.ok(buy(s,store,'refresh'));
  stock(s,store);
  for(const id of ['pawMint','capSip'])assert.ok(buy(s,store,id));
  buy(s,store,'armor');
  if(s.player.money>=G.refreshCost(s)+520) {
    choose(s,'track:sheriff');
    assert.ok(buy(s,store,'refresh'));
    stock(s,store);
    for(const id of ['pinpoint','shatter'])assert.ok(buy(s,store,id));
  }
  if(s.player.reserve<5*S.capacity(s.player))buy(s,store,'ammo');
  for(const c of M.items(s))if(score(c)>=43)buy(s,store,c.id);
}
function rocketMaterials(s,game,store) {
  const r=E.paths.rocket.find(r=>r.relic===game.boss);
  if(r.route)choose(s,'path:rocket:'+r.route);
  if(s.market.tracked!=='rocket')choose(s,'track:rocket');
  assert.ok(buy(s,store,'refresh'));
  const cards=stock(s,store);
  for(const id of [r.skill,r.round])assert.ok(cards.some(c=>c.id===id && !c.price && !c.disabled));
  game.rocket={path:r.route,early:0,final:0};
  return cards;
}
const prefs={
  skill:['pinpoint','pawKing','focus','triple','pawAnchor','pawLast','pawCrown','pawPristine','pawSet',
    'leap','pawPocket','refit','hunt','rescue','ambush','skate','scope','tail'],
  round:['capSip','mend','shatter','bell','capHeart','capWard','capTonic','capShell','ice','fuse','capHunter',
    'scatter','bounce','cleanse','recycle','pierce','fish','acid']
};
const priority=['leech','regen','medicKit','damage','health','orbiter','haste','gunKit','crit','capacity',
  'aegis','flameKit','gasKit','battery','harpoon','chain','reload','blast','gdStraw','gdFloat','gdDonut'];
function score(card) {
  const {id,kind}=card,list=prefs[kind];
  if(list)return list.includes(id)?42-list.indexOf(id):0;
  if(priority.includes(id))return 50-priority.indexOf(id);
  const gadget=Gadgets.defs[id];
  if(!gadget || ['Blade','Draw','Sprint','Vault','Drone','Dodge','Build'].includes(gadget.trigger))return 0;
  if(['Fish','Vial','Plate','Tonic','Fang','Drum','Ward'].includes(gadget.effect))return 43;
  return ['Coin','Cell','Magnet','Pack'].includes(gadget.effect)?0:20;
}
function equip(s,store) {
  for(const [kind,order] of Object.entries(prefs)) {
    const known=Object.keys(s.rogue.levels).filter(id=>s.rogue.levels[id] && Object.hasOwn(R[kind],id));
    const wanted=[...new Set([...order.filter(id=>known.includes(id)),...R.loadout(s,kind),...known])].slice(0,3);
    for(const id of R.loadout(s,kind))if(!wanted.includes(id))choose(s,'equip:'+id);
    for(const id of wanted)if(!R.loadout(s,kind).includes(id))choose(s,'equip:'+id);
    store[kind]=R.loadout(s,kind);
    assert.deepEqual(store[kind].slice().sort(),wanted.sort());
  }
}
function shop(s,game) {
  const p=s.player,w=s.wave,nextBoss=w%5===4;
  const store={wave:w,open:p.money,batches:[],bought:[]};
  game.stores.push(store);
  let cards=stock(s,store);
  if(args.plan==='rescue' && w===1) {
    rescue(s,store);
    finishShop(s,store,'pistol',game);
    return;
  }
  if(!game.route)cards=plan(s,game,store,cards);
  if(args.plan==='rocket' && w===2)cards=rocketMaterials(s,game,store);
  for(const c of cards)if(!c.price && !c.disabled)assert.ok(buy(s,store,c.id));
  const bounty=Bounty.view(s);
  if(bounty.contracts.some(c=>c.id==='rush'))choose(s,'bounty:rush');
  const prize=['soup','shell','core','gear','arc','luck'].find(id=>bounty.offers.some(c=>c.id===id));
  if(prize)choose(s,'bounty:'+prize);
  if(!p.owned.includes('rifle'))assert.ok(buy(s,store,'rifle'));
  const {weapon}=game.route;
  if(!p.owned.includes(weapon) && w>=2)buy(s,store,weapon);
  if(!game.prepared && E.stage(s,weapon)>=2)game.prepared=w;
  const use=E.has(s,weapon) || (S.weapons[weapon].slot==='primary' && p.owned.includes(weapon))?weapon:'rifle';
  if(use!=='knife' && !S.items(s).find(c=>c.id===use).equipped)assert.ok(buy(s,store,use));
  const primary=S.capacity(p,use)?use:'rifle';
  const reserve=S.capacity(p,primary)*(nextBoss?6:3);
  if(p.stock[primary].reserve<reserve)buy(s,store,'ammo');
  if(p.armor<35 || nextBoss)buy(s,store,'armor');
  if(p.owned.includes(weapon) || w===1)for(let batch=0;batch<3;batch++){
    if(args.plan==='catalog') {
      // 独立图鉴抽样组只买特殊道具，优先非工程项。不借用其他局的图鉴记录决定本局选择。
      for(const c of cards.filter(c=>c.kind==='special').reverse())buy(s,store,c.id);
    } else for(const c of cards.filter(c=>c.price && score(c)).sort((a,b)=>score(b)-score(a)))buy(s,store,c.id);
    if(batch===2 || p.money<G.refreshCost(s)+520)break;
    assert.ok(buy(s,store,'refresh'));
    cards=stock(s,store);
  }
  finishShop(s,store,use,game);
}
function finishShop(s,store,use,game) {
  const p=s.player;
  equip(s,store);
  store.close=p.money;
  assert.equal(store.open-store.close,store.bought.reduce((sum,[,price])=>sum+price,0));
  const time=s.time;
  S.step(s,{},60);
  assert.equal(s.time,time);
  countdown(s,p.slots.primary==='rocket'?'rocket':use,game.player==='expert');
}

function fight(s,game) {
  verifySpawn(s);
  const p=s.player,expert=game.player==='expert',dt=expert ? .05 : .1,time=s.time;
  const brain={expert,dt,lock:0,idle:0,stuck:0,contacts:0};
  const startGold=p.money,head=s.headGold,entryKills=p.kills;
  const boss=s.actors.find(a=>a.bossId),job=s.bounty.active;
  const wave={wave:s.wave,gun:p.weapon,stage:E.stage(s,p.weapon),ammo:p.ammo+p.reserve,shots:0,dry:false};
  if(boss)wave.boss={id:boss.bossId,max:boss.maxHp,contract:job.id};
  // 同一段持续输入能开多枪。音效回调按扳机记账，既不改玩家状态也不推进其他随机流。
  S.onSound=id=>{
    if(id!==p.weapon || !Object.hasOwn(S.weapons,id))return;
    wave.shots++;
    if(id==='rocket' && game.rocket) {
      const stage=E.stage(s,id);
      assert.equal(E.route(s,id),game.rocket.path);
      assert.ok(stage===2 || stage===3);
      game.rocket[stage===3?'final':'early']++;
    }
    if(s.wave===6 && id===game.route?.weapon && E.has(s,id))game.fired=true;
  };
  for(let tick=0;tick<120/dt && s.phase==='fight';tick++) {
    const input=inputs(s,brain,tick);
    if(args.plan==='rocket')seekCrate(s,input);
    if(input.switchTo)wave.dry=true;
    if(boss && B.guard(s,boss)?.active)wave.boss.guard=true;
    const last=p.lastShot;
    S.step(s,input,dt);
    if(p.lastShot!==last && p.lastShot?.headGold && p.lastShot.talents) {
      assert.ok(p.lastShot.bonus>0 && p.lastShot.bonus<=160);
      assert.ok(p.lastShot.directKill);
      wave.enhancedHead=true;
    }
    if(p.lastShot!==last && p.lastShot?.talents?.length===3 && p.lastShot.rounds?.length===3)
      wave.triple=true;
    brain.stuck=input.forward && p.speed<.15 ? brain.stuck+dt : 0;
  }
  S.onSound=null;
  Object.assign(wave,{clear:s.phase==='buy',seconds:fix(s.time-time),hp:p.hp,gold:p.money-startGold,
    bonus:s.headGold-head,kills:p.kills-entryKills,nuke:s.nuked});
  if(s.wave===1) {
    const base=S.gold(s.difficulty,200);
    assert.equal(wave.gold,wave.kills*base+wave.bonus+(wave.clear?S.gold(s.difficulty,300):0));
    wave.heads=wave.bonus/Math.round(base*.5);
    assert.ok(Number.isInteger(wave.heads) && wave.heads<=wave.kills);
  }
  if(boss) {
    const earned=s.treasures.awarded===s.wave;
    Object.assign(wave.boss,{second:boss.stage===2,hp:boss.hp,earned,seconds:job.outcome?fix(job.elapsed):null,
      reason:job.outcome?.reason,payout:job.outcome?.gold||0});
    if(s.wave===5){
      assert.equal(boss.bossId,game.boss);
      wave.boss.evolved=E.has(s,game.route.weapon);
      assert.equal(wave.boss.evolved,earned && !!game.prepared);
    }
  }
  game.waves.push(wave);
}
function run(config) {
  const {map,seed,boss,level}=config,s=create(map,seed,level);
  assert.equal(B.peek(s),boss);
  assert.equal(s.map.id,map);
  assert.equal(s.difficulty,level);
  assert.equal(s.player.money,0);
  assert.deepEqual(s.player.owned,['knife','pistol']);
  const game={...config,plan:args.plan,body:!!args.body,limit,waves:[],stores:[],cleared:0};
  for(;;) {
    fight(s,game);
    if(s.phase!=='buy')break;
    game.cleared=s.wave;
    if(game.cleared>=limit)break;
    shop(s,game);
  }
  game.stop=game.cleared===limit?'target':s.player.dead?'dead':'timeout';
  game.gadgets=Object.keys(s.gadgets.procs).filter(id=>s.gadgets.procs[id]);
  assert.ok(game.gadgets.every(id=>s.gadgets.levels[id]===1));
  return game;
}
const number=(rows,predicate)=>rows.filter(predicate).length;
const sum=(rows,metric)=>rows.reduce((total,row)=>total+metric(row),0);
const label=game=>game.player+'/'+game.level;
function summary(group) {
  const first=group.map(g=>g.waves[0]),opening=first.filter(w=>w.clear);
  const kills=sum(opening,w=>w.kills);
  return {group:label(group[0]),n:group.length,pass1:opening.length,
    hp1:median(opening.map(w=>w.hp)),time1:median(opening.map(w=>w.seconds)),shots1:median(opening.map(w=>w.shots)),
    headPct:kills?fix(sum(opening,w=>w.heads)*100/kills):null,
    gold1:median(opening.map(w=>w.gold)),bonus1:median(opening.map(w=>w.bonus)),dry1:first.filter(w=>w.dry).length,
    dry:number(group,g=>g.waves.some(w=>w.dry)),timeout:number(group,g=>g.stop==='timeout')};
}
function progress(group,horizon) {
  const result={group:label(group[0]),n:group.length};
  for(let wave=1;wave<=horizon;wave++)result['w'+wave]=number(group,g=>g.cleared>=wave);
  return {...result,ready:number(group,g=>g.prepared<=4),evolved:number(group,g=>g.waves[4]?.boss.evolved),
    fired6:number(group,g=>g.fired),slots:number(group,g=>g.stores.some(t=>t.skill.length===3 && t.round.length===3)),
    triple:number(group,g=>g.waves.some(w=>w.triple))};
}
function bossSummary(group,wave) {
  const battles=group.filter(g=>g.waves[wave-1]),entries=battles.map(g=>g.waves[wave-1]);
  const kills=entries.filter(w=>w.boss.earned && w.boss.reason!=='nuke');
  return {group:label(group[0]),wave,in:battles.length,ammo:number(battles,g=>g.stores[wave-2].bought.some(([id])=>id==='ammo')),
    guard:number(entries,w=>w.boss.guard),phase2:number(entries,w=>w.boss.second),earned:number(entries,w=>w.boss.earned),
    nuke:number(entries,w=>w.boss.reason==='nuke'),clear:number(entries,w=>w.clear),
    killSec:median(kills.map(w=>w.boss.seconds)),shots:median(kills.map(w=>w.shots)),
    within20:number(kills,w=>w.boss.seconds<=20),rush:number(entries,w=>w.boss.contract==='rush'),
    paid:number(entries,w=>w.boss.contract==='rush' && w.boss.reason==='success' && w.boss.payout>0)};
}
function coverage(rows) {
  const s=create(maps[0],1,levels[0]);
  const groups={skills:Object.keys(R.skill),rounds:Object.keys(R.round),growth:Object.keys(G.levels(s)),
    tools:Object.keys(s.eng.levels),gadgets:Gadgets.ids};
  assert.equal(groups.skills.length,100);
  assert.equal(groups.rounds.length,100);
  assert.equal(groups.tools.length+groups.gadgets.length,500);
  const seen=new Set(),bought=new Set(),activated=new Set();
  let batches=0;
  for(const game of rows) {
    for(const id of game.gadgets)activated.add(id);
    for(const store of game.stores) {
      batches+=store.batches.length;
      for(const batch of store.batches)for(const id of batch)seen.add(id);
      for(const [id] of store.bought)bought.add(id);
    }
  }
  console.log({batches,activatedGadgets:activated.size});
  console.table(Object.entries(groups).map(([kind,ids])=>({kind,pool:ids.length,
    seen:number(ids,id=>seen.has(id)),bought:number(ids,id=>bought.has(id))})));
}
function report(rows) {
  const horizon=rows[0].limit||Math.max(...rows.map(r=>r.waves.length));
  const groups=Object.values(Object.groupBy(rows,label));
  console.log({n:rows.length,horizon,plan:rows[0].plan,body:rows[0].body});
  console.table(groups.map(summary));
  if(horizon<2)return;
  console.table(groups.map(group=>progress(group,horizon)));
  for(let wave=5;wave<=horizon;wave+=5)console.table(groups.map(group=>bossSummary(group,wave)));
  coverage(rows);
  if(rows[0].plan==='rocket') {
    const routes=Object.groupBy(rows,g=>g.boss);
    console.table(Object.entries(routes).map(([boss,games])=>({boss,n:games.length,
      materials:number(games,g=>g.rocket),shots2:sum(games,g=>g.rocket?.early||0),
      shots3:sum(games,g=>g.rocket?.final||0),used3:number(games,g=>g.rocket?.final)})));
  }
  if(rows[0].plan==='paths'){
    const routes=Object.groupBy(rows,g=>g.requested.join('/'));
    console.table(Object.entries(routes).map(([route,games])=>({route,n:games.length,
      ready:number(games,g=>g.prepared<=4),evolved:number(games,g=>g.waves[4]?.boss.evolved),
      clear:number(games,g=>g.cleared>=5),used:number(games,g=>g.fired),
      usedWithoutNuke:number(games,g=>g.fired && g.waves[4].boss.reason!=='nuke')})));
  }
}
if(args.report) {
  const lines=require('node:fs').readFileSync(args.report,'utf8').trim().split(/\r?\n/);
  report(lines.map(JSON.parse));
} else {
  const rows=[];
  for(const config of scenarios()){
    try{
      const row=run(config);
      if(args.jsonl)console.log(JSON.stringify(row));
      else rows.push(row);
    } catch(err) {
      console.error(config);
      throw err;
    }
  }
  if(!args.jsonl){assert.ok(rows.length,'没有匹配的开局');report(rows);}
}
