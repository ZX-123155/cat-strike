// node tests/ai18.cjs [--before] [--duels] [--bio] [--shots] [--armor] [--n=16]
// 靶场不会改变武器威力或命中函数。生化用自然抽签开局，单列人类开局，玩家按 10 Hz 瞄准。
'use strict';
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {execFileSync} = require('node:child_process');
const {compileFunction} = require('node:vm');
const {track} = require('./balance.cjs');
const {load, line, compare, tiers} = require('./pressure17.cjs');
const {arena} = require('./squad13.cjs');
const baseline = '174893f30a6f92fbce11f027f5c481d90a8ec3b0';
const avg = (list,key) => +((list.reduce((s,item)=>s+Number(item[key]),0)/list.length).toFixed(3));
const root = resolve(__dirname,'..');

function before() {
  const game = {};
  for(const name of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']) {
    const path = 'game/'+name+'.js';
    const body = execFileSync('git',['-c','safe.directory='+root.replaceAll('\\','/'),'show',baseline+':'+path],
      {cwd:root,encoding:'utf8'});
    compileFunction(body,['window'],{filename:path})(game);
  }
  return game.Sim;
}

// 单射手连续攻击 6 秒，射手保持 AI 行动自由。大血池仅用来避免死亡中断观测。
function sample(S,mode,level,n,strafe=false) {
  let shots=0,hits=0,head=0;
  for(let i=0;i<n;i++){
    const {s,p,a}=mode==='bomb'?line(S,level,i+199,'mg',6+i%4):arena(S,mode,1,level);
    s.seed = Math.imul(i+1244,1597334677)>>>0;
    Object.assign(p,{hp:1e5,maxHp:1e5,armor:0});
    if(mode!=='bomb')p.x=a.x+6+i%2;
    for(let k=0;k<360;k++){
      const before=p.hp, buff=s.buff;
      S.step(s,strafe?{right:Math.abs(k%120-60)>30?1:-1}:{},1/60);
      if(before===p.hp)continue;
      hits++;
      const base=level==='hard'||level==='impossible'?22:15;
      const protection=p.protectedUntil-s.time>1e-8?.35:1;
      const lethal=mode==='bomb'?50:base*buff*protection*(level==='impossible'?1.32:1)*1.32;
      if(mode!=='survival'&&before-p.hp>=lethal)head++;
    }
    shots+=a.roundsFired;
    assert.equal(s.phase,'fight');
  }
  return {mode,level,strafe,n,shots,hits,accuracy:+(hits/shots).toFixed(3),headPerShot:+(head/shots).toFixed(3)};
}

function humanInput(S,s,i,hero) {
  const p=s.player;
  if(p.dead)return {};
  if(s.canHero && hero)assert.ok(S.awaken(s,hero));
  const {nearest,turn,tilt,fire}=track(S,s);
  const visible=Number.isFinite(nearest),facing=visible && Math.abs(turn)<.15;
  if(p.team===2)return {turn,tilt,fire,forward:facing&&nearest>.6?1:0};
  const w=S.weapons[p.weapon];
  const input={turn,tilt,fire,aim:!!w.mag&&facing&&nearest>4,forward:facing&&nearest<3?-.6:0,
    right:visible?(i%28<14?.4:-.4):0,reload:!visible&&p.ammo<.4*w.mag};
  if(w.mag&&!p.ammo&&!p.reserve)input.switchTo=p.owned.find(id=>p.stock[id].ammo||p.stock[id].reserve)||'knife';
  return input;
}
const maps=['dock','town','pine','market','reef','park'];
function bioRound(S,map,level,seed,hero,armor=false) {
  const s=S.create('bio',map,5,'attack',seed,level);
  S.buy(s,'rifle');
  if(armor)S.buy(s,'armor');
  S.step(s,{},10);
  if(s.player.team)return null;
  const p=s.player,first=s.time;
  let awakened=false,respawns=0,maxQuiet=0,last=0;
  const dead=s.units.map(()=>false);
  for(let i=0;s.phase==='fight'&&i<4000;i++){
    const input=humanInput(S,s,i,hero);
    awakened ||= s.canHero || p.kind==='hero';
    S.step(s,input,.1);
    const elapsed=s.time-first;
    s.units.forEach((a,id)=>{
      if(dead[id]&&!a.dead)respawns++;
      dead[id]=a.dead;
      if(a.shot||a.flash)last=elapsed;
    });
    maxQuiet=Math.max(maxQuiet,elapsed-last);
  }
  assert.equal(s.phase,'between');
  return {level,map,seed,hero,human:s.winningTeam===0,held:p.team===0,awakened,
    elapsed:s.time-first,respawns,quiet:maxQuiet>20};
}
function natural(S,level,n,hero,armor=false) {
  const rows=[];
  for(const map of maps){
    let got=0;
    for(let i=0;got<n;i++){
      assert.ok(i<12*n+12);
      const row=bioRound(S,map,level,Math.imul(i+1244,1597334677)>>>0,hero,armor);
      if(row){rows.push(row);got++;}
    }
  }
  return {level,hero,armor,n:rows.length,human:avg(rows,'human'),held:avg(rows,'held'),
    awakened:avg(rows,'awakened'),elapsed:avg(rows,'elapsed'),respawns:avg(rows,'respawns'),quiet:avg(rows,'quiet')};
}
module.exports={sample,natural,bioRound};
if(require.main===module){
  const args=process.argv.slice(2);
  const has=arg=>args.includes('--'+arg);
  const n=Number(args.find(v=>v.startsWith('--n='))?.slice(4)||0);
  const S=has('before')?before():load();
  console.log(has('before')?baseline:'working tree');
  if(has('duels'))console.table(compare(S,n||96));
  if(has('shots')||!has('duels')&&!has('bio')){
    for(const mode of ['survival','bomb','bio'])console.table(tiers.flatMap(level=>[false,true].map(x=>sample(S,mode,level,n||96,x))));
  }
  if(has('bio'))for(const hero of ['launcher','blade']){
    for(const level of tiers)console.log(JSON.stringify(natural(S,level,n||16,hero,has('armor'))));
  }
}
