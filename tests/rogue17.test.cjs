// 1.7：实际射击检查结算入口，受控时间与敌人状态逐项核对 48 个条件及 88 枚新弹头。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const file of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  require('../game/'+file+'.js');
}
const {Sim:S,Rogue:R}=window;
const skills=Object.keys(R.skill),rounds=Object.keys(R.round);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function close(x,y,label){assert(Math.abs(x-y)<1e-7,label+' 实际 '+x+'，预期 '+y);}
function arm(p,id) {
  const w=S.weapons[id];
  if(!p.stock[id]){
    p.stock[id]={ammo:w.mag,reserve:w.mag*4};
    p.owned.push(id);
  }
  p.weapon=id;p.slots[w.slot]=id;
}
function world(ids=[],level=1,weapon='pistol') {
  const s=S.create('survival','dock',5,'attack',16,'easy'),p=s.player,r=s.rogue;
  const grid=Array.from({length:25},(_,y)=>Array.from({length:25},(_,x)=>+(!x||!y||x===24||y===24)));
  s.map=Object.assign({},s.map,{grid,w:25,h:25});s.fields.clear();
  s.phase='buy';
  for(const id of ids)for(let n=0;n<level;n++)assert(R.acquire(s,id),id);
  s.phase='fight';
  Object.assign(p,{x:8.5,y:8.5,a:0,pitch:0,hurtAt:-10,armor:0,magBoost:0});
  arm(p,weapon);
  const [a,b,d]=s.actors;
  s.actors.forEach((t,i)=>Object.assign(t,{kind:'grunt',a:Math.PI,x:10.5+i*2,y:8.5+(i?5:0),
    hp:5000,maxHp:5000,cd:30,shield:0,dead:false,team:1}));
  R.begin(s);
  return {s,p,r,a,b,d};
}
function frame(s,input={},dt=1/60){S.step(s,input,dt);}
test('全目录 100+100、各升三级、每类独立开关、替换、保留、拒绝非法请求',()=>{
  const {s,r,p}=world(),ids=skills.concat(rounds);
  assert.deepEqual([skills.length,rounds.length,R.limit],[100,100,3]);
  assert.equal(new Set(ids.map(id=>R.info(id).name)).size,200);
  assert.equal(R.acquire(s,'ambush'),false);
  s.phase='buy';
  const seed=s.seed,coins=p.money;
  for(const id of ids){
    const row=R.info(id);
    assert(row.desc&&row.detail&&R.tips[id],id);
    assert(row.value>0&&row.value<R.info(id,2).value&&R.info(id,2).value<R.info(id,3).value,id);
    for(let i=1;i<=3;i++){
      assert(R.acquire(s,id),id);
      assert.equal(r.equipped[row.kind],id);assert.equal(r.levels[id],i);
      assert.equal(R.loadout(s,row.kind).filter(k=>k===id).length,1);
    }
    assert(!R.acquire(s,id));
  }
  {
    const kind='skill',ids=skills,old=ids.slice(-3),copy=R.loadout(s,kind);
    assert.deepEqual(copy,old);copy.pop();assert.deepEqual(R.loadout(s,kind),old);
    assert(R.select(s,'equip:'+ids[0]).includes(R.info(old[0]).name));
    assert.deepEqual(R.loadout(s,kind),[old[1],old[2],ids[0]]);
    assert(R.select(s,'equip',old[1]).includes('卸下'));
    assert.deepEqual(R.loadout(s,kind),[old[2],ids[0]]);
    assert(R.select(s,'equip',ids[0]));
    assert.equal(r.equipped[kind],old[2]);
    assert(R.select(s,'equip',old[2]));assert.deepEqual(R.loadout(s,kind),[]);
    assert.equal(r.equipped[kind],'');assert.equal(r.levels[old[2]],3);
    assert(R.select(s,'equip',ids[0]));
  }
  const all=R.loadout(s,'round');
  assert.deepEqual(all,rounds);
  all.pop();
  assert.deepEqual(R.loadout(s,'round'),rounds);
  for(const id of rounds)assert.match(R.select(s,'equip',id),/卸下/);
  assert.deepEqual(R.loadout(s,'round'),[]);
  assert.equal(r.equipped.round,'');
  assert.equal(r.levels.bounce,3);
  assert.match(R.select(s,'equip:bounce'),/已装备/);
  assert.deepEqual([s.seed,p.money],[seed,coins]);
  assert.deepEqual(r.equipped,{skill:'ambush',round:'bounce'});
  for(const id of [null,'','toString','__proto__','constructor',['pawDebt']]){
    assert(!R.acquire(s,id));assert(!R.select(s,'equip',id));
  }
  R.select(s,'equip:triple');r.equipped.skill='triple';
  assert.deepEqual(R.loadout(s,'skill'),['triple']);
  r.equipped={skill:'pawMint',round:'capSip'};
  assert.deepEqual(R.loadout(s,'round'),['capSip']);
  p.dead=true;assert(!R.select(s,'equip','capSip'));
  p.dead=false;s.phase='fight';assert(!R.select(s,'equip','capSip'));
  R.end(s);R.begin(s);
  assert.deepEqual(R.loadout(s,'skill'),['pawMint']);
  assert.deepEqual(R.loadout(s,'round'),['capSip']);
  assert.deepEqual(world().r.levels,{});
  for(const mode of ['bio','bomb']){
    const t=S.create(mode,mode==='bio'?'dock':'mill',5,'attack',17,'easy');
    assert(!t.rogue&&!R.acquire(t,'pawDebt')&&!R.select(t,'equip:capSip'));
    assert.deepEqual(R.loadout(t,'skill'),[]);
  }
});

