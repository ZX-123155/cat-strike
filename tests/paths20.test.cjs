'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])
  require('../game/'+name+'.js');
const {Evolution:E,Rogue:R,Sim:S,Bosses:B,Treasures:T}=window;
const all=Object.values(E.paths).flat(),extra=all.filter(r=>r.route>=3);
const unit=(id,x,y=0,hp=500000)=>({id,x,y,hp,maxHp:hp,kind:'grunt',team:1,dead:false});
const api={
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  angle:(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),
  visible:(map,a,b)=>!map.blocked.has(a)&&!map.blocked.has(b),
  slow:R.slow,interrupt:R.interrupt,arc(s,type,from,to,id,lane){s.arcs.push({type,from,to,id,lane});},
  heal(p,n){p.hp=Math.min(p.maxHp,p.hp+n);},
  hit(s,a,n){
    assert(a.hp>0&&!a.dead&&a.team!==s.player.team&&Number.isInteger(n)&&n>0);
    s.hits.push([a.id,n]);
    a.hp=Math.max(0,a.hp-n);
    a.dead=!a.hp;
    if(s.afterHit)s.afterHit();
  }
};
function shop(){
  const s={mode:'survival',phase:'buy',wave:2,time:0,aiTime:0,seed:371,actors:[],hits:[],arcs:[],effects:[],
    map:{blocked:new Set()},player:{...unit(0,0),team:0,a:0,money:17,owned:[],weapon:'pistol',armor:0}};
  R.init(s);T.init(s);E.init(s);
  return s;
}
function grant(s,row,mask=15){
  if(mask&1&&!s.player.owned.includes(row.id))s.player.owned.push(row.id);
  if(mask&2)s.rogue.levels[row.skill]=1;
  if(mask&4)s.rogue.levels[row.round]=1;
  if(mask&8)s.treasures.levels[row.relic]=1;
}
function field(row,actors,stage=3){
  const s=shop();
  assert(E.choose(s,row.id,row.route));
  grant(s,row,[1,3,7,15][stage]);
  E.sync(s);s.actors=actors;s.player.weapon=row.id;
  s.phase='fight';E.begin(s);
  return s;
}
function shoot(s,a=s.actors[0],options={}){
  const p=s.player;
  p.lastShot={weapon:p.weapon,id:a&&a.id,zone:'body',damage:a?26:0,...options};
  for(let i=0;i<2;i++){E.hit(s,a,26,api);E.fire(s,!!a,api);}
}
function tick(s,dt){
  s.time+=dt;E.tick(s,dt,api);
}

