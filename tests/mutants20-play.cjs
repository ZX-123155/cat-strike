// 首回合自然抽签。玩家为人类时，按 10 Hz 移位、瞄准、射击和选择觉醒。
// node tests/mutants20-play.cjs [每图局数] [难度，逗号分隔] [地图，逗号分隔]
'use strict';
const assert=require('node:assert/strict');
const {load}=require('./pressure17.cjs');
const Sim=load();
const count=Number(process.argv[2]||4);
const levels=(process.argv[3]||'normal').split(',');
const maps=(process.argv[4]||('dock,town,pine,market,reef,park'+(Sim.foot?',school,tower':''))).split(',');
assert(Number.isInteger(count)&&count>0);
// 使用战斗本身的三维遮挡与身体中心，俯仰和水平转动都有限速。
function track(s){
  const p=s.player, pitch=Math.atan(p.pitch);
  const clamp=(x,limit)=>Math.max(-limit,Math.min(limit,x));
  let nearest=Infinity, turn=.145, angle=0;
  for(const a of s.actors){
    if(a.dead||a.team===p.team)continue;
    const dx=a.x-p.x, dy=a.y-p.y, d=Math.hypot(dx,dy);
    const delta=Math.atan2(dy,dx)-p.a, yaw=Math.atan2(Math.sin(delta),Math.cos(delta));
    if(Math.abs(yaw)>.75||d>=nearest||!Sim.visible(s.map,p,a))continue;
    const aim=Math.atan(Sim.aimAt(s,a,'body'));
    if(Math.abs(aim-pitch)>.36+Math.atan(.3/d))continue;
    nearest=d;turn=clamp(yaw,.225);angle=aim;
  }
  return {nearest,turn,tilt:Math.tan(pitch+clamp(angle-pitch,.14))-p.pitch,fire:!!Sim.target(s)};
}
function input(s,tick,weapon){
  const p=s.player;
  if (p.dead) return {};
  if (s.canHero) assert(Sim.awaken(s,weapon));
  const {nearest,turn,tilt,fire}=track(s);
  const seen=Number.isFinite(nearest), ahead=seen&&Math.abs(turn)<.15;
  if (p.team) return {turn,tilt,fire,hero:seen&&nearest<7,forward:ahead&&nearest>.6?1:0};
  const w=Sim.weapons[p.weapon];
  const cmd={turn,tilt,fire,aim:!!w.mag&&ahead&&nearest>4,forward:ahead&&nearest<3?-.6:0,
    right:seen?(tick%28<14?.4:-.4):0,reload:!seen&&p.ammo<.4*w.mag};
  if(w.mag&&!p.ammo&&!p.reserve)cmd.switchTo=p.owned.find(id=>p.stock[id].ammo||p.stock[id].reserve)||'knife';
  return cmd;
}
function trial(map,size,level,i,weapon){
  // 对规则间隔的种子再混合一次，避免一小批样本总抽中相邻座位。
  const value=Math.imul(1244+i,1597334677)>>>0, seed=(value^(value>>>16))>>>0;
  const s=Sim.create('bio',map,size,'attack',seed,level);
  Sim.buy(s,'rifle');Sim.buy(s,'armor');
  Sim.step(s,{},10);
  assert.equal(s.alive[1],Sim.bioRooms[size]);
  if (s.player.team) return null;
  const first=s.time, shots=new Map();
  let sprint=0,guard=0,awake=false,revives=0,quiet=0,last=0;
  const dead=s.units.map(()=>false);
  for(let k=0;k<1830&&s.phase==='fight';k++){
    awake=awake||s.canHero;
    Sim.step(s,input(s,k,weapon),.1);
    const elapsed=s.time-first;
    for(const [id,a] of s.units.entries()){
      if(dead[id]&&!a.dead)revives++;
      dead[id]=a.dead;
      if(a.shot||a.flash)last=elapsed;
      const m=a.mutation;
      if(id>0&&m&&m.until>0&&shots.get(id)!==m.readyAt){
        shots.set(id,m.readyAt);
        if(m.id==='sprint')sprint++;
        else guard++;
      }
    }
    quiet=Math.max(quiet,elapsed-last);
  }
  assert.equal(s.phase,'between');
  return {map,seed,size,level,weapon,human:s.winningTeam===0,held:!s.player.team,awake,
    seconds:s.time-first,sprint,guard,revives,quiet:quiet>=20};
}
for(const level of levels)for(const size of [7,12,18]){
  assert(Object.hasOwn(Sim.rules,level));
  const rows=[];
  for(const map of maps){
    let n=0;
    for(let i=0;n<count;i++){
      assert(i<count*10+5);
      const row=trial(map,size,level,i,n%2?'blade':'launcher');
      if(row){rows.push(row);n++;}
    }
  }
  const report={size,level,n:rows.length};
  for(const key of ['human','held','awake','seconds','sprint','guard','revives','quiet']){
    report[key]=Number((rows.reduce((v,r)=>v+Number(r[key]),0)/rows.length).toFixed(3));
  }
  console.log(JSON.stringify(report));
}