test('正式射击同时判三项天赋和三枚弹头，直伤封顶，冷却独立且整枪只扣一发',()=>{
  for(const weapon of ['pistol','shorty']){
    const {s,p,r,a}=world(['ambush','rescue','pawFresh','acid','shatter','fuse'],3,weapon);
    s.freeze=20;
    const ammo=p.ammo;
    frame(s,{fire:true});
    const hit=p.lastShot;
    assert.deepEqual(hit.talents,['ambush','rescue','pawFresh']);
    assert.deepEqual(hit.rounds,['acid','shatter','fuse']);
    assert.equal(hit.bonus,160);
    assert.equal(r.procs,1);assert.equal(p.ammo,ammo-1);
    assert.equal(5000-a.hp,hit.damage+26);
    assert.equal(a.acid,3);assert.equal(r.bombs.length,1);
    R.apply(s,a,1,{});assert.equal(r.bombs.length,1);assert.equal(r.procs,1);
    if(weapon==='pistol')assert.equal(hit.damage,Math.round(26*2.6));
    frame(s,{},.42);frame(s,{fire:true});
    assert.deepEqual(p.lastShot.talents,['ambush']);
    assert.equal(r.procs,2);assert.equal(p.ammo,ammo-2);
    assert.equal(r.bombs.length,2);
    frame(s,{},.6);assert.equal(r.bombs.length,0);assert.equal(r.procs,2);
  }
});
test('不装备天赋时弹头不发动。加强核心只乘一次，最高加成全额，其余折半',()=>{
  const none=world(['shatter','recycle','capHorn']);
  none.s.freeze=20;frame(none.s,{fire:true});
  assert.equal(5000-none.a.hp,26);assert.equal(none.r.procs,0);assert.equal(none.p.ammo,11);
  const {s,p}=world(['ambush','pawFresh','rescue']);
  s.freeze=20;s.bounty.levels.core=1;
  frame(s,{fire:true});assert.equal(p.lastShot.bonus,42+(35+36)/2);
  assert.equal(p.lastShot.damage,Math.round(26*1.775*1.15));
  assert.deepEqual(p.lastShot.rounds,[]);
});
test('满弹、半匣、尾弹和回收都用实际容量，不干预特殊枪、近战与射空',()=>{
  const {s,p,r,a}=world(['pawFresh','pawHalf','tail','recycle'],2);
  p.magBoost=50;p.ammo=S.capacity(p);
  assert.equal(p.ammo,18);s.freeze=10;
  const reserve=p.reserve;
  frame(s,{fire:true});assert.deepEqual(p.lastShot.talents,['pawFresh']);
  assert.equal(p.ammo,18);assert.equal(p.reserve,reserve-1);
  p.ammo=10;frame(s,{},.8);frame(s,{fire:true});assert.deepEqual(p.lastShot.talents,['pawHalf']);
  p.ammo=5;frame(s,{},.8);frame(s,{fire:true});assert.deepEqual(p.lastShot.talents,['tail']);
  for(const id of ['knife','rocket','launcher']){
    arm(p,id);p.lastShot={weapon:id};assert.equal(R.shot(s,a,'body'),1);
  }
  arm(p,'pistol');p.lastShot={weapon:'pistol'};
  assert.equal(R.shot(s,null,''),1);assert.equal(r.armed,false);assert.equal(r.procs,3);
});