test('483 份配方互异，已登记的材料和遗物有效，九把常规枪各有 10 × 5 个新战术',()=>{
  assert.equal(E.families.length,10);
  assert.equal(all.length,483);assert.equal(extra.length,450);
  for(const key of [r=>r.name,r=>r.skill+'/'+r.round,r=>r.id+'/'+r.skill,r=>r.id+'/'+r.round])
    assert.equal(new Set(all.map(key)).size,483);
  for(const [id,rows] of Object.entries(E.paths)){
    assert.equal(rows.length,id==='rocket'||id==='knife'?3:53);
    assert(Object.isFrozen(rows));
    assert.equal(E.recipes[id],rows[0]);
    assert.deepEqual(rows.map(r=>r.route),rows.map((_,i)=>i));
  }
  assert.equal(new Set(extra.map(r=>r.round)).size,100);
  for(const relic of B.ids)assert.equal(extra.filter(r=>r.relic===relic).length,75);
  for(const r of extra){
    assert(Object.isFrozen(r));assert.equal(r.route,3+5*r.form+r.model);
    assert.equal(R.info(r.skill).kind,'skill');assert.equal(R.info(r.round).kind,'round');assert(T.name(r.relic));
    assert(r.name.length===4&&r.desc.length<=9&&r.detail.length<=68);
    assert(!r.detail.includes('#')&&r.detail.includes('命中+'+r.base)&&r.detail.includes('首领+50%'));
    if(r.side)assert(r.detail.includes(r.side+'点'));
    assert.match(r.color,/^#[0-9a-f]{6}$/i);
  }
});
test('新路线 7,200 种持有组合，预览、转线和解锁不扣材料，跨过第 32 位不复用解锁记录',()=>{
  for(const r of extra)for(let mask=0;mask<16;mask++){
    const s=shop(),expected=!(mask&1)?0:mask===15?3:+!!(mask&2)+(+!!(mask&4));
    grant(s,r,mask);
    const before=JSON.stringify(s);
    assert.equal(E.stage(s,r.id,r.route),expected);
    assert.equal(JSON.stringify(s),before);
    assert(E.choose(s,r.id,r.route));assert.equal(E.stage(s,r.id),expected);
    assert.deepEqual(E.sync(s),expected===3?[r.id]:[]);assert.deepEqual(E.sync(s),[]);
    assert.equal(E.has(s,r.id),expected===3);
    const original=JSON.parse(before);
    assert.deepEqual(s.player,original.player);assert.deepEqual(s.rogue.levels,original.rogue.levels);
    assert.deepEqual(s.treasures.levels,original.treasures.levels);
  }
  const s=shop();
  for(const r of all)grant(s,r);
  assert.equal(E.sync(s).length,11);
  for(const [id,rows] of Object.entries(E.paths)){
    for(const r of rows.slice(1)){
      assert(E.choose(s,id,r.route));assert.deepEqual(E.sync(s),[id]);assert.deepEqual(E.sync(s),[]);
    }
    for(const r of rows.slice().reverse()){E.choose(s,id,r.route);assert.deepEqual(E.sync(s),[]);}
    for(const i of [rows.length,'1',Infinity,10.5,-1,NaN,null,{},[1]]){
      assert(!E.choose(s,id,i));assert.equal(E.stage(s,id,i),0);
    }
  }
  assert(!E.choose(s,'__proto__',5));
});
test('450 条路线三阶段直伤、附伤及首领倍率，重复回调与二次伤害不递归',()=>{
  for(const row of extra)for(const boss of [false,true]){
    const dealt=[];
    for(const stage of [1,2,3]){
      const a=unit(1,2),s=field(row,[a],stage);
      if(boss)a.kind='boss';
      const before=a.hp;
      s.afterHit=()=>{
        const old=s.player.lastShot;
        shoot(s,a);
        s.player.lastShot=old;
      };
      shoot(s,a);
      tick(s,1.2);
      assert.equal(s.evolution.run.patterns[row.id].count,1,row.name);
      const k=[0,.25,.55,1][stage],boost=['pistol','shorty','hmg'].includes(row.id)?1+row.bonus/100:1;
      assert.equal(s.hits[0][1],Math.round(row.base*(k*boost)*(boss?1.5:1)),row.name);
      assert(s.arcs.length&&s.arcs[0].id===row.id);
      assert(!s.evolution.run.pending.length);
      dealt.push(before-a.hp);
    }
    assert(dealt[0]>0&&dealt[1]>dealt[0]&&dealt[2]>dealt[1],row.name+' '+dealt);
  }
});
test('九种枪型命中奖励分别检查触发与未触发，旁敌附伤沿用同一倍率',()=>{
  for(const [id,bonus] of Object.entries({pistol:30,sheriff:35,shorty:30,frenzy:50,smg:23,rifle:25,mg:30,hmg:22,sniper:30})){
    for(const enabled of [false,true]){
      const row=E.paths[id][3],a=unit(1,2),b=unit(2,2,1),s=field(row,[a,b]);
      if(id==='pistol'&&!enabled)shoot(s,a);
      if(id==='shorty')a.x=b.x=enabled?3:3.01;
      if(id==='frenzy'&&enabled){shoot(s,a);shoot(s,a);}
      if(id==='smg')s.player.moving=enabled?.6:0;
      if(id==='rifle')a.x=b.x=enabled?4:3.99;
      if(id==='mg')shoot(s,enabled?b:a);
      if(id==='hmg')s.player.jump=enabled?0:.6;
      if(id==='sniper')a.x=b.x=enabled?8:7.99;
      s.hits=[];
      shoot(s,a,{zone:id==='sheriff'&&enabled?'head':'body'});
      const k=enabled?1+bonus/100:1;
      assert.deepEqual(s.hits,[[1,Math.round(row.base*k)],[2,Math.round(row.side*k)]],id+' '+enabled);
    }
  }
});
test('同样的平面间距，跨台阶时圆爆半径和远射奖励按脚底高差计算',()=>{
  for(const z of [0,4]){
    const s=field(E.paths.rifle[13],[unit(1,2),unit(2,3)]);
    Object.assign(s.map,{grid:[[0,0,0,0,0]],elev:[[0,0,0,z,z]],terrain:[[0,0,0,0,0]]});
    assert.equal(S.foot(s.map,s.actors[1]),z);
    shoot(s);
    assert.deepEqual(s.hits.map(h=>h[0]),z?[1]:[1,2]);
    s.hits=[];
    const row=E.recipe(s,'rifle');
    shoot(s,s.actors[1]);
    assert.equal(s.hits[0][1],Math.round(row.base*(z?1.25:1)));
  }
});
test('新战术的群伤与延时攻击重新检查阵营、存活和掩体，清场后不保留冷却或标记',()=>{
  for(const row of extra){
    const a=unit(1,2),blocked=unit(2,2.15),friendly=unit(3,2.19),dead=unit(4,2.2);
    friendly.team=0;dead.dead=true;
    const s=field(row,[a,blocked,friendly,dead]);
    s.map.blocked.add(blocked);
    for(let i=0;i<4;i++)shoot(s,a,{zone:'head',empty:true});
    const hits=s.hits.length;
    s.map.blocked.add(a);tick(s,1.3);
    assert.equal(s.hits.length,hits,row.name+' 遮挡');
    assert(s.hits.every(([id])=>id===a.id),row.name+' 误伤');
    s.map.blocked.clear();
    shoot(s,a);E.end(s);s.wave++;E.begin(s);
    assert.deepEqual(s.evolution.run.patterns,{});
    const before=s.hits.length;tick(s,1.4);assert.equal(s.hits.length,before,row.name);
  }
});

const rifle=(n,actors,stage)=>field(E.paths.rifle[n+3],actors,stage);
function check(n,points,expected){
  const actors=points.map(([x,y,hp],i)=>unit(i+1,x,y,hp));
  const s=rifle(n,actors);
  shoot(s);tick(s,1.1);
  assert.deepEqual(s.hits.map(hit=>hit[0]),expected,E.recipe(s,'rifle').name);
}
test('索敌、贯穿与爆破 15 种弹道按坐标逐个命中，重叠处不重复命中',()=>{
  const spread=[[2,0],[3,0,110],[4,0,20],[5,0,600],[7,0,60],[8,0,80],[12,0,5000]];
  check(0,spread,[1,2,3]);check(1,spread,[1,6,5]);check(2,spread,[1,3]);check(3,spread,[1,4]);
  check(4,spread,[1,2,3,4]);
  const line=[[2,0],[8,0],[2,-4],[2,4],[5,1.4],[4,2],[1,0],[3,1.2],[1,-1.2]];
  check(5,line,[1,2]);check(6,line,[1,3,4]);check(7,line,[1,5,8]);check(8,line,[1,6,8,9]);check(9,line,[1,7,9]);
  const blast=[[2,0],[2,.1],[5,0],[2,-3],[0,0],[3,2]];
  check(10,blast,[1,2,5,6]);check(11,blast,[1,3,4,5,6]);check(12,blast,[1,3]);
  check(13,blast,[1,2,4,6]);check(14,blast,[1,5]);
});
test('追击跟随敌人，陷阱留在原地，顺序、施放次数和切枪后的阶段保持一致',()=>{
  const t=[[2,0],[2.7,0],[2,2.4],[2,-3.6]];
  check(15,t,[1,1]);check(16,t,[1,1,1]);check(17,t,[1,1,1,1]);check(18,t,[1,1,2]);check(19,t,[1,2,3,4]);
  check(20,t,[1,1,2,3]);check(21,t,[1,1,2,1,2,1,2,3]);check(22,t,[1,1,2,1,2,1,2,1,2]);
  check(23,t,[1,1,2,3,1,2]);check(24,t,[1,1,2,3,4,1,2]);
  for(const n of [15,20]){
    const a=unit(1,2),b=unit(2,2.5),s=rifle(n,[a,b],1),row=E.recipe(s,'rifle');
    shoot(s);a.x=8;s.player.weapon='pistol';grant(s,row);E.sync(s);
    assert.equal(E.stage(s,'rifle'),3);
    tick(s,.34);assert.equal(s.hits.length,1);
    tick(s,.2);assert.deepEqual(s.hits[1],[n===15?1:2,Math.round(row.side*.25)]);
  }
});
test('护卫近身、半圆、前锥、移动波与单人拦截',()=>{
  const group=[[2,0],[-1,0],[1,1],[0,-4],[6,0]];
  check(25,group,[1,1,2,3]);check(26,group,[1,2,4]);check(27,group,[1,1,3]);
  check(28,group,[1,1,2,3,4]);check(29,group,[1,2]);
  const s=rifle(28,group.map(([x,y],i)=>unit(i+1,x,y)));
  shoot(s);s.player.x=8;tick(s,.31);assert.deepEqual(s.hits.map(h=>h[0]),[1,5]);
});
test('特勤按阶拆盾，减速、打断和治疗互不共用冷却，限制重复回复',()=>{
  for(const [stage,v] of [[1,75],[2,45],[3,0]]){
    const a=unit(1,2);a.shield=100;
    const s=rifle(30,[a],stage);shoot(s);assert.equal(a.shield,v);
  }
  const a=unit(1,2),s=rifle(31,[a]);shoot(s);assert.equal(a.chill.strength,.65);
  const b=unit(1,2),c=unit(2,3),t=rifle(32,[b,c]);c.kind='boss';
  shoot(t,b);assert.equal(b.jammed,.45);b.jammed=0;tick(t,.8);shoot(t,b);assert.equal(b.jammed,0);
  tick(t,1.2);shoot(t,b);assert.equal(b.jammed,.45);shoot(t,c);assert.equal(c.jammed,undefined);
  for(const n of [33,34]){
    const w=rifle(n,[unit(1,2)]),p=w.player;p.hp=10;p.armor=45;
    shoot(w);shoot(w);
    assert.deepEqual([p.hp,p.armor],n===33?[15,45]:[10,49]);
    tick(w,1.2);shoot(w);assert.deepEqual([p.hp,p.armor],n===33?[20,45]:[10,50]);
  }
});
test('连击按枪和敌人计数，换敌引爆、震荡、贯穿、牵线正确分配目标',()=>{
  for(const [n,seq,want] of [
    [35,[1,3,1],[1,3,1,1]],[36,[1,3],[1,3,1,2]],[37,[1,1,1],[1,1,1,1,2]],
    [38,[1,1,1,1],[1,1,1,1,1,2,3]],[39,[1,3],[1,3,2]]
  ]){
    const s=rifle(n,[unit(1,2),unit(2,3),unit(3,6)]);
    for(const i of seq)shoot(s,s.actors[i-1]);
    assert.deepEqual(s.hits.map(h=>h[0]),want,String(n));
  }
});
test('距离、爆头、离群、生命阈值、移动、跳射、站定、末发与开镜切换均可从结果区分',()=>{
  for(let n=40;n<50;n++){
    const a=unit(1,3),b=unit(2,3.7),s=rifle(n,[a,b]);
    if(n===47)s.player.moving=.7;
    shoot(s);
    assert.equal(s.hits.length,1,String(n));
    if(n===40)a.x=2.5;
    if(n===41)a.x=6;
    if(n===43)b.x=8;
    if(n===44)a.hp=a.maxHp*.4;
    if(n===45)s.player.moving=.7;
    if(n===46)s.player.jump=.4;
    if(n===47)s.player.moving=0;
    if(n===49)s.player.zoom=true;
    shoot(s,a,{zone:n===42?'head':'body',empty:n===48});
    assert(s.hits.length>=3,String(n));
  }
});
