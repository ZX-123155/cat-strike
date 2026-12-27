// 空间筛选必须与遍历所有角色完全同序。比对代码只装入测试进程。
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{resolve}=require('node:path'),{compileFunction}=require('node:vm');
function load(){
  const game={};
  for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
    const path=resolve(__dirname,'../game',name+'.js');
    let src=readFileSync(path,'utf8');
    if(name==='sim'){
      assert(src.includes('if (!stopped) separate(s, dt);'));
      src=src.replace('if (!stopped) separate(s, dt);',
        'if (!stopped) (s.naive ? separateAll : separate)(s, dt);')
        .replace('const Sim = window.Sim = {','const Sim = window.Sim = { separate, separateAll,');
    }
    compileFunction(src,['window'],{filename:path})(game);
  }
  return game.Sim;
}
const S=load();
test('九格碰撞与全量逐对一致，覆盖第 31 位、跨格移动、墙角、蓄力和死亡空位',()=>{
  let seed=86123;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(const n of [49,63,64,65,104,192,374,72]){
    const s=S.create('survival','school',5,'attack',n,'impossible');
    const base=Array.from({length:n},(_,i)=>{
      const edge=i%4===1;
      return {x:edge?1.55+rand()*.4:2.5+(rand()-.5)*.003+(i%3)*1.25,
        y:15+(i%5)*1.25+(rand()-.5)*.012,
        id:i,team:+!!i,dead:i>0&&i%11===0,kind:i%7===0?'runner':i%5===0?'bomber':'grunt',
        radius:i%9===0?.33:.18,charge:i%10===0?.31:0};
    });
    const fast={...s,operator:3,units:base},all={...s,operator:3,units:structuredClone(base)};
    for(let i=0;i<24;i++){
      S.separate(fast,1/60);S.separateAll(all,1/60);
      assert.deepEqual(fast.units,all.units,'第 '+i+' 帧 / '+n+' 人');
    }
  }
});
test('第 40 波带闪电链、爆炸持续射击，逐帧核对全部敌人站位、伤害、击杀和随机数',()=>{
  function create(naive){
    const s=S.create('survival','dock',5,'attack',13,'impossible');
    s.naive=naive;s.wave=39;s.arrivals.length=0;
    S.step(s,{},1/60);assert(S.closeShop(s));S.step(s,{},3);
    Object.assign(s.player,{hp:1e7,maxHp:1e7,weapon:'mg'});
    s.player.owned.push('mg');s.player.slots.primary='mg';s.player.stock.mg={ammo:1500,reserve:1500};
    Object.assign(s.growth.levels,{haste:10,chain:10,blast:10,burn:5});
    return s;
  }
  const fast=create(false),all=create(true);
  function snapshot(s){
    return [s.units.map(a=>[a.id,a.x,a.y,a.a,a.hp,a.dead,a.cd]),s.player.kills,s.player.money,s.player.lastShot,
      s.effects,s.shotSeed,s.critSeed,s.dropSeed,s.seed];
  }
  let shots=0,links=0,blasts=0;
  for(let i=0;i<420;i++){
    const p=fast.player,turn=S.target(fast)?0:.046;
    const input={turn,right:.42*Math.sin(i*.035),fire:true};
    const prior=p.lastShot;
    for(const s of [fast,all])S.step(s,input,1/60);
    if(p.lastShot!==prior)shots++;
    if(fast.effects.some(e=>e.kind==='chain'))links++;
    if(fast.effects.some(e=>e.kind==='blast'))blasts++;
    assert.deepEqual(snapshot(fast),snapshot(all),'实战第 '+i+' 帧');
  }
  assert.equal(fast.actors.length,104);
  assert(shots>100&&links>0&&blasts>0,JSON.stringify({shots,links,blasts}));
});