// 准确复用判定接口。直击的扣血、击败和主目标由上面的完整模拟另行覆盖。
const api={
  visible:S.visible,dist:distance,region:(b,t,z,offset)=>offset<=b.radius&&z>0&&z<1?'body':'',
  heal(p,n){p.hp=Math.min(p.maxHp,p.hp+n);},
  hit(s,b,n){assert(!b.dead&&b.team!==s.player.team&&n>0);b.hp=Math.max(0,b.hp-Math.round(n));if(!b.hp)b.dead=true;},
  arc(s,type,a,b){s.effects.push({kind:type,x:a.x,y:a.y,tx:b.x,ty:b.y});},
  boom(s,a,rad){s.effects.push({kind:'boom',x:a.x,y:a.y,radius:rad});},
  sound(){}
};
function advance(q,t) {q.s.time+=t;R.tick(q.s,t,api);}
function trigger(q,target=q.a,zone='body',dt=.12) {
  const {s,p}=q;
  advance(q,dt);R.motion(s);
  p.ammo--;
  p.lastShot={weapon:p.weapon,zone,damage:50,x:0,y:0,empty:!p.ammo};
  const multiplier=R.shot(s,target,zone);
  return {multiplier,shot:p.lastShot};
}
function condition(q,id,yes) {
  const {s,p,r,a,b,d}=q;
  let zone='body',dt=.12;
  const gun=id=>arm(p,id),previous=(target=a,z='body',t=.12)=>trigger(q,target,z,t).shot;
  switch(id){
    case 'pawMint': zone=yes?'head':'hull';break;
    case 'pawDebt': gun('sheriff');if(yes)a.hp--;break;
    case 'pawBlast': gun('shorty');a.x=p.x+(yes?2.8:2.81);break;
    case 'pawRapid': gun('frenzy');previous();dt=yes?.2:.21;break;
    case 'pawSlide': gun('smg');p.moving=1;p.zoom=!yes;break;
    case 'pawGuard': previous();a.x=p.x+(yes?3:3.01);break;
    case 'pawRail': gun('rifle');a.x=p.x+(yes?4:3.99);break;
    case 'pawBelt': gun('mg');previous();previous();previous();dt=yes?.5:.51;break;
    case 'pawLens': gun('sniper');p.zoom=true;R.motion(s);dt=yes?.4:.41;break;
    case 'pawBulk': gun('hmg');p.ammo=yes?51:50;break;
    case 'pawHorizon': a.x=p.x+7;p.zoom=!yes;break;
    case 'pawHalf': p.ammo=yes?7:8;break;
    case 'pawSpare': p.reserve=yes?11:0;break;
    case 'pawRelay': gun(yes?'knife':'smg');R.motion(s);gun('pistol');break;
    case 'pawSteady': previous();p.bloom=S.weapons.pistol.kick+(yes?0:.01);break;
    case 'pawChamber': R.reloaded(s);dt=yes?.25:.26;break;
    case 'pawStride': p.x-=yes?4:3.99;break;
    case 'pawRetreat': previous();p.x-=yes?.6:.59;break;
    case 'pawPeak': p.jump=.3;p.vz=yes?.65:.66;break;
    case 'pawDive': p.jump=.2;p.vz=-.5;p.pitch=yes?-.01:0;break;
    case 'pawVault': previous(yes?a:b);p.jump=.2;break;
    case 'pawSprint': p.moving=yes?0:1;previous();p.moving=1;break;
    case 'pawPeek': s.map.grid[8][7]=1;R.motion(s);p.x+=yes?.3:.03;break;
    case 'pawBearing': p.hurtAt=s.time;p.hurtAngle=yes?0:Math.PI;break;
    case 'pawLadder': previous(a,yes?'feet':'body');previous();zone='head';break;
    case 'pawTrio': previous(yes?d:a);previous(b);break;
    case 'pawJuggle': previous();if(yes)gun('rifle');previous();gun('pistol');break;
    case 'pawLuck': previous().crit=yes;break;
    case 'pawBackup': p.ammo=yes?1:2;previous();gun('smg');break;
    case 'pawCharge': previous();previous(a,'body',yes?.45:.44);break;
    case 'pawTwin': previous(yes?b:a,'head');zone='head';break;
    case 'pawDrop': b.x=p.x+(yes?6:5.99);b.y=p.y;previous(b);break;
    case 'pawBreach': a.shield=1;a.a=yes?Math.PI:0;break;
    case 'pawJam': a.jammed=yes?.1:0;break;
    case 'pawTag': a.bell=yes?.1:0;break;
    case 'pawMedic': b.kind='medic';b.healFx=.2;b.healTarget=yes?a.id:d.id;break;
    case 'pawElement': a.kind=yes?'toxic':'medic';break;
    case 'pawRage': a.kind='boss';a.stage=yes?2:1;break;
    case 'pawCrowd': b.x=a.x+2;b.y=a.y;if(!yes)s.map.grid[8][11]=1;break;
    case 'pawAlone': b.x=a.x+4;b.y=a.y;if(yes)s.map.grid[8][11]=1;break;
    case 'pawPure': p.armor=yes?0:1;break;
    case 'pawUnderdog': p.hp=yes?99:100;break;
    case 'pawClock': s.freeze=yes?.1:0;break;
    case 'pawRamp': p.kills=r.kills+(yes?3:2);break;
    case 'pawLoot': s.drops.push({x:p.x+3,y:p.y});if(!yes)s.map.grid[8][9]=1;break;
    case 'pawFort': s.eng.towers.push({x:p.x+2,y:p.y,hp:yes?1:0});break;
    case 'pawSiege': b.x=p.x;b.y=p.y+3;if(!yes)s.map.grid[9][8]=1;break;
    case 'pawEscort': s.eng.orbiter={shot:yes?.1:0};break;
    default: assert.fail('未覆盖天赋 '+id);
  }
  return trigger(q,a,zone,dt);
}
test('48 个新增条件逐项核对三级正反例、命中倍率、冷却和只读战斗提示',()=>{
  for(const id of skills.slice(52))for(const lv of [1,2,3])for(const yes of [false,true]){
    const q=world([id],lv);
    const {multiplier,shot}=condition(q,id,yes),label=id+' Lv.'+lv+' '+yes;
    assert.equal(shot.talent,yes?id:undefined,label);
    close(multiplier,1+(yes?R.info(id,lv).value/100:0),label);
    const before=JSON.stringify(q.r);
    assert(R.hint(q.s,id),label);
    assert.equal(R.shot(q.s,q.a,shot.zone),1,label);
    assert.equal(JSON.stringify(q.r),before,label);
  }
});

