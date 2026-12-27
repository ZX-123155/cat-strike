// 1.6 每项天赋在真实固定步长输入下分别验证命中与反例。只给靶场布置站位、装备和状态。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const key of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  require('../game/'+key+'.js');
}
const {Sim:S,Rogue:R}=window;
require('./fixture20.cjs').fullRoster(S);
const create=()=>S.create('survival','dock',5,'attack',16,'easy');
const frame=(s,input={},dt=1/60)=>S.step(s,input,dt);
function shop(s) {
  for(const a of s.actors){a.hp=0;a.dead=true;}
  frame(s);
  assert.equal(s.phase,'buy');
}
function next(s) {
  assert(S.closeShop(s));
  frame(s,{},3);
  assert.equal(s.phase,'fight');
}
function range(skill,level=1,weapon='pistol',round='shatter',gadgets=[]){
  const s=create(),p=s.player;
  shop(s);p.money=5000;
  if(weapon!=='pistol')S.buy(s,weapon);
  assert.equal(p.weapon,weapon);
  for(const id of gadgets)window.Gadgets.buy(s,id);
  for(let i=0;i<level;i++){
    assert(R.acquire(s,skill));
    if(round)assert(R.acquire(s,round));
  }
  Object.assign(p,{x:6.5,y:6.5,a:0,pitch:0,hurtAt:-10});
  next(s);
  const m=s.map;
  s.map={...m,elev:null,terrain:null,grid:m.grid.map((row,y)=>row.map((_,x)=>+(!x||!y||x===m.w-1||y===m.h-1)))};
  s.fields.clear();
  s.actors=s.actors.slice(0,5);
  s.actors.forEach((a,i)=>Object.assign(a,{x:i?6.5:8.5,y:i?8.5+i:6.5,a:Math.PI,
    kind:'grunt',shield:0,cd:30,hp:10000,maxHp:10000}));
  s.units=[p,...s.actors];s.alive=[1,s.actors.length];s.freeze=30;
  return s;
}
function fire(s,target=s.actors[0],zone='body',input={}) {
  const p=s.player;
  if(p.cd>1/60+1e-8)frame(s,{},p.cd-1/60);
  const previous=p.lastShot;
  p.a=target?Math.atan2(target.y-p.y,target.x-p.x):Math.PI;
  p.pitch=target?S.aimAt(s,target,zone):0;
  frame(s,{fire:true,...input});
  assert.notEqual(p.lastShot,previous,'扳机未击发');
  assert.equal(p.lastShot.id,target?target.id:null,'射线未按预期命中');
  return p.lastShot;
}
test('100 种射击天赋和 100 种弹头独立升级、换装，拒绝旧抽卡、伪造 ID 和越权场景',()=>{
  const s=create(),p=s.player,r=s.rogue;
  const ids=[...Object.keys(R.skill),...Object.keys(R.round)];
  assert.equal(Object.keys(R.skill).length,100);
  assert.equal(Object.keys(R.round).length,100);
  assert.equal(new Set(ids.map(id=>R.info(id).name)).size,ids.length);
  assert(!R.acquire(s,'triple'));
  shop(s);
  assert(!('offers' in r||'credits' in r));
  const snapshot=[p.money,s.seed,s.shotSeed,s.critSeed,s.dropSeed,JSON.stringify(s.market)];
  for(const id of ['constructor','__proto__','doesNotExist','equip:tail','',null,['tail']]){
    assert.equal(R.acquire(s,id),false);
  }
  assert.equal(R.select(s,'learn','tail'),'');
  assert.equal(R.select(s,'equip:tail'),'');
  assert.deepEqual(r.levels,{});
  for(const id of ids){
    const info=R.info(id),kind=info.kind;
    assert(R.tips[id]&&info.desc&&info.detail,id);
    const values=[1,2,3].map(lv=>R.info(id,lv).value);
    assert(values[0]>0&&values[0]<values[1]&&values[1]<values[2],id);
    for(let i=1;i<=3;i++){
      assert.equal(R.acquire(s,id),true);
      assert.equal(r.levels[id],i);
      assert.equal(r.equipped[kind],id);
    }
    assert.equal(R.acquire(s,id),false);
    assert.equal(r.levels[id],3);
  }
  assert.equal(R.loadout(s,'skill').length,100);
  assert.match(R.select(s,'equip:triple'),/卸下/);
  assert.equal(R.loadout(s,'skill').length,99);
  assert.match(R.select(s,'equip:triple'),/已装备/);
  assert.equal(R.loadout(s,'round').length,100);
  assert.match(R.select(s,'equip','bounce'),/卸下/);
  assert.equal(R.loadout(s,'round').length,99);
  assert.match(R.select(s,'equip','bounce'),/已装备/);
  assert.deepEqual(r.equipped,{skill:'triple',round:'bounce'});
  assert.match(R.select(s,'equip:triple'),/卸下/);
  assert(!R.loadout(s,'skill').includes('triple'));
  assert.deepEqual([p.money,s.seed,s.shotSeed,s.critSeed,s.dropSeed,JSON.stringify(s.market)],snapshot);
  p.dead=true;
  assert(!R.select(s,'equip:ambush'));
  assert.deepEqual(create().rogue.levels,{});
  for(const mode of ['bomb','bio']){
    const t=S.create(mode,mode==='bomb'?'mill':'dock',5,'attack',16,'easy');
    assert(!t.rogue&&!R.acquire(t,'pawFan')&&!R.select(t,'equip:ambush'));
  }
});

