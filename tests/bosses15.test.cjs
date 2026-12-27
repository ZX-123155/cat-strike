// 除编队和随机序列测试外，固定站位、血量及敌方冷却。开波、受击、反伤、时停和炮塔走正式模拟器。
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
global.window={};
for(const f of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])require('../game/'+f+'.js');
const {Sim:S,Bosses:B,Rogue:R}=window;
require('./fixture20.cjs').fullRoster(S);
const tick=(s,dt=1/60,input={})=>S.step(s,input,dt);
const ids=['rhino','bear','owl','wolf','frog','queen'];
const create=(seed=53,level='normal',map='dock')=>S.create('survival',map,5,'attack',seed,level);
const cards=s=>s.bosses.marks;
function clear(s){
  for(const a of s.actors){a.hp=0;a.dead=true;}
  tick(s);
  assert.equal(s.phase,'buy');
}
function launch(s){
  assert(S.closeShop(s));tick(s,3);
  assert.equal(s.phase,'fight');
}
function arena(id,stage=1,level='normal'){
  const s=create(113,level);
  for(let i=1;i<=4;i++){
    clear(s);
    if(i===4)s.bosses.next=id;
    launch(s);
  }
  const p=s.player,a=s.actors.find(a=>a.kind==='boss');
  assert.equal(a.bossId,id);
  for(const other of s.actors)if(other!==a)other.dead=true;
  const map=s.map;
  s.map={...map,elev:null,terrain:null,grid:map.grid.map((row,y)=>row.map((_,x)=>Number(!x||!y||x===map.w-1||y===map.h-1)))};
  s.fields.clear();
  Object.assign(p,{x:9.5,y:7.5,a:Math.PI,pitch:0,hp:100,maxHp:100});
  Object.assign(a,{x:4.5,y:7.5,a:0,cd:0,hp:stage===2?Math.floor(a.maxHp/2):a.maxHp});
  if(stage===2){assert(B.phase(s,a));a.cd=0;}
  return {s,a,p};
}
function until(s,pred,timeout=4,input={}){
  let n=0;
  while(!pred()&&n++<timeout*60&&s.phase==='fight')tick(s,1/60,input);
  assert(pred(),'预期事件未在 '+timeout+' 秒内发生 '+s.bosses.last+' / '+s.phase);
}
function cast(s){
  until(s,()=>cards(s).length>0);
  assert(s.bosses.attack&&!s.bosses.attack.launched);
}
function firstAttack(s,input={}){
  cast(s);
  until(s,()=>!s.bosses.attack,5,input);
}
test('六名首领的独立序列可重放，预告不前进，同局相邻首领不会重复',t=>{
  assert.deepEqual(B.ids,ids);
  const counts=Object.fromEntries(ids.map(id=>[id,0]));
  for(let seed=0;seed<4096;seed++){
    const s={mode:'survival',seed}, twin={mode:'survival',seed};
    B.init(s);B.init(twin);
    counts[B.peek(s)]++;
    for(let n=1;n<=12;n++){
      const first=B.peek(s);
      assert.notEqual(first,s.bosses.last);
      assert.equal(first,B.peek(twin));
      assert.equal(first,B.peek(s));
      s.wave=twin.wave=n*5;
      const a={kind:'boss',id:n};
      assert.equal(B.spawn(s,a),first);
      assert.equal(B.spawn(s,a),first);
      B.spawn(twin,{kind:'boss',id:n});
      B.end(s);
      assert.equal(s.seed,seed);
      assert.equal(B.peek(s),B.peek(twin));
    }
  }
  for(const n of Object.values(counts))assert(n>570&&n<800);
  t.diagnostic('4096 个初始种子 '+JSON.stringify(counts));
  for(const mode of ['bomb','bio']){
    const s=S.create(mode,mode==='bio'?'dock':'mill',5,'attack',13,'easy');
    assert(!s.bosses);assert.equal(B.peek(s),'');
  }
});

