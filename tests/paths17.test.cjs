'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])
  require('../game/'+name+'.js');
const {Evolution:E,Rogue:R,Bosses:B,Treasures:T,Sim:S}=window;
require('./fixture20.cjs').fullRoster(S);
const ids=Object.keys(E.recipes),rows=Object.values(E.paths).flatMap(list=>list.slice(0,3));
const regular=rows.filter(row=>row.id!=='rocket');
const unit=(id,x,y=0,hp=40000)=>({id,x,y,hp,maxHp:hp,kind:'grunt',team:1,dead:false});
const api={
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  angle:(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),
  visible:(map,a,b)=>!map.some(([x,y])=>a===x&&b===y||a===y&&b===x),
  slow:R.slow,interrupt:R.interrupt,sound(){},arc(){},boom(){},
  heal(p,n){p.hp=Math.min(p.maxHp,p.hp+n);},
  hit(s,a,n){
    assert(a.hp>0&&!a.dead&&a.team!==s.player.team&&Number.isInteger(n)&&n>0);
    s.hits.push([a.id,n]);
    a.hp=Math.max(0,a.hp-n);
    a.dead=!a.hp;
    if(s.afterHit)s.afterHit(s,a,n);
  }
};
function shop(mode='survival'){
  const s={mode,phase:'buy',wave:2,time:0,aiTime:0,seed:371,actors:[],hits:[],effects:[],map:[],
    player:{...unit(0,0),team:0,a:0,money:17,owned:[],weapon:'pistol'}};
  R.init(s);T.init(s);E.init(s);
  return s;
}
function grant(s,row,mask=15){
  if(mask&1&&!s.player.owned.includes(row.id))s.player.owned.push(row.id);
  if(mask&2)s.rogue.levels[row.skill]=2;
  if(mask&4)s.rogue.levels[row.round]=1;
  if(mask&8)s.treasures.levels[row.relic]=1;
}
function fight(id,i,actors,level=3){
  const s=shop(),row=E.paths[id][i];
  E.choose(s,id,i);
  grant(s,row,[1,3,7,15][level]);
  E.sync(s);
  s.player.weapon=id;
  s.actors=actors;
  s.phase='fight';E.begin(s);
  return s;
}
function shoot(s,a,n=26){
  const p=s.player;
  p.lastShot={weapon:p.weapon,id:a?a.id:null,damage:a?n:0};
  if(a){E.hit(s,a,n,api);E.hit(s,a,n,api);}
  E.fire(s,!!a,api);E.fire(s,!!a,api);
}
function advance(s,dt){
  s.time+=dt;E.tick(s,dt,api);
}