// 每个分支返回同一击的正例和反例。除短炮外，直伤与正式身体分区、距离公式逐一核对。
const guns={pawBrace:'rifle',pawFan:'shorty',pawWheel:'sheriff',pawRush:'smg',pawSwitch:'rifle'};
function setupOld(s,id,yes,ctx) {
  const p=s.player,[a,b]=s.actors;
  switch(id) {
    case 'ambush': if(!yes)fire(s,null);break;
    case 'triple': fire(s);if(yes)fire(s);break;
    case 'hunt': fire(s,yes?b:a);break;
    case 'skate': ctx.input.forward=yes?1:0;break;
    case 'refit': p.ammo=9;if(yes)frame(s,{reload:true},1.35);break;
    case 'rescue': a.x=p.x+(yes?3:3.1);break;
    case 'pinpoint': ctx.zone=yes?'head':'body';break;
    case 'tail': p.ammo=yes?3:4;break;
    case 'focus': fire(s,yes?a:b);break;
    case 'reprisal': p.hurtAt=s.time-(yes?1.5:1.6);break;
    case 'scope': a.x=p.x+(yes?6:5.9);ctx.input.aim=true;break;
    case 'leap': if(yes)frame(s,{jump:true},.12);break;
    default: assert.fail('未覆盖 '+id);
  }
}
function setupMovement(s,id,yes,ctx) {
  const p=s.player,[a,b]=s.actors;
  switch(id){
    case 'pawLand': frame(s,{jump:true},yes?.65:1.25);break;
    case 'pawSet': frame(s,{},yes?.65:.57);break;
    case 'pawDash': fire(s);frame(s,{forward:yes?1:-1},.26);break;
    case 'pawDodge':
      fire(s);frame(s,{right:yes?1:0,forward:yes?0:1},.26);a.y=p.y;break;
    case 'pawBrake': frame(s,{forward:1},.23);if(!yes)frame(s,{},.35);break;
    case 'pawWall': s.map.grid[6][yes?5:4]=1;break;
    case 'pawFlank': a.a=yes?0:Math.PI;break;
    case 'pawSweep': fire(s,yes?b:a);break;
    default: return false;
  }
  return true;
}
function setupCombo(s,id,yes,ctx) {
  const [a,b]=s.actors;
  switch(id) {
    case 'pawBeat': fire(s);frame(s,{},yes?.25:.4);break;
    case 'pawClutch': fire(s,yes?null:a);break;
    case 'pawLift': fire(s,yes?a:b);ctx.zone='head';break;
    case 'pawShuffle': fire(s,a);ctx.input.aim=yes;break;
    case 'pawLoop': fire(s,yes?a:b);fire(s,b);break;
    case 'pawCrown': b.hp=yes?1:300;fire(s,b);break;
    case 'pawOpening': frame(s,{},yes?4.96:5);break;
    case 'pawTempo': fire(s);fire(s);frame(s,{},yes?.4:.31);break;
    default: return false;
  }
  return true;
}
function setupNew(s,id,yes,ctx) {
  const p=s.player,[a]=s.actors;
  if(setupMovement(s,id,yes,ctx)||setupCombo(s,id,yes,ctx))return;
  switch(id){
    case 'pawPocket': ctx.input.aim=!yes;break;
    case 'pawBrace': ctx.input.aim=true;ctx.input.forward=yes?0:1;break;
    case 'pawFan': p.ammo=yes?1:2;break;
    case 'pawWheel': ctx.zone=yes?'body':'head';break;
    case 'pawRush': p.bloom=yes?2:.05;break;
    case 'pawSwitch': fire(s);if(yes)frame(s,{slot:'secondary'});break;
    case 'pawFresh': if(!yes)p.ammo--;break;
    case 'pawDry': p.reserve=yes?0:1;break;
    case 'pawFeet': ctx.zone=yes?'feet':'body';break;
    case 'pawPristine': if(!yes)a.hp--;break;
    case 'pawFinish': a.hp=yes?3500:3501;break;
    case 'pawKing': a.kind=yes?'elite':'grunt';break;
    case 'pawFuse': a.kind='bomber';a.charge=yes?.5:0;break;
    case 'pawSpicy': a.poison=yes?1:0;break;
    case 'pawReply': a.burst=yes?1:0;break;
    case 'pawCourier': a.kind=yes?'runner':'grunt';break;
    case 'pawLast': for(const b of s.actors.slice(yes?2:3))b.dead=true;break;
    case 'pawGlass': p.hurtAt=s.time;p.hp=yes?40:41;break;
    case 'pawIron': p.armor=yes?25:24;break;
    case 'pawIll': p.debuffs.burn=yes?1:0;break;
    case 'pawCool': if(yes)R.slow(a,.25,1);break;
    case 'pawPatrol':
      s.eng.towers=[{kind:'gun',tier:1,x:5,y:5,hp:20,maxHp:20,cd:10,flash:0,shot:yes?.12:0}];break;
    case 'pawAnchor':
      frame(s,{forward:-1},yes?.6:.7);a.x=p.x+2;break;
    case 'pawBuff': p.hurtAt=s.time;frame(s,{},yes?3:2.95);break;
    default: assert.fail('未覆盖 '+id);
  }
}
function check(s,id,level,yes,ctx) {
  const p=s.player,[a]=s.actors,r=s.rogue,procs=r.procs,hp=a.hp;
  const shot=fire(s,a,ctx.zone,ctx.input);
  const label=id+' Lv.'+level+(yes?' 正例':' 反例');
  assert.equal(shot.talent,yes?id:undefined,label);
  assert.equal(shot.round,yes?'shatter':undefined,label);
  assert.equal(r.procs-procs,Number(yes),label);
  const extra=a.kind==='elite'?2:1;
  assert.equal(hp-a.hp,shot.damage+(yes?extra*[12,19,26][level-1]:0),label+' 弹头');
  if(p.weapon!=='shorty'){
    const base=S.impactPower(S.weapons[p.weapon],shot.zone,Math.hypot(a.x-p.x,a.y-p.y));
    assert.equal(shot.damage,Math.round(base*(1+(yes?R.info(id,level).value:0)/100)),label+' 直伤');
  }else assert.equal(shot.hits,1);
  if(id.startsWith('paw'))assert(R.hint(s),label+' 战斗提示');
  assert.equal(R.shot(s,a,shot.zone),1,label+' 重复提交');
  assert.equal(r.procs-procs,Number(yes),label+' 不重复计数');
}
const original=Object.keys(R.skill).slice(0,52);
assert.equal(original[51],'pawBuff');
for(const id of original){
  test(R.info(id).name+'三级射击判定与反例',()=>{
    for(const level of [1,2,3])for(const yes of [false,true]){
      const s=range(id,level,guns[id]),ctx={input:{},zone:'body'};
      if(id.startsWith('paw'))setupNew(s,id,yes,ctx);
      else setupOld(s,id,yes,ctx);
      check(s,id,level,yes,ctx);
    }
  });
}