function roundShot(q,target=q.a,zone='body',crit=false){
  const {s,p}=q;
  const {shot}=trigger(q,target,zone,.5);
  assert.equal(shot.talent,'ambush');
  shot.crit=crit;
  target.hp=Math.max(0,target.hp-shot.damage);
  if(!target.hp){target.dead=true;shot.directKill=true;}
  R.apply(s,target,shot.damage,api);
  const before=JSON.stringify(q.r);
  R.apply(s,target,shot.damage,api);
  assert.equal(JSON.stringify(q.r),before,'同一枪重复处理');
  return shot;
}
function roundCase(id,lv) {
  const q=world(['ambush',id],lv),{s,p,r,a,b,d}=q,e=s.eng;
  const v=R.info(id,lv).value;
  const other=(dx,dy=0)=>Object.assign(b,{x:a.x+dx,y:a.y+dy});
  const fire=(zone,crit)=>roundShot(q,a,zone,crit),wait=t=>advance(q,t);
  const tower={x:p.x+1,y:p.y,hp:40,maxHp:100,cd:1,kind:'gun'};
  const ammo={x:p.x+2,y:p.y,kind:'ammo',life:4};
  const sinceBefore=()=>4950-a.hp;
  const rifle=()=>{arm(p,'rifle');p.ammo=12;arm(p,'pistol');return p.stock.rifle;};
  let actual,expected=v;
  switch(id){
    case 'capBolt': other(1);d.x=b.x+2;d.y=b.y;fire();actual=Math.min(5000-b.hp,5000-d.hp);break;
    case 'capTide': other(2);fire();assert(!b.chill);wait(.35);actual=100*Math.min(a.chill.strength,b.chill.strength);break;
    case 'capEmber': fire();wait(1.2);actual=sinceBefore()/3;break;
    case 'capQuake': other(2);b.charge=.6;fire();assert(b.jammed>0);actual=5000-b.hp;break;
    case 'capBriar': fire();a.x+=1;wait(1.5);assert(a.chill);actual=sinceBefore()/3;break;
    case 'capNet': other(2);fire();wait(.6);actual=Math.min(sinceBefore(),5000-b.hp);break;
    case 'capHive': fire();wait(.75);actual=sinceBefore()/3;break;
    case 'capHorn': a.shield=500;fire();assert.equal(a.shield,500-4*v);actual=sinceBefore();break;
    case 'capSip': p.hp=70;fire();actual=p.hp-70;expected=1+lv*2;break;
    case 'capWarrant': other(1);b.hp=777;fire();assert(b.bell>0);actual=b.expose*100;break;
    case 'capPin': fire();fire();assert.equal(a.hp,4900);fire();actual=4850-a.hp;break;
    case 'capSplit': other(1);roundShot(q,b);fire();actual=4950-b.hp;break;
    case 'capRuin': a.maxHp+=100;fire();actual=sinceBefore();break;
    case 'capScald': other(1);a.burn=.1;fire();actual=5000-b.hp;break;
    case 'capRime': R.slow(a,.3,1);fire();assert.equal(a.chill.left,1.8);actual=sinceBefore();break;
    case 'capAntidote': a.poison=.1;p.debuffs.poison=1;p.hp=70;fire();assert.equal(p.debuffs.poison,0);actual=p.hp-70;break;
    case 'capHunter': other(1);b.kind='elite';fire();actual=5000-b.hp;break;
    case 'capMirror': other(0,2);d.x=b.x;d.y=a.y-1;fire();actual=Math.min(5000-b.hp,5000-d.hp);break;
    case 'capCross': other(3,.5);d.x=a.x+2;d.y=a.y+2;fire();assert.equal(d.hp,5000);actual=5000-b.hp;break;
    case 'capFan': other(3,1);d.x=a.x-1;d.y=a.y;fire();assert.equal(d.hp,5000);actual=5000-b.hp;break;
    case 'capRear': other(-3);fire();assert(b.chill);actual=5000-b.hp;break;
    case 'capReturn': other(-1,.4);fire();actual=5000-b.hp;break;
    case 'capStorm': other(4);d.x=a.x+.5;d.y=a.y;fire();assert.equal(d.hp,5000);actual=5000-b.hp;break;
    case 'capSweep': fire();actual=sinceBefore();break;
    case 'capEcho': fire();wait(.4);actual=sinceBefore();expected=Math.round(v/2);break;
    case 'capTwin': fire();wait(.2);a.x+=2;wait(.3);actual=sinceBefore();break;
    case 'capMine': other(1);fire();wait(3);actual=5000-b.hp;break;
    case 'capAnchor': fire();wait(.75);assert(a.chill);actual=sinceBefore();break;
    case 'capSilk': fire();a.x+=1;wait(1.5);assert(a.jammed);actual=sinceBefore();break;
    case 'capWatch': fire();a.charge=1;wait(2);assert(a.jammed);actual=sinceBefore();break;
    case 'capAfter': other(1);fire();a.dead=true;wait(1);actual=5000-b.hp;break;
    case 'capShock': other(1);a.hp=1;fire();actual=5000-b.hp;break;
    case 'capMute': fire();actual=a.cd-30;break;
    case 'capStop': a.charge=.8;fire();assert.equal(a.charge,0);actual=a.jammed;break;
    case 'capPanic': other(1);b.burst=2;fire();assert.equal(b.burst,0);actual=b.jammed;break;
    case 'capGlue': a.kind='runner';fire();assert.equal(a.chill.left,2.8);actual=a.chill.strength*100;break;
    case 'capMist': other(2);fire();wait(1.5);actual=b.chill.strength*100;break;
    case 'capHaze': other(3);fire();actual=b.cd-30;break;
    case 'capWire': a.shield=50;other(1);fire();assert(b.chill);actual=5000-b.hp;break;
    case 'capSap': other(1);b.kind='bomber';b.charge=.2;fire();assert(!b.charge);actual=b.jammed;break;
    case 'capSeal': p.debuffs.burn=.5;fire();assert(!p.debuffs.burn);actual=p.armor;break;
    case 'capShell': fire();actual=p.armor;break;
    case 'capHeart': p.hp=35;fire();actual=p.hp-35;break;
    case 'capTonic': p.hp=50;fire();wait(1.5);actual=(p.hp-50)/3;break;
    case 'capWard': fire();actual=p.armor;break;
    case 'capTrade': p.hurtAt=s.time;a.shield=50;fire();assert.equal(a.shield,50-v);actual=p.armor;break;
    case 'capBloom': a.x=p.x+6;a.hp=1;fire();assert.equal(s.drops[0].x,p.x);actual=s.drops[0].heal;break;
    case 'capBravery': p.hp=50;a.hp=1;fire();actual=Math.min(p.armor,p.hp-50);break;
    case 'capFeeder': {const st=rifle();fire();actual=st.ammo-12;assert.equal(st.reserve,120-v);break;}
    case 'capSupply': a.hp=1;p.reserve=20;fire();actual=p.reserve-20;break;
    case 'capSight': p.bloom=1;fire();actual=(1-p.bloom)*100;break;
    case 'capCool': p.cd=1;fire();actual=(1-p.cd)*100;break;
    case 'capCache': p.reserve=0;fire();actual=p.reserve;break;
    case 'capFill': p.ammo=1;fire();assert(!p.ammo);wait(.3);actual=p.ammo;break;
    case 'capGlide': {const st=rifle();p.moving=1;fire();actual=st.reserve-120;break;}
    case 'capRoulette': p.bloom=1;p.ammo=5;fire('body',true);assert(!p.bloom);actual=p.ammo-4;break;
    case 'capClock': e.towers.push(tower);fire();actual=1-tower.cd;break;
    case 'capBeacon': e.queue.push({kind:'gun'});e.buildCd=2;fire();actual=2-e.buildCd;break;
    case 'capPatch': e.towers.push(tower);fire();actual=tower.hp-40;break;
    case 'capOrbiter': e.orbiter={x:p.x,y:p.y,range:4};fire();actual=sinceBefore();break;
    case 'capThorns': e.towers.push(tower);fire();actual=sinceBefore();break;
    case 'capFuse': e.mines.push({x:a.x,y:a.y,arm:0});fire();actual=a.chill.strength*100;break;
    case 'capBase': tower.kind='medic';e.towers.push(tower);fire();actual=p.armor;break;
    case 'capPulse': e.pulseCd=1;e.levels.pulse=1;fire();actual=1-e.pulseCd;break;
    case 'capSkull': other(3);fire('head');actual=5000-b.hp;break;
    case 'capFoot': fire('feet');actual=a.jammed;break;
    case 'capChest': a.shield=50;fire();assert.equal(50-a.shield,p.armor);actual=p.armor;break;
    case 'capRange': fire();actual=sinceBefore()/2;break;
    case 'capFlank': a.a=0;fire();assert(a.bell>0);actual=sinceBefore()/2;break;
    case 'capViper': p.jump=.3;fire();wait(.3);actual=sinceBefore();break;
    case 'capTap': p.zoom=true;a.maxHp=a.hp=100;fire();actual=50-a.hp;break;
    case 'capHull': a.kind='drone';fire('hull');assert(a.jammed);actual=sinceBefore();break;
    case 'capCombo': fire();fire();fire();assert.equal(a.hp,4850);fire();actual=4800-a.hp;break;
    case 'capRun': fire();fire();fire();actual=(4850-a.hp)/6;break;
    case 'capFlip': other(1);fire();p.zoom=true;fire();actual=5000-b.hp;break;
    case 'capTempo': p.bloom=1;fire();assert(!p.bloom);fire();actual=4900-a.hp;break;
    case 'capKill': b.hp=1;roundShot(q,b);fire();actual=sinceBefore();break;
    case 'capSpark': fire();fire();other(1);fire();actual=(5000-b.hp)/2;break;
    case 'capSwitch': rifle();p.ammo=5;fire();arm(p,'rifle');fire();actual=p.stock.pistol.ammo-4;break;
    case 'capShift': fire();a.x+=3;fire();actual=p.armor;break;
    case 'capMagnet': ammo.x=p.x+v;s.drops.push(ammo);fire();actual=p.x+v-ammo.x;break;
    case 'capPreserve': s.drops.push(ammo);fire();wait(2);fire();actual=ammo.life-4;break;
    case 'capFrozen': s.freeze=1;other(1);fire();actual=5000-b.hp;break;
    case 'capHome': fire();actual=sinceBefore();break;
    case 'capBeaconShot': a.bell=1;other(1);fire();actual=sinceBefore();break;
    case 'capDispel': p.debuffs.slow=.5;fire();assert.equal(p.debuffs.slow,0);actual=a.chill.strength*100;break;
    case 'capPack': other(.5);fire();assert.equal(5000-b.hp,6);actual=b.cd-30;break;
    case 'capDuel': for(const t of s.actors.slice(1))t.dead=true;fire();actual=sinceBefore();break;
    default: assert.fail('未覆盖弹头 '+id);
  }
  close(actual,expected,id+' Lv.'+lv);
  assert(r.procs>=1&&r.roundCount[id]>=1,id);
}
for(const id of rounds.slice(12))test(id+' '+R.info(id).name+' 三级实效',()=>{
  for(const lv of [1,2,3])roundCase(id,lv);
});
test('跨波和倒计时不推进弹头，墙后、短炮其他直击对象和友方不会吃追击',()=>{
  const q=world(['ambush','capBolt','capTide','capEmber']),{s,p,r,a,b,d}=q;
  Object.assign(b,{x:a.x+2,y:a.y});
  Object.assign(d,{x:a.x+.3,y:a.y,team:p.team});
  s.map.grid[8][11]=1;
  roundShot(q);advance(q,1.5);
  assert.equal(b.hp,5000);assert(!b.chill);
  assert.equal(d.hp,5000);assert(!d.chill);
  s.map.grid[8][11]=0;
  trigger(q,a,'body',.5);R.apply(s,a,50,api,new Set([a,b]));advance(q,1.4);
  assert.equal(b.hp,5000);assert(!b.chill);
  roundShot(q);assert(r.queue.length>0);
  R.end(s);assert(!r.queue.length);const hp=a.hp;
  s.phase='countdown';frame(s,{},.1);assert.equal(a.hp,hp);
});
test('同一枪新加的酸蚀和缓速不提前满足弹头条件，下一发可以触发',()=>{
  for(const ids of [['ice','capRime','acid'],['capRime','acid','ice']]){
    const {s,a,p}=world(['ambush',...ids]);
    s.freeze=10;frame(s,{fire:true});assert.equal(5000-a.hp,p.lastShot.damage);
    const before=a.hp;frame(s,{},.41);frame(s,{fire:true});
    assert.equal(before-a.hp,p.lastShot.damage+15);
  }
});

