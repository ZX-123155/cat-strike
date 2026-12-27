// 让玩家在两批预警之间横跨全图，迫使下一批敌人重新选择出生格，量化最坏情况。
// node tests/pressure20.cjs [game] [重复次数]。只测真实模拟步，不以各台设备的毫秒差异决定测试成败。
'use strict';
const {readFileSync}=require('node:fs'),{compileFunction}=require('node:vm');
const {resolve}=require('node:path'),assert=require('node:assert/strict');
const base=resolve(__dirname,'..',process.argv[2]||'game'),repeat=Number(process.argv[3]||3),game={};
for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']){
  compileFunction(readFileSync(resolve(base,name+'.js'),'utf8'),['window'])(game);
}
const S=game.Sim;
function trial(map,wave){
  const s=S.create('survival',map,5,'attack',13,'impossible');
  Object.assign(s.player,s.cells[0],{hp:1e9,maxHp:1e9});
  s.arrivals.length=0;S.step(s,{},1/60);s.wave=wave-1;assert(S.closeShop(s));
  S.step(s,{},3-1/60);
  const frames=[],landings=[];
  let shown=0;
  for(let i=0;i<=222;i++){
    if(i===107)Object.assign(s.player,s.cells.at(-1));
    const start=performance.now();S.step(s,{},1/60);const time=performance.now()-start;
    const next=s.actors.length+s.arrivals.filter(a=>a.warning).length;
    if(next>shown&&i>=107)landings.push(time);
    shown=next;frames.push(time);
  }
  assert.equal(s.wave,wave);assert.equal(s.actors.length,S.roster(wave,'impossible').length);
  assert(landings.length>0);assert.equal(s.arrivals.length,0);
  assert(s.actors.every(a=>Number.isFinite(a.x+a.y)&&!s.map.grid[a.y|0][a.x|0]));
  return {count:s.actors.length,frames,second:Math.max(...landings)};
}
function pct(arr,p){return +arr.slice().sort((a,b)=>a-b)[Math.floor(p*(arr.length-1))].toFixed(2);}
trial('dock',40);
for(const wave of [40,60,100])for(const map of ['dock','school','tower']){
  const trials=Array.from({length:repeat},()=>trial(map,wave)),frames=trials.flatMap(r=>r.frames);
  const batch=trials.map(r=>r.second);
  console.log(JSON.stringify({map,wave,actors:trials[0].count,repeat,second:pct(batch,.5),maxBatch:pct(batch,1),
    med:pct(frames,.5),p95:pct(frames,.95),max:pct(frames,1)}));
}