// 旧 12 项的 432 组组合留在 ballistics15.test.cjs，这里逐一核对新增 40 项的 1440 组。
function combo(id,round,level) {
  const s=range(id,level,guns[id],round),[a]=s.actors,p=s.player,r=s.rogue;
  const ctx={input:{},zone:'body'};
  setupNew(s,id,true,ctx);
  // 等上一发冷却结束再布置受伤状态，单次维修的对照不混入停火时自然回血。
  if(p.cd>1/60+1e-8)frame(s,{},p.cd-1/60);
  const b=s.actors.find(t=>t!==a&&!t.dead);
  Object.assign(b,{x:a.x+.25,y:a.y,hp:10000,maxHp:10000});
  if(round==='fish'){
    a.hp=1;
    if(id==='pawPristine')a.maxHp=1;
  }
  if(round==='mend')p.hp=Math.min(p.hp,75);
  const [hp,armor,health,reserve,procs]=[a.hp,p.armor,p.hp,p.reserve,r.procs];
  const value=R.info(round,level).value;
  const room=S.weapons[p.weapon].mag-p.ammo+1;
  const hit=fire(s,a,ctx.zone,ctx.input);
  const label=id+' × '+round+' Lv.'+level;
  assert.equal(hit.talent,id,label);
  assert.equal(hit.round,round,label);
  assert.equal(r.procs-procs,1,label+' 单次触发');
  const secondary=10000-b.hp;
  const check={
    bounce:()=>secondary===Math.max(1,Math.round(hit.damage*value/100)),
    ice:()=>a.chill&&a.chill.source==='ice'&&a.chill.strength===value/100,
    fish:()=>a.dead&&s.drops.some(item=>item.kind==='fish'&&item.heal===value),
    bell:()=>a.bell===3&&a.expose===value/100,
    fuse:()=>r.bombs.length===1&&r.bombs[0].power===value,
    recycle:()=>reserve-p.reserve===Math.min(reserve,room,p.weapon==='shorty'?1:value),
    pierce:()=>secondary===Math.max(1,Math.round(hit.damage*value/100)),
    shatter:()=>hp-a.hp===hit.damage+value*(a.kind==='elite'?2:1),
    acid:()=>a.acid===3&&a.acidPower===value/2,
    cleanse:()=>id==='pawIll'?p.debuffs.burn===0&&p.armor===armor:p.armor-armor===level,
    mend:()=>p.hp-health===level+1,
    scatter:()=>secondary===value
  };
  assert(check[round](),label+' 未按规则结算');
}
test('新增 480 种搭配各验三级，1440 组均实际结算一次强化与弹头',()=>{
  let count=0;
  for(const id of original.filter(k=>k.startsWith('paw'))){
    for(const round of Object.keys(R.round).filter(id=>!id.startsWith('cap')))for(const level of [1,2,3]){
      combo(id,round,level);
      count++;
    }
  }
  assert.equal(count,1440);
});

