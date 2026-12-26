// 标准化交火对照。在无障碍靶道中，双方使用正式弹道与 AI。
// 只控制靶道、出生位置和购买预算，不改命中概率、伤害、装甲和武器参数。
'use strict';
const {readFileSync}=require('node:fs'),{resolve}=require('node:path');
const {compileFunction}=require('node:vm');
const assert=require('node:assert/strict');
const tiers=['easy','normal','hard','impossible'];
function load(where) {
  const game={};
  for(const file of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
    const name=resolve(__dirname,'..',where||'game',file+'.js');
    compileFunction(readFileSync(name,'utf8'),['window'],{filename:name})(game);
  }
  return game.Sim;
}
function line(S,difficulty,seed,weapon='mg',distance=7,size=5,side='attack'){
  const s=S.create('bomb','mill',size,side,seed,difficulty);
  // 正常结算首回合，第二回合对手 25 甲，玩家满甲。
  S.step(s,{},10);
  s.actors.forEach(a=>{if(a.team===1)a.dead=true;});
  S.step(s,{},1/60);
  S.step(s,{},4);
  assert.equal(s.phase,'buy');
  const p=s.player;
  p.money=9000;
  S.buy(s,weapon);S.buy(s,'armor');
  assert.equal(p.weapon,weapon);
  S.step(s,{},10);
  const map=s.map,a=s.actors.find(b=>b.team!==p.team);
  s.map={...map,grid:map.grid.map((row,y)=>row.map((v,x)=>+(x===0||y===0||x===map.w-1||y===map.h-1))),
    sites:map.sites.map(point=>({...point}))};
  for(const b of s.actors)b.dead=b!==a;
  Object.assign(p,{x:5.5,y:10.5,a:0,pitch:0});
  Object.assign(a,{x:5.5+distance,y:10.5,a:Math.PI,think:0,cd:0,site:s.route});
  Object.assign(s.map.sites[s.route],{x:a.x,y:a.y});
  assert.equal(a.armor,25);assert.equal(p.armor,50);
  return {s,p,a};
}
// 四种动作分别模拟完全静止、持续扫射但只手动修正一部分后坐偏移、跟枪扫射、瞄头单点。
function duel(S,difficulty,seed,style='still',distance=7){
  const firing=style!=='still',oneTap=style==='head';
  const {s,a,p}=line(S,difficulty,seed,oneTap?'rifle':style==='heavy'?'hmg':'mg',distance);
  let delay=-1,start=s.time,round=0,aim=null,shots=0,head=0;
  const cadence=style==='head'?10:style==='track'?6:15;
  while(!a.dead&&!p.dead&&s.phase==='fight'&&round<1200){
    const input={};
    if(firing&&round>=16){
      const k=round-16;
      if(k%cadence===0){
        const yaw=Math.atan2(a.y-p.y,a.x-p.x);
        const pitch=S.aimAt(s,a,oneTap?'head':'body');
        aim={turn:yaw-p.a,tilt:pitch-p.pitch};
        Object.assign(input,aim);
      }
      input.aim=oneTap||style==='track';
      input.fire=!oneTap||k%cadence===0;
    }
    let fired=p.ammo;
    S.step(s,input,1/60);
    if(fired>p.ammo){shots++;if(p.lastShot&&p.lastShot.zone==='head')head++;}
    if(delay<0&&a.roundsFired)delay=s.time-start;
    round++;
  }
  return {won:a.dead,dead:p.dead,duration:+(s.time-start).toFixed(3),remaining:p.hp+p.armor,enemy:a.hp+a.armor,
    shots,head,bot:a.roundsFired,first:+delay.toFixed(3),hits:p.hurtAt>start};
}
function summarize(list){
  const sorted=list.map(r=>r.duration).sort((a,b)=>a-b);
  const avg=k=>+(list.reduce((v,r)=>v+Number(r[k]),0)/list.length).toFixed(3);
  return {n:list.length,won:avg('won'),threat:avg('hits'),median:sorted[Math.floor(list.length/2)],botShots:avg('bot'),
    first:avg('first'),hp:avg('remaining')};
}
function compare(S,n=80){
  const result={};
  for(const tier of tiers){
    for(const style of ['still','spray','heavy','track','head']){
      result[tier+' '+style]=summarize(Array.from({length:n},(_,i)=>duel(S,tier,199+i,style,6+i%4)));
    }
  }
  return result;
}
module.exports={load,duel,compare,line,tiers};
if(require.main===module)console.table(compare(load(process.argv[2]),Number(process.argv[3])||80));