test('六图四档前十五波均只有首领波生成一名，查看下位不改变当前首领',()=>{
  for(const map of ['dock','town','pine','market','reef','park']){
    for(const level of Object.keys(S.rules)){
      const s=create(155,level,map);
      let forecast=B.peek(s);
      for(let wave=1;wave<=15;wave++){
        const group=s.actors.filter(a=>a.kind==='boss');
        assert.equal(group.length,wave%5?0:1);
        if(group.length){
          const [a]=group;
          assert.equal(a.bossId,forecast);
          const expected=5850*(100+(wave-1)*10)/100;
          assert.equal(a.hp,expected);assert.equal(a.maxHp,expected);
          assert.equal(a.stage,1);assert.equal(s.bounty.active.boss,a.id);
          assert.equal(s.bosses.last,forecast);
          assert.notEqual(B.peek(s),forecast);
          forecast=B.peek(s);
        }else assert.equal(B.peek(s),forecast);
        clear(s);
        assert.equal(s.bosses.owner,null);assert.equal(B.peek(s),forecast);
        if(wave<15)launch(s);
      }
    }
  }
});

test('六种招式均先预警再命中，半血换招只触发一次，治疗不回退',()=>{
  for(const id of ids){
    const {s,a,p}=arena(id);
    cast(s);
    const warnings=cards(s);
    assert(warnings.every(m=>m.id===id&&m.state==='warn'&&m.left>=.6));
    tick(s,.3);
    assert.equal(p.hp,100);
    a.hp=Math.floor(a.maxHp/2)+1;assert(!B.phase(s,a));assert.equal(a.stage,1);
    a.hp=a.maxHp/2;assert(B.phase(s,a));assert.equal(a.stage,2);
    assert.equal(a.charge,0);assert.equal(cards(s).length,0);
    assert(s.bosses.flash>0&&!s.bosses.attack);
    const before=s.bosses.flash;
    a.hp=a.maxHp;tick(s,.1);assert.equal(a.stage,2);
    a.hp=Math.floor(a.maxHp/2)-1;assert(!B.phase(s,a));assert(s.bosses.flash<before);
    cast(s);
    until(s,()=>p.hp<100);
    assert.equal(a.stage,2);
    assert(s.bosses.owner===a.id);
  }
});

test('实弹越过半血线和击败都即时结算，不加无敌，旧技能、倒计时及实体会清空',()=>{
  for(const id of ids){
    const {s,a,p}=arena(id);cast(s);
    p.pitch=S.aimAt(s,a,'body');
    a.hp=Math.floor(a.maxHp/2)+1;
    tick(s,1/60,{fire:true});
    assert.equal(a.stage,2);assert(a.hp<=a.maxHp/2&&a.hp>0);
    assert.equal(cards(s).length,0);assert(s.bosses.flash>0);
    cast(s);a.hp=1;
    tick(s,1/60,{fire:true});
    assert.equal(a.hp,0);assert(a.dead);
    assert.equal(s.phase,'buy');assert.equal(cards(s).length,0);
    assert(!s.bosses.attack&&!s.bosses.flash&&!s.bosses.follow);
    assert.equal(s.player.kills,1);
  }
});

test('第一阶段锁定后横向离开，落地点与轨迹不随玩家转弯，电环可以起跳躲过',()=>{
  for(const id of ids) {
    const {s,p}=arena(id);
    cast(s);
    if(id==='wolf'){
      until(s,()=>cards(s).some(m=>m.state==='live'&&m.radius>3.8));
      tick(s,1/60,{jump:true});
      until(s,()=>!s.bosses.attack);
    }else{
      p.y+=2.4;
      until(s,()=>!s.bosses.attack);
    }
    assert.equal(p.hp,100,id);
  }
});

test('真实遮挡切断六种攻击，背后不再用玩家当前位置重新锁定',()=>{
  for(const id of ids){
    const {s,p}=arena(id,2);
    cast(s);
    for(let y=1;y<s.map.h-1;y++)s.map.grid[y][10]=1;
    p.x=11.21;
    until(s,()=>!s.bosses.attack);
    assert.equal(p.hp,100,id);
    tick(s,.6);assert.equal(cards(s).length,0);
  }
});

test('时停冻结蓄力、在途弹道与二阶段提示，打断蓄力后重新预警',()=>{
  for(const id of ids){
    const {s,a,p}=arena(id,2);cast(s);
    const before=JSON.stringify(s.bosses),charge=a.charge;
    s.freeze=.6;tick(s,.5);
    assert.equal(a.charge,charge);assert.equal(JSON.stringify(s.bosses),before);
    s.freeze=0;
    R.interrupt(a,.55,'ice');tick(s,.05);
    assert(!s.bosses.attack&&!a.charge);assert.equal(p.hp,100);
    cast(s);until(s,()=>!!s.bosses.attack.launched);
    const live=JSON.stringify(s.bosses);
    s.freeze=.6;tick(s,.5);
    assert.equal(JSON.stringify(s.bosses),live);
  }
});

