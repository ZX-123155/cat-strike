'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for (const name of ['bosses','rogue','treasures','evolution'])
  require('../game/'+name+'.js');
const {Evolution:E,Rogue:R,Bosses:B,Treasures:T}=window;
// 临时火箭筒在 paths17.test.cjs 通过实际弹体爆炸独立验证。
const regular=Object.keys(E.recipes).filter(id=>id!=='rocket');
const api={
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  angle:(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),
  visible:(m,a,b)=>!m.blocked.some(([x,y])=>a===x && b===y || a===y && b===x),
  slow:R.slow, sound(){},
  arc(s,kind,a,b){ s.lines.push([kind,a,b]); },
  boom(s,a,radius){ s.blasts.push([a.id,radius]); },
  hit(s,a,n){
    assert(a.hp>0 && !a.dead && a.team!==s.player.team && Number.isInteger(n) && n>0);
    s.hits.push([a.id,n]);
    a.hp=Math.max(0,a.hp-n);
    a.dead=!a.hp;
  }
};
const unit=(id,x,y=0,hp=2000)=>({id,x,y,hp,maxHp:hp,dead:false,kind:'grunt',team:1});
function game(mode='survival'){
  const s={mode,phase:'fight',time:0,wave:1,seed:982,actors:[],effects:[],hits:[],lines:[],blasts:[],
    map:{blocked:[]},player:{...unit(0,0),team:0,owned:['knife','pistol'],weapon:'pistol',a:0}};
  R.init(s); T.init(s); E.init(s); E.begin(s);
  return s;
}
function grant(s,id,missing){
  const row=E.recipes[id], p=s.player;
  if (missing==='weapon') p.owned=p.owned.filter(w=>w!==id);
  else if (!p.owned.includes(id)) p.owned.push(id);
  s.rogue.levels[row.skill]=Number(missing!=='skill');
  s.rogue.levels[row.round]=Number(missing!=='round');
  s.treasures.levels[row.relic]=Number(missing!=='relic');
}
function evolved(id,...actors){
  const s=game();
  grant(s,id);
  assert.deepEqual(E.sync(s,api),[id]);
  s.player.weapon=id;
  s.actors=actors;
  return s;
}
function shoot(s,a,n=26){
  s.player.lastShot={weapon:s.player.weapon,id:a?a.id:null,damage:a?n:0};
  if (a) E.hit(s,a,n,api);
  E.fire(s,!!a,api);
}
function step(s,frames=1){
  for(let i=0;i<frames;i++){
    s.time+=1/60;
    E.tick(s,1/60,api);
  }
}