test('33 条路线均可查询，六位首领各有五条常规路线，旧版入口仍返回默认路线',()=>{
  assert.equal(ids.length,11);
  assert.deepEqual(Object.keys(E.paths),ids);
  assert(Object.isFrozen(E.paths)&&Object.isFrozen(E.recipes));
  assert.equal(new Set(rows.map(row=>row.name)).size,33);
  assert.equal(new Set(rows.map(row=>row.skill)).size,33);
  assert.equal(new Set(rows.map(row=>row.round)).size,22);
  for(const boss of B.ids)assert.equal(regular.filter(r=>r.relic===boss).length,5);
  for(const id of ids){
    const all=E.paths[id],list=all.slice(0,3);
    assert.equal(all.length,id==='knife'||id==='rocket'?3:53);
    assert(Object.isFrozen(all));
    assert.equal(list[0],E.recipes[id]);
    for(const key of ['skill','round','relic'])assert.equal(new Set(list.map(r=>r[key])).size,3);
    for(const [index,row] of list.entries()){
      assert(Object.isFrozen(row));
      assert.equal(row.route,index);assert.equal(row.id,id);
      assert.equal(R.info(row.skill)?.kind,'skill',row.skill);
      assert.equal(R.info(row.round)?.kind,'round',row.round);
      assert(T.name(row.relic));
      assert(row.desc&&row.detail.length<=54&&row.detail.includes('首领')&&/\d/.test(row.detail),row.name);
      assert.match(row.color,/^#[0-9a-f]{6}$/i);
    }
  }
});

test('逐份穷举武器、天赋、弹头和专属遗物的 528 种状态，含预览和不消耗材料',()=>{
  for(const row of rows)for(let mask=0;mask<16;mask++){
    const s=shop(),{id,route}=row;
    grant(s,row,mask);
    const expected=!(mask&1)?0:mask===15?3:Number(!!(mask&2))+Number(!!(mask&4));
    const before=structuredClone(s);
    assert.equal(E.stage(s,id,route),expected,row.name+' '+mask);
    assert.equal(E.route(s,id),0);
    assert.equal(E.recipe(s,id),E.recipes[id]);
    assert.deepEqual(s,before);
    assert.equal(E.choose(s,id,route),route!==0);
    assert.equal(E.recipe(s,id),row);
    assert.equal(E.stage(s,id),expected);
    assert.deepEqual(E.sync(s),expected===3?[id]:[]);
    assert.equal(E.has(s,id),expected===3);
    assert.deepEqual(Object.keys(s.evolution.owned),expected===3?[id]:[]);
    assert.deepEqual(E.sync(s),[]);
    for(const key of ['seed','player','rogue','treasures'])assert.deepEqual(s[key],before[key]);
  }
});

test('每把武器可切到缺材料的路线，补齐后解锁，换回不重复奖励，切枪跨波保留',()=>{
  for(const id of ids){
    const s=shop(),[first,next,last]=E.paths[id];
    grant(s,first);
    assert.deepEqual(E.sync(s),[id]);
    assert(E.choose(s,id,2));
    assert.equal(E.stage(s,id),0);assert(!E.has(s,id));
    assert.deepEqual(s.evolution.owned,{});
    assert(E.choose(s,id,0));assert(E.has(s,id));
    assert.deepEqual(E.sync(s),[]);
    grant(s,next);grant(s,last);
    const before=structuredClone([s.player,s.rogue,s.treasures]);
    for(const [i,added] of [[1,[id]],[2,[id]],[0,[]],[1,[]],[2,[]]]){
      assert(E.choose(s,id,i));assert(E.has(s,id));
      assert.deepEqual(E.sync(s),added);
      s.phase='fight';s.wave++;E.begin(s);
      s.player.weapon=id==='rocket'?'knife':'rocket';
      assert.equal(E.route(s,id),i);
      assert(E.has(s,id));assert(!E.has(s,s.player.weapon));
      E.end(s);s.phase='buy';
    }
    s.player.weapon='pistol';
    assert.deepEqual([s.player,s.rogue,s.treasures],before);
    assert.equal(E.route(shop(),id),0);
  }
});

test('无效索引、伪造武器、原选项、非买间、死亡和其他模式不会改动状态',()=>{
  for(const mode of ['survival','bio','bomb']){
    const s=shop(mode);
    for(const [id,i] of [['__proto__',1],['constructor',2],['launcher',1],['blade',1],['knife',0],
      ['pistol',-1],['pistol',1.2],['pistol',53],['pistol','1'],['pistol',NaN],['pistol',{}],['knife',null]]){
      const old=structuredClone(s);
      assert.equal(E.choose(s,id,i),false);
      assert.deepEqual(s,old);
    }
    for(const phase of ['fight','countdown','end','buy']){
      if(mode==='survival'&&phase==='buy')continue;
      s.phase=phase;
      assert.equal(E.choose(s,'pistol',1),false);
    }
    s.phase='buy';s.player.dead=true;
    assert.equal(E.choose(s,'knife',2),false);
    s.player.dead=false;s.player.hp=0;
    assert.equal(E.choose(s,'knife',1),false);
    assert.equal(E.stage(s,'__proto__'),0);
    assert.equal(E.recipe(s,'launcher'),null);
  }
});

// 每组给出扳机次数和逐段终阶附伤。固定靶位位于正前方两格，直伤由模拟器另外结算。
const solo={
  pistol:[[1,90],[1,72],[1,102]],
  sheriff:[[1,160],[1,310],[2,145,540]],
  shorty:[[1,660],[1,575],[1,195,315]],
  frenzy:[[2,140,140],[1,42,36,36],[3,360]],
  smg:[[4,70,70,70,70,70],[1,54],[4,350]],
  knife:[[1,260],[1,250],[1,155,175]],
  rifle:[[1,80],[1,91],[1,68]],
  mg:[[6,180,180,180],[5,190],[1,86]],
  hmg:[[8,15,30,45,60,75,90,105,120,350],[1,99],[5,125,125,125,125]],
  sniper:[[1,1200],[1,310,880],[1,836]]
};
test('三十条路线各测三阶段与普通、首领两类目标，重复扳机无效，次伤不递归',()=>{
  for(const row of regular)for(const level of [1,2,3])for(const boss of [false,true]){
    const a=unit(1,2),s=fight(row.id,row.route,[a],level);
    const [shots,...expected]=solo[row.id][row.route];
    if(boss)a.kind='boss';
    // 模拟扣血链错误地再次送入本枪命中和扳机，要求进化模块阻断回流。
    s.afterHit=()=>{
      const old=s.player.lastShot;
      shoot(s,a);
      s.player.lastShot=old;
    };
    const k=[0,.25,.55,1][level];
    for(let i=0;i<shots;i++)shoot(s,a);
    advance(s,1.5);
    assert.deepEqual(s.hits,expected.map(n=>[1,Math.round(n*k*(boss?1.5:1))]),row.name+' '+level+' '+boss);
    assert.equal(s.evolution.run.pending.length+s.evolution.run.pools.length+s.evolution.run.waves.length,0);
    assert.equal(s.seed,371);
  }
});

test('进化发生在当枪回调之前或范围伤害中间时，原有阶段整枪保留，延时效果不追溯升阶',()=>{
  for(const [id,i,expected] of [['pistol',0,[50]],['shorty',0,[363]],['sniper',1,[171,484]]]){
    const a=unit(1,2),s=fight(id,i,[a],2),row=E.recipe(s,id);
    s.player.lastShot={id:1,weapon:id};
    grant(s,row);
    assert.deepEqual(E.sync(s),[id]);
    E.hit(s,a,10,api);E.fire(s,true,api);
    advance(s,.5);
    assert.deepEqual(s.hits,expected.map(n=>[1,n]));
    shoot(s,a);advance(s,.5);
    assert.deepEqual(s.hits.slice(expected.length),solo[id][i].slice(1).map(n=>[1,n]));
  }
  const a=unit(1,2),b=unit(2,2,1),s=fight('shorty',0,[a,b],2);
  s.afterHit=()=>{grant(s,E.recipe(s,'shorty'));E.sync(s);};
  shoot(s,a);
  assert.deepEqual(s.hits,[[1,363],[2,363]]);
  const t=fight('sniper',0,[a],2);
  shoot(t,a);grant(t,E.recipe(t,'sniper'));E.sync(t);
  t.player.weapon='knife';advance(t,.35);
  assert.deepEqual(t.hits,[[1,660]]);
});

test('新路线范围与追击不穿掩体，不伤友军，不追已移出场景的对象',()=>{
  for(const row of regular.filter(row=>row.route)){
    const a=unit(1,2),b=unit(2,2.1),c=unit(3,2.2),s=fight(row.id,row.route,[a,b,c]);
    b.team=s.player.team;
    s.map=[[s.player,c]];
    for(let i=0;i<10;i++)shoot(s,a);
    advance(s,1.6);
    assert(s.hits.length>0&&s.hits.every(([id])=>id===1),row.name);
  }
  for(const [id,i] of [['sheriff',1],['frenzy',1]]){
    const a=unit(1,3),s=fight(id,i,[a]);
    shoot(s,a);
    const count=s.hits.length;
    s.actors=[{...a}];advance(s,.6);
    assert.equal(s.hits.length,count);
    s.actors=[a];shoot(s,a);
    const before=s.hits.length;
    s.map=[[s.player,a]];advance(s,.6);
    assert.equal(s.hits.length,before);
  }
});

test('标配连弧逐段选近敌且不回头，汲取要求真实扣血并遵守冷却',()=>{
  const a=unit(1,2),b=unit(2,5.5),c=unit(3,9),s=fight('pistol',1,[a,b,c]);
  shoot(s,a);
  assert.deepEqual(s.hits,[[1,72],[2,42],[3,42]]);
  s.map=[[b,c]];
  shoot(s,a);
  assert.deepEqual(s.hits.slice(3),[[1,72],[2,42]]);
  const t=fight('pistol',2,[a]);
  t.player.hp=5;
  t.afterHit=(state,target,n)=>{target.hp+=n;};
  shoot(t,a);assert.equal(t.player.hp,5);
  t.afterHit=null;
  shoot(t,a);shoot(t,a);assert.equal(t.player.hp,9);
  advance(t,.99);shoot(t,a);assert.equal(t.player.hp,9);
  advance(t,.01);shoot(t,a);assert.equal(t.player.hp,13);
});

test('正义落锤随目标移动，通缉逐敌计时，逾期重记，爆炸区同时检查两条视线',()=>{
  const a=unit(1,2),b=unit(2,4.4),c=unit(3,3),s=fight('sheriff',1,[a]);
  shoot(s,a);assert.deepEqual(a.chill,{strength:.6,left:1.4,source:'ice'});
  a.x=8;advance(s,.29);assert.equal(s.hits.length,0);
  advance(s,.01);assert.deepEqual(s.hits,[[1,310]]);
  a.x=2;
  const t=fight('sheriff',2,[a,b,c]);
  t.map=[[a,c]];
  shoot(t,a);shoot(t,b);advance(t,2);shoot(t,a);
  assert.deepEqual(t.hits,[[1,145],[2,145],[1,540],[2,230]]);
  advance(t,.01);shoot(t,b);shoot(t,a);
  assert.deepEqual(t.hits.slice(-2),[[2,145],[1,145]]);
});

test('短炮沿枪口直冲拆盾且只结算一次，回潮按玩家新位置发出第二圈',()=>{
  const a=unit(1,2),b=unit(2,8.5,1.2),s=fight('shorty',1,[a,b,unit(3,8.51),unit(4,4,1.21),unit(5,-1)]);
  a.shield=b.shield=105;
  shoot(s);assert.equal(s.hits.length,0);
  shoot(s,a);assert.deepEqual(s.hits,[[1,575],[2,575]]);
  assert.equal(a.shield+b.shield,0);
  const t=fight('shorty',2,[a,b]);
  shoot(t,a);assert.equal(a.chill.strength,.5);
  t.player.x=8;advance(t,.4);
  assert.deepEqual(t.hits,[[1,195],[2,315]]);
  const low=fight('shorty',1,[a],1);
  a.shield=100;shoot(low,a);assert.equal(a.shield,75);
  const mid=fight('shorty',1,[a],2);
  a.shield=100;shoot(mid,a);assert.equal(a.shield,45);
});

test('狂怒多枪毒伤独立追击，空枪弹鼓每三次触发且不越扇面',()=>{
  const a=unit(1,2),s=fight('frenzy',1,[a]);
  shoot(s,a);advance(s,.1);shoot(s,a);advance(s,.15);
  assert.deepEqual(s.hits,[[1,42],[1,42],[1,36]]);
  advance(s,.35);
  assert.deepEqual(s.hits.slice(2),Array(4).fill([1,36]));
  const t=fight('frenzy',2,[a,unit(2,3,2.99),unit(3,2,2.01),unit(4,5.51),unit(5,-1)]);
  shoot(t);shoot(t);assert.equal(t.hits.length,0);
  shoot(t);assert.deepEqual(t.hits,[[1,360],[2,360]]);
});

test('冲锋枪分阵优先追击低血敌人，震地按实中次数且中心跟随玩家',()=>{
  const a=unit(1,3),b=unit(2,3.1,0,650),c=unit(3,5,0,153),d=unit(4,6.5,0,190);
  const s=fight('smg',1,[a,b,c,d,unit(5,6.51,0,10)]);
  shoot(s,a);
  assert.deepEqual(s.hits,[[1,54],[3,64],[4,64]]);
  const t=fight('smg',2,[a,b,c,d]);
  shoot(t,a);shoot(t,a);shoot(t);shoot(t,a);assert.equal(t.hits.length,0);
  shoot(t,a);assert.deepEqual(t.hits,[[1,350],[2,350]]);
  assert.equal(a.chill.left,.9);
});

test('小刀旋斩区分前后，飞刃沿挥刀时的原线返回，挥空亦能触发',()=>{
  const a=unit(1,3.3),b=unit(2,-3.3),c=unit(3,3.31),s=fight('knife',1,[a,b,c]);
  shoot(s);assert.deepEqual(s.hits,[[1,250],[2,370]]);
  const t=fight('knife',2,[a,b,c,unit(4,8,.6),unit(5,3,.61)]);
  shoot(t);
  t.player.a=Math.PI;t.player.y=5;
  c.y=2;advance(t,.28);
  assert.deepEqual(t.hits,[[1,155],[3,155],[4,155],[1,175],[4,175]]);
});

test('步枪双轨重叠处不双算，毒棘须转火引爆，在原点结算且会过期',()=>{
  const a=unit(1,2),b=unit(2,2.5),c=unit(3,7,1.35),d=unit(4,7,-1.35),e=unit(5,7);
  const s=fight('rifle',1,[a,b,c,d,e]);
  shoot(s,a);assert.deepEqual(s.hits,[[1,91],[2,146],[3,146],[4,146]]);
  const t=fight('rifle',2,[a,b,c]);
  shoot(t,a);shoot(t,a);a.x=12;advance(t,3);shoot(t,c);
  assert.deepEqual(t.hits,[[1,68],[1,68],[3,68],[2,162]]);
  advance(t,3.01);shoot(t,b);
  assert.deepEqual(t.hits.slice(4),[[2,68]]);
});

test('轻机枪每五枪缠住最近四敌，电网连接相邻弹孔、受墙面和时间限制',()=>{
  const a=unit(1,3),b=unit(2,4),c=unit(3,5),d=unit(4,6),e=unit(5,7);
  const s=fight('mg',1,[e,d,c,b,a]);
  for(let i=0;i<5;i++)shoot(s);
  assert.deepEqual(s.hits,[[1,190],[2,190],[3,190],[4,190]]);
  assert.equal(a.chill.strength,.45);assert(!e.chill);
  const t=fight('mg',2,[a,b,c,d,e]);
  b.y=.7;c.y=.71;
  shoot(t,a);advance(t,1);shoot(t,d);
  assert.deepEqual(t.hits,[[1,86],[4,86],[1,135],[2,135]]);
  advance(t,1.01);shoot(t,a);t.map=[[t.evolution.run.net,d]];shoot(t,d);
  assert.deepEqual(t.hits.slice(4),[[1,86],[4,86]]);
});

test('重机枪冰墙与弹道垂直，卫蜂持续随玩家移动，清波不残留',()=>{
  const a=unit(1,3),b=unit(2,3.7,4),c=unit(3,3.71),d=unit(4,3,-4.01),s=fight('hmg',1,[a,b,c,d]);
  shoot(s,a);
  assert.deepEqual(s.hits,[[1,99],[2,99]]);
  assert.equal(b.chill.left,.6);
  const t=fight('hmg',2,[a,b,c,d]);
  for(let i=0;i<5;i++)shoot(t,a);
  assert.deepEqual(t.hits,[[1,125]]);
  t.player.x=3.7;t.player.y=4;advance(t,.2);
  assert.deepEqual(t.hits.at(-1),[2,125]);
  E.end(t);t.wave++;E.begin(t);advance(t,2);
  assert.equal(t.hits.length,2);
});

test('狙击熔星会落在原点，铁角按整格增伤、12 格封顶、穿透有边界',()=>{
  const a=unit(1,2),b=unit(2,5.6),c=unit(3,5.61),s=fight('sniper',1,[a,b,c]);
  shoot(s,a);a.x=15;advance(s,.45);
  assert.deepEqual(s.hits,[[1,310],[2,880]]);
  const t=fight('sniper',2,[a,unit(2,25,.7),unit(3,25.01),unit(4,19,.71)]);
  a.shield=120;shoot(t,a);assert.equal(a.shield,0);
  assert.deepEqual(t.hits,[[1,1316],[2,710]]);
  a.x=2.99;shoot(t,a);assert.deepEqual(t.hits.at(-1),[1,836]);
});

function missile(i,level=3,x=2){
  return {kind:'rocket',x,y:0,z:.89*.42,evoStage:level,evoRoute:i,report:{weapon:'rocket'}};
}
test('三种火箭以弹体为准，击中时已无库存仍能结算，拒绝重复回调、假弹体和过高空爆',()=>{
  for(const i of [0,1,2])for(const level of [1,2,3])for(const boss of [false,true]){
    const a=unit(1,2),b=unit(2,3),c=unit(3,3),s=fight('rocket',i,[a,b,c],level);
    if(boss)a.kind='boss';
    b.team=0;s.map=[[s.player,c]];
    shoot(s,a);assert.equal(s.hits.length,0);
    const q=missile(i,level);
    s.player.owned=[];s.player.weapon='knife';E.sync(s);
    assert.equal(E.stage(s,'rocket'),0);assert(!E.has(s,'rocket'));
    assert(!Object.hasOwn(s.evolution.owned,'rocket'));
    for(const invalid of [{kind:'grenade'},{evoStage:0},{evoRoute:3},{report:{weapon:'knife'}},{x:NaN}])
      assert(!E.rocket(s,{...q,...invalid},api));
    E.rocket(s,{...q,z:8},api);advance(s,2);
    assert.equal(s.hits.length,0);
    assert(E.rocket(s,q,api));assert(!E.rocket(s,q,api));advance(s,2);
    const k=[0,.25,.55,1][level],n=Math.round([780,520,225][i]*k*(boss?1.5:1));
    assert.deepEqual(s.hits,Array(i===2?5:1).fill([1,n]));
    assert.equal(E.route(s,'rocket'),i);
    if(i===1&&boss){
      assert.equal(a.chill.strength,.35);assert.equal(a.chill.left,2*k);assert(!a.jammed);
    }else if(i===1)assert.equal(a.jammed,1.4*k);
  }
});
test('裂星只打最近六敌、拆盾不穿墙，毒雾半径逐跳扩至 5.2 格，波末及时清除',()=>{
  const units=Array.from({length:9},(_,i)=>unit(i+1,2+i*.8));
  for(const a of units)a.shield=125;
  const s=fight('rocket',0,units.slice().reverse()),q=missile(0);
  s.map=[[q,units[1]]];
  E.rocket(s,q,api);
  assert.deepEqual(s.hits.map(pair=>pair[0]),[1,3,4,5,6,7]);
  assert.deepEqual(units.map(a=>a.shield),[0,125,0,0,0,0,0,125,125]);
  const t=fight('rocket',2,[unit(1,4.8),unit(2,5.4),unit(3,7.2),unit(4,7.21)]);
  E.rocket(t,missile(2),api);
  assert.deepEqual(t.hits,[[1,225]]);
  advance(t,.45);
  assert.deepEqual(t.hits.slice(1),[[1,225],[2,225]]);
  advance(t,1.35);
  assert.equal(t.hits.length,10);assert.deepEqual(t.hits.at(-1),[3,225]);
  E.rocket(t,missile(2),api);
  E.end(t);t.wave++;E.begin(t);advance(t,3);
  assert.equal(t.hits.length,11);
});

// 通过正式买间选择路线、刷新、购买、开战。只给测试预算、指定遗物和固定靶位。
function getMaterials(s,row){
  // 追踪补足没上架的材料。已上架的配方成分需手动锁住，否则刷新时必定轮换。
  const keys=[row.skill,row.round];
  const present=keys.filter(id=>s.market.offers.some(o=>o.id===id));
  if(present.length<2){
    for(const id of present)S.buy(s,'lock:'+id);
    S.buy(s,'refresh');
  }
  for(const id of keys)assert(s.market.offers.some(o=>o.id===id&&o.price>0));
}
function range(row,level,relic){
  const s=S.create('survival','dock',5,'attack',21,'easy'),p=s.player,{id,route}=row;
  const frame=(input={},dt=1/60)=>S.step(s,input,dt);
  for(const a of s.actors){a.dead=true;a.hp=0;}
  frame();p.money=20000;
  assert.equal(s.phase,'buy');
  const shelf=structuredClone(s.market.offers);
  if(route)S.buy(s,'path:'+id+':'+route);
  else S.buy(s,'track:'+id);
  assert.equal(E.recipe(s,id),row);
  assert.deepEqual(s.market.offers,shelf);
  if(id==='rocket')S.buy(s,'rifle');
  else if(!p.owned.includes(id))S.buy(s,id);
  if(relic)s.treasures.levels[row.relic]=1;
  getMaterials(s,row);
  assert.equal(s.market.tracked,id);
  if(level>0)S.buy(s,row.skill);
  if(level>1)S.buy(s,row.round);
  assert.equal(E.stage(s,id),id==='rocket'?0:level,row.name);
  // 控制同一遗物和射线条件，卸下天赋弹头以单独测量进化附伤。
  s.rogue.equipped={skill:'',round:''};
  assert(S.closeShop(s));frame({},3);
  const [target,...rest]=s.actors;
  for(const a of rest)a.dead=true;
  Object.assign(target,{x:p.x+2,y:p.y,hp:60000,maxHp:60000,kind:'grunt',shield:0,armor:0,cd:99});
  s.freeze=30;
  if(id==='rocket')s.drops.push({kind:'crate',x:p.x,y:p.y,life:36});
  frame(id==='rocket'?{}:{switchTo:id});
  assert.equal(p.weapon,id);
  assert.equal(E.stage(s,id),level);
  assert.equal(E.has(s,id),level===3);
  p.a=0;p.pitch=S.aimAt(s,target,'body');
  return {s,p,target,frame};
}
function volley(row,level,relic){
  const {s,p,target,frame}=range(row,level,relic);
  const id=row.id,n=solo[id][row.route][0],ammo=p.ammo;
  let shots=0,last=p.lastShot;
  for(let i=0;i<120&&shots<n;i++){
    frame({aim:id!=='knife',fire:true});
    if(p.lastShot!==last){shots++;last=p.lastShot;}
  }
  assert.equal(shots,n,row.name);
  frame({},1.5);
  assert.equal(p.ammo,ammo-(id==='knife'?0:n),row.name);
  assert.equal(s.rogue.procs,0);
  return {damage:60000-target.hp,seed:s.shotSeed};
}
test('正式模拟器逐把购买 30 条常规路线，三阶段均有附伤且随阶段递增，不多扣弹或推进散布',()=>{
  for(const row of regular){
    const base=volley(row,0,false),relic=volley(row,0,true);
    const a=volley(row,1,false),b=volley(row,2,false),c=volley(row,3,true);
    const one=a.damage-base.damage,two=b.damage-base.damage,three=c.damage-relic.damage;
    assert(one>0&&two>one&&three>two,row.name+' '+[one,two,three]);
    for(const run of [relic,a,b,c])assert.equal(run.seed,base.seed,row.name);
  }
});
test('正式模拟器三种终阶临时武器每箱五发，第五发离膛后自动换回主枪，爆炸不丢失，再拾恢复',()=>{
  for(const row of E.paths.rocket){
    const {s,p,target,frame}=range(row,3,true);
    const original=structuredClone(p.stock.rifle);
    assert.equal(p.ammo,5);assert.equal(p.reserve,0);
    for(let left=4;left>=0;left--){
      const hp=target.hp;
      frame({fire:true,aim:true});
      assert.equal(s.projectiles.length,1);
      const q=s.projectiles[0];
      assert.equal(q.evoStage,3);assert.equal(q.evoRoute,row.route);
      if(left)assert.equal(p.ammo,left);
      else{
        assert.equal(p.weapon,'rifle');
        assert.deepEqual(p.stock.rifle,original);
        assert(!p.stock.rocket&&!E.has(s,'rocket'));
        assert.equal(E.stage(s,'rocket'),0);
        assert.equal(E.route(s,'rocket'),row.route);
        assert(!Object.hasOwn(s.evolution.owned,'rocket'));
      }
      frame({},2.1);
      assert.equal(hp-target.hp,480+[780,520,1125][row.route],row.name);
      assert(q.evoDone);
    }
    s.drops.push({kind:'crate',x:p.x,y:p.y,life:36});frame();
    assert.equal(p.ammo,5);assert.equal(p.reserve,0);
    assert.equal(E.recipe(s,'rocket'),row);
    assert(E.has(s,'rocket'));assert.deepEqual(E.sync(s),[]);
  }
});

test('33 条路线在首店能拿到对应材料，第五波通过正式首领击败奖励升至终阶，切换后可恢复',()=>{
  for(const row of rows){
    const {id,route}=row;
    let s;
    for(let seed=1;seed<=128;seed++){
      s=S.create('survival','dock',5,'attack',seed,'easy');
      if(B.peek(s)===row.relic)break;
    }
    assert.equal(B.peek(s),row.relic);
    const p=s.player,frame=(input={},dt=1/60)=>S.step(s,input,dt);
    p.money=20000;
    for(let wave=1;wave<5;wave++){
      // 控制普通兵和测试经费。首领由模拟器生成，实际击败后由遗物发放逻辑触发终阶。
      for(const a of s.actors){a.dead=true;a.hp=0;}
      frame();assert.equal(s.phase,'buy');
      if(wave===1){
        if(route)S.buy(s,'path:'+id+':'+route);
        else S.buy(s,'track:'+id);
        if(id!=='rocket'&&!p.owned.includes(id))S.buy(s,id);
        getMaterials(s,row);S.buy(s,row.skill);S.buy(s,row.round);
        assert.equal(s.rogue.levels[row.skill],1,row.name);
        assert.equal(s.rogue.levels[row.round],1,row.name);
        if(p.slots.secondary!=='pistol')S.buy(s,'pistol');
      }
      assert(S.closeShop(s));frame({},3);
      if(id==='rocket'&&wave===1){
        s.drops.push({kind:'crate',x:p.x,y:p.y,life:36});
        frame();
      }
      assert.equal(E.stage(s,id),2,row.name);
      assert(!E.has(s,id));
    }
    const boss=s.actors.find(a=>a.bossId);
    assert.equal(boss.bossId,row.relic);
    for(const a of s.actors)if(a!==boss)a.dead=true;
    Object.assign(boss,{hp:1,x:p.x+1.8,y:p.y,cd:30});
    s.freeze=3;
    frame({switchTo:'pistol'});p.a=0;p.pitch=S.aimAt(s,boss,'body');
    frame({fire:true});
    assert.equal(s.phase,'buy',row.name);
    assert.equal(s.treasures.levels[row.relic],1);
    assert.equal(E.stage(s,id),3);
    assert(E.has(s,id));assert.deepEqual(E.sync(s),[]);
    assert.equal(s.market.earnedWave,5);
    assert(s.market.unlocked.includes(id));
    const held=structuredClone([p.stock,s.rogue.levels,s.treasures.levels,p.money]);
    S.buy(s,'path:'+id+':'+((route+1)%3));
    assert(!E.has(s,id));
    S.buy(s,'path:'+id+':'+route);
    assert(E.has(s,id));assert.deepEqual(E.sync(s),[]);
    assert.deepEqual([p.stock,s.rogue.levels,s.treasures.levels,p.money],held);
  }
});

test('常规武器都到终阶后也不会自动推荐火箭筒，手动仍可追踪',()=>{
  const s=S.create('survival','dock',5,'attack',21,'easy');
  for(const a of s.actors){a.dead=true;a.hp=0;}
  S.step(s,{},1/60);s.player.money=20000;
  for(const id of ids.filter(id=>id!=='rocket')){
    if(!s.player.owned.includes(id))S.buy(s,id);
    grant(s,E.recipes[id],14);
  }
  E.sync(s);assert.equal(Object.keys(s.evolution.owned).length,10);
  S.buy(s,'track:auto');assert.equal(s.market.tracked,'');
  S.buy(s,'track:rocket');assert.equal(s.market.tracked,'rocket');
  S.buy(s,'refresh');
  assert(s.market.offers.some(o=>o.id===E.recipes.rocket.skill&&o.focus));
});