test('铁甲犀再锁、熔炉熊三炮、寒光束横扫、电环双击、毒池扩张、五发蜂刺',()=>{
  {
    const {s,p}=arena('rhino',2);
    firstAttack(s);assert(s.bosses.follow>0);assert.equal(p.hp,75);
    p.y+=2;cast(s);assert(s.bosses.attack.follow);
    assert(cards(s)[0].ty>p.y);
    until(s,()=>!s.bosses.attack);
    assert.equal(p.hp,57);assert.equal(s.bosses.follow,0);
  }
  {
    const {s,p}=arena('bear',2);
    cast(s);assert.equal(cards(s).length,3);
    p.y+=1.65;until(s,()=>p.hp<100);
    assert.equal(p.hp,81);assert(p.debuffs.burn>0);
  }
  {
    const {s,p}=arena('owl',2);
    cast(s);assert.equal(cards(s).length,2);
    const first=cards(s)[0].ty;
    until(s,()=>s.bosses.attack.launched);
    tick(s,.52);assert(cards(s)[0].ty>first+1);
    assert.equal(p.hp,78);assert(p.debuffs.slow>0);
  }
  {
    const {s,p}=arena('wolf',2);
    cast(s);until(s,()=>s.bosses.attack.launched);
    assert.equal(cards(s).length,2);
    until(s,()=>!s.bosses.attack);assert.equal(p.hp,70);
  }
  {
    const {s,p}=arena('frog',2);
    cast(s);p.y+=1.9;
    until(s,()=>s.bosses.attack.launched);assert.equal(p.hp,100);
    until(s,()=>p.hp<100);
    assert(cards(s)[0].radius>=1.9);assert(p.debuffs.poison>0);
  }
  {
    const {s,p}=arena('queen',2);
    cast(s);assert.equal(cards(s).length,5);
    until(s,()=>s.bosses.attack.launched);
    assert(cards(s).every(m=>m.shape==='orb'));
    tick(s,.25);assert(cards(s).every(m=>m.x>5));
    until(s,()=>!s.bosses.attack);assert.equal(p.hp,77);
  }
});

test('炮塔按接触顺序拦截冲锋、光束及蜂刺，保留护甲，场地技能依旧需要走位',()=>{
  for(const [id,power] of Object.entries({rhino:25,owl:20,queen:19,bear:0,wolf:0,frog:0})){
    const {s,p,a}=arena(id);
    const t={kind:'medic',tier:1,x:8.15,y:7.5,cd:30,maxHp:100,hp:100,radius:.31,shot:0,flash:0};
    s.eng.towers=[t];p.armor=50;
    firstAttack(s);
    assert.equal(t.hp,100-power,id);
    if(power){
      assert.equal(p.hp,100);assert.equal(p.armor,50);
      assert.equal(p.debuffs.slow,0);
    }else assert(p.hp<100&&p.armor<50);
    if(id==='rhino')assert(a.x<t.x);
  }
});

test('反伤击败、主动阶段切换和玩家阵亡能中止正在结算的攻击',()=>{
  for(const id of ids){
    const {s,p,a}=arena(id,2);
    s.growth.levels.thorns=1;a.hp=1;
    cast(s);until(s,()=>a.dead);
    assert.equal(s.phase,'buy');assert.equal(cards(s).length,0);
    assert(!p.dead);assert.equal(p.kills,1);
    const stop=arena(id);
    stop.p.hp=1;firstAttack(stop.s);assert(stop.p.dead);
    assert.equal(stop.s.phase,'end');assert.equal(cards(stop.s).length,0);
  }
});
test('被墙阻断的冲锋不能穿越，损毁炮塔会按普通五秒补造规则回到队尾',()=>{
  const first=arena('rhino');
  cast(first.s);
  for(let y=1;y<first.s.map.h-1;y++)first.s.map.grid[y][7]=1;
  until(first.s,()=>!first.s.bosses.attack);
  assert(first.a.x<7-first.a.radius);assert.equal(first.p.hp,100);
  const {s,p}=arena('rhino');
  const t={kind:'gun',tier:1,x:8.15,y:7.5,cd:30,maxHp:36,hp:5,radius:.31,shot:0,flash:0};
  s.eng.towers=[t];
  firstAttack(s);
  assert.equal(p.hp,100);
  assert.equal(s.eng.towers.length,0);
  assert.deepEqual(s.eng.queue,[{kind:'gun',tier:1}]);
  assert.equal(s.eng.buildCd,5);
});