test('同枪多枚弹头共享异常和弹量时，交换装备顺序不改变结算',()=>{
  const permutations=([a,b,c])=>[[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]];
  for(const ids of [['cleanse','capSeal','capDispel'],['recycle','capFill','capCache'],
    ['capWarrant','bell','capHorn'],['ice','capRime','capMist']]){
    let first=null;
    for(const order of permutations(ids)){
      const {s,p,a}=world(['ambush',...order],2);
      p.ammo=1;p.reserve=2;p.debuffs.burn=.6;p.debuffs.slow=.9;s.freeze=2;
      frame(s,{fire:true});frame(s,{},.4);
      const state=[a.hp,a.bell,a.expose,a.chill,p.hp,p.armor,p.debuffs,p.ammo,p.reserve];
      if(!first)first=state;
      assert.deepEqual(state,first,order.join(' / '));
      if(ids[0]==='cleanse'){assert.equal(p.armor,7);assert(a.chill);}
    }
  }
});

test('新增 136 枚和原有 40 枚像素徽章逐个检查画布缓存、透明边缘与独立轮廓',()=>{
  require('../game/talent-art.js');
  const T=window.TalentArt,shapes=new Set(),images=new Set(),ids=skills.slice(12).concat(rounds.slice(12));
  let active='';
  global.document={createElement(kind){
    assert.equal(kind,'canvas');
    const pixels=Array(1024).fill('');
    const ctx={fillRect(x,y,w,h){
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        assert(x+i>0&&y+j>0&&x+i<31&&y+j<31,active+' 图标贴边');
        pixels[(y+j)*32+x+i]=ctx.fillStyle;
      }
    }};
    return {pixels,getContext:()=>ctx};
  }};
  try{
    for(const id of ids){
      active=id;
      const cv=T.icon(id);assert(cv,id);assert.equal(cv,T.icon(id));
      assert.equal(cv.width,32);assert.equal(cv.height,32);
      assert(cv.pixels.filter(Boolean).length>120,id);
      shapes.add(cv.pixels.map(x=>x?1:0).join(''));images.add(cv.pixels.join(','));
    }
    assert.equal(ids.length,176);assert.equal(shapes.size,176);assert.equal(images.size,176);
    for(const id of ['pawNoSuch','capNoSuch','capacity',null])assert.equal(T.icon(id),null);
  }finally{delete global.document;}
});