test('十份唯一配方完整覆盖常驻武器，每种遗物都有初始、副武器或冲锋枪方案',()=>{
  const rows=regular.map(id=>E.recipes[id]);
  const early=['knife','pistol','sheriff','frenzy','shorty','smg'];
  const ids=early.concat('rifle','mg','hmg','sniper');
  assert.deepEqual(regular.slice().sort(),ids.sort());
  assert.equal(new Set(rows.map(r=>r.name)).size,10);
  assert.equal(E.recipes.pistol.relic,'queen');
  assert.deepEqual(new Set(early.map(id=>E.recipes[id].relic)),new Set(B.ids));
  for(const id of regular){
    const r=E.recipes[id];
    assert.equal(id,r.id);
    assert.equal(R.info(r.skill).kind,'skill');
    assert.equal(R.info(r.round).kind,'round');
    assert(B.ids.includes(r.relic) && T.name(r.relic) && r.detail.includes('首领'));
    assert.match(r.color,/^#[0-9a-f]{6}$/i);
  }
});
test('每份默认配方逐项缺失均未到终阶，前两阶可实战，所有权与材料等级保持原样',()=>{
  for (const id of regular) for (const slot of ['weapon','skill','round','relic']) {
    const s=game(), a=unit(1,2);
    s.actors=[a];
    s.player.weapon=id;
    grant(s,id,slot);
    assert.deepEqual(E.sync(s,api),[],id+slot);
    for(let i=0;i<10;i++) shoot(s,a);
    step(s,90);
    assert.equal(E.stage(s,id),{weapon:0,skill:1,round:1,relic:2}[slot]);
    if(slot==='weapon')assert.deepEqual(s.hits,[]);
    else assert(s.hits.length>0,id+' '+slot);
    assert.equal(E.has(s,id),false);
    grant(s,id);
    s.phase='buy';
    s.player.weapon='rocket';
    const before=structuredClone([s.player,s.rogue,s.treasures,s.seed]);
    assert.deepEqual(E.sync(s,api),[id]);
    assert(E.has(s,id));
    assert.deepEqual(E.sync(s,api),[]);
    assert.deepEqual([s.player,s.rogue,s.treasures,s.seed],before);
  }
});
test('同一遗物支持多件，切枪跨波保留，重开清空，临时武器不走常规扳机入口',()=>{
  const s=game(),a=unit(1,3);
  s.actors=[a];
  for (const id of regular) grant(s,id);
  s.player.owned.push('rocket');
  assert.deepEqual(E.sync(s,api),regular);
  for(const id of ['rocket','launcher','claw','blade','toString','__proto__']){
    assert.equal(E.has(s,id),false);
    s.player.weapon=id;
    shoot(s,a);
  }
  assert.deepEqual(s.hits,[]);
  s.player.weapon='sniper'; shoot(s,a);
  assert.equal(s.evolution.run.pending.length,1);
  E.end(s); s.wave++; E.begin(s); step(s,45);
  assert.deepEqual(s.hits,[]);
  E.init(s);
  assert(regular.every(id=>E.has(s,id)));
  assert.deepEqual(E.sync(s,api),[]);
  assert.deepEqual(game().evolution.owned,{});
});
test('非生存、非战斗、倒计时与阵亡拦截，时停中玩家的延迟追击正常',()=>{
  for (const mode of ['bio','bomb']){
    const s=game(mode);
    assert(!s.evolution);
    shoot(s,unit(1,2)); step(s);
    assert(!E.has(s,'pistol'));
    assert.deepEqual(E.sync(s,api),[]);
    E.end(s);
  }
  for (const change of [s=>s.phase='buy',s=>s.phase='countdown',s=>s.countdown=1,s=>s.player.dead=true,
    s=>s.player.hp=0,s=>s.mode='bomb',s=>s.wave++]){
    const a=unit(1,2),s=evolved('sniper',a);
    shoot(s,a);
    change(s);
    shoot(s,a); step(s,60);
    assert.equal(s.evolution.run.pending.length,1);
    assert.equal(s.evolution.run.pending[0].delay,.35);
    assert.deepEqual(s.hits,[]);
  }
  const a=unit(1,2),s=evolved('sniper',a);
  s.freeze=5; shoot(s,a); step(s,21);
  assert.deepEqual(s.hits,[[1,1200]]);
});
test('击杀首领的实弹、后续弹丸与扳机回调不会补发刚获得的技能',()=>{
  for (const id of regular){
    const a=unit(1,2),s=game();
    s.actors=[a];
    s.player.weapon=id;
    s.player.lastShot={weapon:id,id:a.id};
    grant(s,id);
    assert.deepEqual(E.sync(s,api),[id]);
    E.hit(s,a,80,api); E.fire(s,true,api); step(s,90);
    assert.deepEqual(s.hits,[],id);
    assert.equal(s.evolution.run.hit,null);
    assert.equal(s.evolution.run.bees,0);
  }
});
test('蜂后双刺按近邻分击，独敌和首领集火，拒绝伪目标、友军、无伤及遮挡',()=>{
  const a=unit(1,2),b=unit(2,2,1),c=unit(3,4),d={...unit(4,2,.2),team:0};
  const s=evolved('pistol',a,b,c,d);
  s.map.blocked=[[a,b]];
  shoot(s,d); shoot(s,{...a}); shoot(s,a,0); shoot(s);
  s.map.blocked.push([s.player,a]);
  shoot(s,a);
  assert.deepEqual(s.hits,[]);
  s.map.blocked.pop();
  shoot(s,a); E.hit(s,b,70,api); E.fire(s,true,api);
  assert.deepEqual(s.hits,[[1,45],[3,45]]);
  a.kind='boss'; shoot(s,a);
  assert.deepEqual(s.hits.at(-1),[1,135]);
  a.dead=true; a.hp=0; shoot(s,a);
  assert.deepEqual(s.hits.at(-1),[3,90]);
});
test('赤角裁决先拆盾，按损失追加伤害且对大血量首领限幅',()=>{
  const a={...unit(1,3),shield:95,hp:1500}, s=evolved('sheriff',a);
  shoot(s,a);
  assert.deepEqual(s.hits,[[1,235]]);
  assert.equal(a.shield,0);
  a.maxHp=100000; a.kind='boss'; shoot(s,a);
  assert.deepEqual(s.hits.at(-1),[1,1065]);
});
test('熔炉双吼以任一弹丸命中为准，整枪一次，近区翻倍，遮挡与扇角有效',()=>{
  const a=unit(1,2),b=unit(2,4,1),d=unit(4,3);
  const s=evolved('shorty',a,b,unit(3,2,2),d,unit(5,-1),unit(6,5.51));
  s.map.blocked=[[s.player,d]];
  shoot(s);
  assert.deepEqual(s.hits,[]);
  s.player.lastShot={weapon:'shorty',hits:2};
  for(let i=0;i<15;i++) E.hit(s,i%2?a:b,30,api);
  assert.deepEqual(s.hits,[]);
  E.fire(s,true,api); E.fire(s,true,api);
  assert.deepEqual(s.hits,[[1,660],[2,330]]);
  assert.equal(s.effects.filter(e=>e.type==='flame').length,3);
});
test('雷牙幻影要求限时同目标连中，未命中与换目标会打断，追击重新检查视线',()=>{
  const a=unit(1,3),b=unit(2,4),s=evolved('frenzy',a,b);
  shoot(s,a); shoot(s); shoot(s,a); shoot(s,b); step(s,49);
  shoot(s,b); step(s,15);
  assert.deepEqual(s.hits,[]);
  shoot(s,b); step(s,7);
  assert.deepEqual(s.hits,[]);
  step(s);
  assert.deepEqual(s.hits,[[2,140]]);
  s.map.blocked=[[s.player,b]]; step(s,7);
  assert.equal(s.hits.length,1);
  s.map.blocked=[]; shoot(s,a); shoot(s,a); step(s,15);
  assert.deepEqual(s.hits.slice(1),[[1,140],[1,140]]);
});
test('毒沼喷泉停在原地，五跳后消散，毒泉只保留最新两处',()=>{
  const a=unit(1,3),b=unit(2,4),c=unit(3,5),s=evolved('smg',a,b,c);
  s.map.blocked=[[s.player,c]];
  for(let i=0;i<3;i++) shoot(s,a);
  assert.deepEqual(s.hits,[]);
  shoot(s,a);
  assert.deepEqual(s.hits,[[1,70],[2,70]]);
  a.x=10; step(s,17); assert.equal(s.hits.length,2);
  step(s,55); assert.deepEqual(s.hits.slice(2),Array(4).fill([2,70]));
  assert.equal(s.evolution.run.pools.length,0);
  for(let x=1;x<=3;x++) { a.x=x; for(let i=0;i<4;i++) shoot(s,a); }
  assert.deepEqual(s.evolution.run.pools.map(p=>p.x),[2,3]);
});
test('霜翎月刃挥空仍能发出，朝向固定，跟随波前逐个命中且同敌不重伤',()=>{
  const a=unit(1,1),b={...unit(2,4),kind:'boss'},c=unit(3,2),d=unit(4,1,2);
  const s=evolved('knife',a,b,c,d,unit(5,4.55),unit(6,-1));
  s.map.blocked=[[s.player,c]];
  shoot(s);
  assert.deepEqual(s.hits,[[1,260]]);
  assert.equal(a.chill.strength,.5);
  a.x=3; s.player.a=Math.PI;
  step(s,9);
  assert.equal(s.hits.length,1);
  step(s,4);
  assert.deepEqual(s.hits,[[1,260],[2,390]]);
  assert.equal(b.chill.strength,.25);
  assert.equal(s.evolution.run.waves.length,0);
});
test('破阵战矛沿真实命中方向贯穿后排，不影响两旁、前排、远敌和掩体后目标',()=>{
  const a=unit(1,0,3),b=unit(2,.54,5),c=unit(3,0,12),d=unit(4,0,6);
  const s=evolved('rifle',a,b,c,d,unit(5,.57,5),unit(6,0,12.02),unit(7,0,2));
  s.map.blocked=[[a,d]];
  shoot(s,a);
  assert.deepEqual(s.hits,[[1,80],[2,130],[3,130]]);
});
test('蜂巢机群按实际射击计数，六次落空也放飞，三次追击独立选择高生命敌人',()=>{
  const a=unit(1,3,0,265),b=unit(2,4,0,250),c=unit(3,6);
  const s=evolved('mg',a,b,c,unit(4,10.2));
  s.map.blocked=[[s.player,c]];
  for(let i=0;i<5;i++){ shoot(s); E.fire(s,false,api); }
  assert.deepEqual(s.hits,[]);
  shoot(s);
  assert.deepEqual(s.hits,[[1,180]]);
  step(s,15);
  assert.deepEqual(s.hits,[[1,180],[2,180],[1,180]]);
});
test('熔心重炮八连中升至满温并爆炸，落空与超时重置',()=>{
  const a=unit(1,3),b=unit(2,5),c=unit(3,4),s=evolved('hmg',a,b,c,unit(4,6));
  s.map.blocked=[[a,c]];
  for(let i=0;i<8;i++){shoot(s,a);step(s,6);}
  assert.deepEqual(s.hits,[[1,15],[1,30],[1,45],[1,60],[1,75],[1,90],[1,105],[1,120],[1,350],[2,350]]);
  assert.deepEqual(s.blasts,[[1,2.6]]);
  shoot(s,a); shoot(s); shoot(s,a); step(s,19); shoot(s,a);
  assert.deepEqual(s.hits.slice(-3),[[1,120],[1,15],[1,15]]);
});
test('极光天镜定点预警，0.35秒后十字爆发，敌人可以离开中心或绕到墙后',()=>{
  const a=unit(1,4),b=unit(2,4,1.5),c=unit(3,7),d=unit(4,5),e=unit(5,4,-3);
  const s=evolved('sniper',a,b,c,d,e,unit(6,6,2),unit(7,8.51));
  s.map.blocked=[[s.player,e]];
  shoot(s,a); a.y=5; step(s,20);
  assert.deepEqual(s.hits,[]);
  step(s);
  assert.deepEqual(s.hits,[[2,600],[3,600],[4,1200]]);
  assert.equal(s.lines.length,4);
});