test('折光盾只能拦直击，场地技能仍可命中，二阶段切换不取消护甲结算',()=>{
  for(const id of ids){
    const {s,p,a}=arena(id);
    s.eng.levels.aegis=1;
    firstAttack(s);
    if(['owl','queen','rhino'].includes(id)){
      assert.equal(p.hp,100);assert(s.eng.aegisCd>0);
    }else{
      assert(p.hp<100);assert.equal(s.eng.aegisCd,0);
    }
    p.armor=50;p.debuffs.burn=p.debuffs.poison=0;
    a.hp=a.maxHp/2-2;assert(B.phase(s,a));assert.equal(p.armor,50);
  }
});

test('实时反伤跨过半血线后，上一阶段已经发出的弹道同时消失',()=>{
  for(const id of ids){
    const {s,a}=arena(id);a.hp=Math.floor(a.maxHp/2)+1;s.growth.levels.thorns=4;
    cast(s);until(s,()=>a.stage===2);
    assert(!s.bosses.attack);assert.equal(cards(s).length,0);
    assert.equal(a.charge,0);assert(a.hp>0);
  }
});

// 可选实战对照。仅输入移动、瞄准和射击等操作，所有交易、掉落和首领生成都使用正式逻辑。
// node tests/bosses15.test.cjs --play
if(process.argv.includes('--play'))test('六位首领在真实前五波里的四档对照',t=>{
  const {track}=require('./balance.cjs');
  function pilot(s) {
   let n=0;
   while(s.phase==='fight'&&n<1200){
     if(s.xp.choices.length){assert(S.claim(s,s.xp.choices[0].id));continue;}
     const p=s.player,w=S.weapons[p.weapon];
     const {nearest,turn,tilt,fire}=track(S,s,'head',.21,.3);
     const near=Number.isFinite(nearest);
     const input={turn,tilt,fire,aim:near&&nearest>=4&&Math.abs(turn)<.12,
        jump:n%24===0,right:nearest<4?(n%32<16 ? .25 : -.25):0,
        reload:!near&&p.ammo<w.mag*.4};
      if(!p.ammo&&!p.reserve)input.switchTo=S.slots(p).secondary;
      tick(s,.1,input);n++;
   }
   return {n,phase:s.phase};
  }
  function autoShop(s){
    const p=s.player;
    if(s.wave===1)S.buy(s,'smg');
    for(const k of ['skill','round']){
      const item=window.Market.items(s).find(o=>o.kind===k&&!o.disabled&&o.price>0);
      const pref=k==='skill'?'triple':'fuse';
      if(item)S.buy(s,item.id);
      if(s.rogue.levels[pref]&&s.rogue.equipped[k]!==pref)S.buy(s,'equip:'+pref);
    }
    if(s.wave>1&&p.reserve<100)S.buy(s,'ammo');
    if(p.armor<30)S.buy(s,'armor');
    const preferred=['gunKit','orbiter','medicKit'].slice(0,s.wave-1);
    const item=window.Market.items(s).find(o=>preferred.includes(o.id)&&!s.eng.levels[o.id]&&!o.disabled);
    if(item)S.buy(s,item.id);
    S.closeShop(s);tick(s,3,{reload:true});
  }
  function play(seed,map,level,stats){
   const s=create(seed,level,map);
   const id=B.peek(s),record=stats[id];
   record.games++;
   for(let w=1;w<=5;w++) {
     if(w===5)record.arrived++;
     const {phase,n}=pilot(s);
     if(phase!=='buy'){if(phase==='fight')record.timeout++;return;}
     if(w===5){record.pass++;record.times.push(n/10);return;}
     autoShop(s);
   }
  }
  const seeds=[1,3,6,7,8,10];
  assert.equal(new Set(seeds.map(seed=>B.peek(create(seed)))).size,6);
  for(const level of ['easy','normal','hard','impossible']){
    const stats=Object.fromEntries(ids.map(k=>[k,{games:0,arrived:0,pass:0,timeout:0,times:[]}]));
    for(const map of ['dock','town','pine','market','reef','park']){
      for(const seed of seeds)play(seed,map,level,stats);
    }
    for(const id of ids){
      assert.equal(stats[id].timeout,0,id+' '+level);
      assert.equal(stats[id].games,6);
    }
    const sum=key=>ids.reduce((total,id)=>total+stats[id][key],0);
    t.diagnostic(level+' 进入第五波 '+sum('arrived')+'/36，完成 '+sum('pass')+'/36，分项 '+JSON.stringify(stats));
  }
});