// 旧条件的真实输入与各级正反例见 talents16。这里只准备能触发的一次，检查整个目录能交叉配装。
function oldPositive(q,id){
  const {s,p,a,b}=q;
  let zone='body',dt=.15;
  const prev=(target=a,z='body')=>trigger(q,target,z).shot;
  switch(id){
    case 'ambush':case 'rescue':case 'pawPocket':case 'pawFresh':case 'pawPristine':
    case 'pawOpening':case 'pawLast':case 'pawAnchor':break;
    case 'triple': prev();prev();break;
    case 'hunt': prev(b);break;
    case 'skate': p.moving=1;break;
    case 'refit': R.reloaded(s);break;
    case 'pinpoint': zone='head';break;
    case 'tail': p.ammo=3;break;
    case 'focus': prev();break;
    case 'reprisal': p.hurtAt=s.time;break;
    case 'scope': p.zoom=true;a.x=p.x+6;break;
    case 'leap': p.jump=.22;break;
    case 'pawBrace': arm(p,'rifle');p.zoom=true;break;
    case 'pawFan': arm(p,'shorty');p.ammo=1;break;
    case 'pawWheel': arm(p,'sheriff');break;
    case 'pawRush': arm(p,'smg');p.bloom=2.4;break;
    case 'pawSwitch': prev();arm(p,'rifle');break;
    case 'pawDry': p.reserve=0;break;
    case 'pawLand': p.jump=.3;R.motion(s);p.jump=0;break;
    case 'pawSet': dt=.8;break;
    case 'pawDash': prev();p.x+=.7;break;
    case 'pawDodge': prev();p.y+=.7;break;
    case 'pawBrake': p.moving=1;R.motion(s);p.moving=0;break;
    case 'pawWall': s.map.grid[8][7]=1;break;
    case 'pawFlank': a.a=0;break;
    case 'pawSweep': prev(b);p.a=Math.PI/2;break;
    case 'pawBeat': prev();dt=.3;break;
    case 'pawClutch': prev(null);break;
    case 'pawLift': prev();zone='head';break;
    case 'pawShuffle': prev();p.zoom=true;break;
    case 'pawLoop': prev();prev(b);break;
    case 'pawCrown': prev(b).directKill=true;break;
    case 'pawTempo': prev();prev();dt=.5;break;
    case 'pawFeet': zone='feet';break;
    case 'pawFinish': a.hp=1000;break;
    case 'pawKing': a.kind='elite';break;
    case 'pawFuse': a.charge=.4;break;
    case 'pawSpicy': a.burn=1;break;
    case 'pawReply': a.shot=1;break;
    case 'pawCourier': a.kind='runner';break;
    case 'pawGlass': p.hp=33;break;
    case 'pawIron': p.armor=30;break;
    case 'pawIll': p.debuffs.burn=.6;break;
    case 'pawCool': R.slow(a,.2,1);break;
    case 'pawPatrol': s.eng.towers.push({x:p.x,y:p.y,hp:80,maxHp:100,cd:.6,shot:.1});break;
    case 'pawBuff': dt=3.1;break;
    default: assert.fail('未覆盖旧天赋 '+id);
  }
  if(id==='pawLast')for(const t of s.actors.slice(2))t.dead=true;
  return trigger(q,a,zone,dt);
}
test('100 × 100 天赋弹头配对，在三弹头同枪环境下逐级检查派发和延迟清场',()=>{
  const seen=new Set();
  for(const lv of [1,2,3])for(const id of skills)for(let k=0;k<100;k+=3){
    const shells=[rounds[k],rounds[(k+1)%100],rounds[(k+2)%100]];
    const q=world([id,...shells],lv),{s,r,p,a}=q;
    const {shot}=skills.indexOf(id)<52?oldPositive(q,id):condition(q,id,true);
    assert.equal(shot.talent,id,id);assert.deepEqual(shot.rounds,shells,id);
    const procs=r.procs;
    R.apply(s,a,50,api);advance(q,3.1);
    assert.equal(r.procs,procs);assert(!r.armed&&!r.queue.length);
    assert(Number.isFinite(p.hp)&&Number.isFinite(p.armor)&&Number.isFinite(p.ammo)&&Number.isFinite(a.hp));
    for(const shell of shells)seen.add([id,shell,lv].join('/'));
  }
  assert.equal(seen.size,30000);
});