test('直接击败、道具补刀和弹头伤害分开，弹匣回收不改变末发开火事件',()=>{
  const s=range('pawCrown',1,'pistol','shatter',['gdSpool']);
  const [a,b]=s.actors;
  a.hp=40;
  const hit=fire(s);
  assert.equal(hit.damage,26);
  assert(a.dead&&s.gadgets.procs.gdSpool===1&&!hit.directKill);
  assert.equal(fire(s,b).talent,undefined);
  assert.equal(s.rogue.procs,0);
  const t=range('pawFan',2,'shorty','recycle',['gdShell']);
  t.player.ammo=1;
  const ammo=t.player.reserve,report=fire(t);
  assert.equal(report.talent,'pawFan');
  assert.equal(t.gadgets.procs.gdShell,1);
  assert.equal(t.player.ammo,1);
  assert.equal(t.player.reserve,ammo-1);
  assert.equal(10000-t.actors[0].hp,report.damage+22);
  assert.equal(t.rogue.procs,1);
  const u=range('pawCrown',1,'pistol','shatter');
  const [x,y,z]=u.actors;
  x.hp=1;y.hp=40;
  assert(fire(u).directKill);
  const second=fire(u,y);
  assert(second.talent==='pawCrown'&&second.killed&&!second.directKill);
  frame(u,{},.5);
  assert.equal(fire(u,z).talent,undefined);
  assert.equal(u.rogue.procs,1);
});
test('后坐累计在道具清空之前判定，真实连射能进入过热',()=>{
  const s=range('pawRush',1,'smg','',['gdGyro']);
  for(let i=0;i<3;i++)fire(s);
  s.player.bloom=2.4;
  const fourth=fire(s);
  assert.equal(fourth.talent,'pawRush');
  assert.equal(s.player.bloom,0);
  assert.equal(s.gadgets.procs.gdGyro,1);
  const t=range('pawRush',1,'smg','');
  frame(t,{fire:true},.85);
  assert(t.rogue.procs>=1);
});
test('换枪衔接允许，射空和清波重置连段，战斗提示不改动冷却或战斗状态',()=>{
  const s=range('pawLift'),a=s.actors[0];
  fire(s);fire(s,null);assert(!fire(s,a,'head').talent);
  fire(s);frame(s,{},1.21);assert(!fire(s,a,'head').talent);
  fire(s);assert.equal(fire(s,a,'head').talent,'pawLift');
  const before=JSON.stringify(s.rogue);
  for(let n=0;n<12;n++)R.hint(s);
  assert.equal(JSON.stringify(s.rogue),before);
  shop(s);
  assert.equal(s.rogue.prev,null);
  next(s);
  assert.equal(s.rogue.prev.shot,null);
  assert.equal(s.rogue.ready,0);
  assert.equal(s.rogue.streak,0);
  assert.equal(s.rogue.equipped.skill,'pawLift');
  assert.equal(s.rogue.levels.pawLift,1);
});
test('软垫和急停每次动作只强化一枪，门槛须有实际落地或走位',()=>{
  const s=range('pawLand');
  frame(s,{jump:true},.65);
  assert.equal(fire(s).talent,'pawLand');
  assert(!fire(s).talent);
  frame(s,{jump:true},.65);
  fire(s,null);
  assert.equal(fire(s).talent,'pawLand');
  const t=range('pawBrake');
  frame(t,{forward:1},.2);
  assert.equal(fire(t).talent,'pawBrake');
  assert(!fire(t).talent);
  frame(t,{},.4);
  assert(!fire(t).talent);
  const q=range('pawDash');
  q.map.grid[6][5]=1;
  q.player.a=Math.PI;
  frame(q,{forward:1},.4);
  assert.equal(q.player.moving,0);
  fire(q);
  frame(q,{forward:-1},.4);
  assert(!fire(q).talent);
});

test('落地与急停从动作当帧起算，最后一个有效帧以 60Hz 逐帧检查',()=>{
  for(const [skill,frames] of [['pawLand',33],['pawBrake',16]]){
    for(const i of [0,frames,frames+1]){
      const s=range(skill);
      if(skill==='pawBrake'){
        frame(s,{forward:1},.1);
        frame(s);
      }else{
        frame(s,{jump:true});
        for(let n=0;n<70&&s.player.jump>0;n++)frame(s);
        assert.equal(s.player.jump,0);
      }
      const start=s.time;
      assert.equal(skill==='pawLand'?s.rogue.landed:s.rogue.stopped,start);
      if(!i){assert.equal(R.hint(s),'就绪');continue;}
      for(let j=1;j<i;j++)frame(s);
      assert.equal(fire(s).talent,i===frames?skill:undefined,skill+' 第 '+i+' 帧');
    }
  }
});