test('铁壁、炉甲和冰镜预告后才减伤，停表保留，离开技能恢复全伤',()=>{
  for(const [id,stage,percent] of [['rhino',1,30],['bear',1,25],['owl',2,20]]){
    const {s,a,p}=arena(id,stage);
    cast(s);
    assert.equal(B.guard(s,a).active,false);
    assert.equal(B.mitigate(s,a,100),100);
    until(s,()=>B.guard(s,a)?.active);
    assert.equal(B.mitigate(s,a,100),100-percent);
    assert.equal(B.mitigate(s,a,1),1);
    const left=B.guard(s,a).left,initial=a.hp;
    s.freeze=.24;
    tick(s,.1,{fire:true});
    assert.equal(B.guard(s,a).left,left);
    assert.equal(p.lastShot.id,a.id);
    assert.equal(initial-a.hp,Math.round(26*(100-percent)/100));
    assert.equal(p.lastShot.damage,initial-a.hp);
    s.clearing=true;assert.equal(B.mitigate(s,a,100),100);s.clearing=false;
    until(s,()=>!B.guard(s,a));
    assert.equal(B.mitigate(s,a,100),100);
    assert.equal(a.dead,false);
  }
  for(const id of ['owl','wolf','frog','queen']){
    const {s,a}=arena(id);
    cast(s);
    assert.equal(B.guard(s,a),null);
    until(s,()=>s.bosses.attack.launched);
    assert.equal(B.guard(s,a),null);
  }
});
test('护盾随打断和转阶撤销，无常驻减伤',()=>{
  for(const id of ['bear','rhino']){
    const {s,a}=arena(id);
    cast(s);until(s,()=>B.guard(s,a)?.active);
    if(id==='bear'){a.jammed=.1;tick(s);}
    else {a.hp=a.maxHp/2;assert(B.phase(s,a));}
    assert.equal(B.guard(s,a),null);
    assert.equal(B.mitigate(s,a,200),200);
  }
});

test('新增六种交替技能有独立预警、真实伤害、冻结和可躲避轨迹，二阶段强化',()=>{
  const shape={rhino:'ring',bear:'ring',owl:'disc',wolf:'line',frog:'line',queen:'disc'};
  for(const id of ids)for(const stage of [1,2])for(const dodge of [false,true]){
    const {s,p,a}=arena(id,stage);s.bosses.cycle=1;
    cast(s);
    const b=s.bosses;
    assert(b.attack.alt);assert(b.marks.every(m=>m.alt&&m.state==='warn'&&m.shape===shape[id]));
    assert(!B.guard(s,a));
    const state=JSON.stringify(b.marks);
    s.freeze=.25;tick(s,.25);assert.equal(JSON.stringify(b.marks),state);
    if(dodge&&shape[id]!=='ring')p.y+=id==='frog'?.59:4; // 毒针瞄准线之间的空隙
    until(s,()=>b.attack&&b.attack.launched);
    assert(b.marks.every(m=>m.alt));
    if(stage===2)assert.equal(b.marks.length,({rhino:2,bear:2,owl:5,wolf:1,frog:7,queen:5})[id]);
    if(dodge&&shape[id]==='ring'){
      let time=0;
      while(b.attack&&(time+=1/60)<6){
        const jump=b.marks.some(m=>m.state==='live'&&m.radius>3.4&&m.radius<4.4);
        tick(s,1/60,{jump});
      }
    }else until(s,()=>!b.attack,5);
    assert(!b.attack);
    assert.equal(p.hp===p.maxHp,dodge,id+' stage '+stage+' dodge '+dodge);
    if(!dodge&&id==='frog')assert(p.hp<90);
    if(id==='wolf'&&stage===2){
      assert(b.follow>0);
      cast(s);assert(b.attack.alt&&b.attack.follow);
    }
  }
});
test('每位首领正常轮换动作，二阶段重新起手，旧技能消失',()=>{
  for(const id of ids){
    const {s,p,a}=arena(id);p.hp=p.maxHp=400;
    firstAttack(s);assert.equal(s.bosses.cycle,1);
    cast(s);assert(s.bosses.attack.alt);
    a.hp=a.maxHp*.5;assert(B.phase(s,a));assert.equal(cards(s).length,0);
    cast(s);assert(!s.bosses.attack.alt);
  }
});