test('正式模拟轮换 100 套三天赋三弹头，检查延时伤害、击败计数、跨波换装和重开',()=>{
  const talents=['ambush','rescue','pawFresh'];
  for(let i=0;i<100;i++){
    const shells=[rounds[i],rounds[(i+37)%100],rounds[(i+73)%100]];
    const {s,p,r,a,b,d}=world(talents.concat(shells),3);
    s.freeze=12;
    Object.assign(b,{x:a.x+1.3,y:a.y+1.4,hp:1});
    Object.assign(d,{x:a.x+.8,y:a.y-1,hp:1});
    if(i%2)a.hp=1;
    frame(s,{fire:true});
    assert.deepEqual(p.lastShot.talents,talents);
    assert.deepEqual(p.lastShot.rounds,shells);
    frame(s,{},3.25);
    assert.equal(r.procs,1);
    assert.equal(p.kills,s.actors.filter(t=>t.dead).length,shells.join('/'));
    assert(p.ammo>=0&&p.ammo<=S.capacity(p)&&p.reserve>=0);
    assert.equal(r.queue.length+r.bombs.length+r.corroding.length,0);
    for(const t of s.actors){t.dead=true;t.hp=0;}
    frame(s);assert.equal(s.phase,'buy');assert(S.closeShop(s));
    frame(s,{},3);assert.equal(s.phase,'fight');
    assert.deepEqual(R.loadout(s,'skill'),talents);
    assert.deepEqual(R.loadout(s,'round'),shells);
    assert.equal(r.prev.shot,null);
    assert.equal(r.ready,0);
    assert.equal(Object.keys(r.roundAt).length,0);
  }
  assert.deepEqual(R.loadout(world().s,'skill'),[]);
});
