// 离线对照，仅读场景和按键，所有扣费与战斗由正式内核执行。
'use strict';
const assert=require('node:assert/strict');
const {visible}=require('./balance.cjs');
global.window={};
for(const f of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])require('../game/'+f+'.js');
const {Sim:S,Bosses,Market}=window;
const cap=(v,n)=>Math.max(-n,Math.min(n,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// 50 毫秒决策，仅对视线内的敌兵调准星。四组保持武器和购买优先级一致。
function track(s,style){
  const p=s.player,gun=S.weapons[p.weapon];
  let target,rank=Infinity,yaw=.255,near=Infinity;
  for(const a of s.actors){
    if(a.dead)continue;
    const x=a.x-p.x,y=a.y-p.y,off=wrap(Math.atan2(y,x)-p.a);
    if(Math.abs(off)>.79||!visible(s,a))continue;
    const d=Math.hypot(x,y),order=d+Math.abs(off)*9+(a.kind==='boss'?8:a.kind==='shield'?4:0);
    if(order>rank)continue;
    rank=order;target=a;yaw=off;near=d;
  }
  const aim=target?S.aimAt(s,target,'head'):0;
  const input={turn:cap(yaw,.29),tilt:cap(aim-p.pitch,.19),
    aim:!!target&&near>=1.3,fire:!!target&&Math.abs(yaw)<.265&&Math.abs(aim-p.pitch)<.2,
    jump:style!==0&&(!target||near<6||s.wave>1),reload:!target&&p.ammo<gun.mag*.45};
  if(style>=2&&near<2.6)input.right=.58;
  if(style===3&&target&&near>5)input.jump=p.reload>0||s.time-p.hurtAt<.6;
  if(gun.mag&&!p.ammo&&!p.reserve)input.switchTo=Object.values(S.slots(p))
    .find(id=>id&&(p.stock[id].ammo||p.stock[id].reserve))||'knife';
  return input;
}
const talent=['pinpoint','triple','focus','ambush','reprisal','leap','rescue','scope','refit','hunt','tail','skate'];
const rounds=['pierce','bounce','fuse','scatter','shatter','cleanse','mend','fish','acid','recycle','bell','ice'];
function shop(s,main='rifle'){
  const p=s.player,r=s.rogue;
  for(const [key,list]of [['skill',talent],['round',rounds]]){
    const pick=Market.items(s).find(o=>o.kind===key&&!o.disabled&&!o.price)?.id;
    if(pick)S.buy(s,pick);
    const best=list.find(id=>r.levels[id]);
    if(best&&best!==pick)S.buy(s,'equip:'+best);
  }
  if(!p.owned.includes(main))S.buy(s,main);
  if(p.armor<26)S.buy(s,'armor');
  if(p.reserve<60)S.buy(s,'ammo');
  for(const id of ['health','chain','damage','haste','leech','blast','regen']){
    if(Market.items(s).some(c=>!c.disabled&&c.id===id))S.buy(s,id);
  }
  for(const id of ['orbiter','aegis','medicKit','battery','gunKit','harpoon']){
    if(!s.eng.levels[id]&&Market.items(s).some(o=>o.id===id&&!o.disabled))S.buy(s,id);
  }
  S.closeShop(s);
}
function run(seed,map,style,weapon='rifle'){
  const s=S.create('survival',map,5,'attack',seed,'impossible');
  const p=s.player,next=Bosses.peek(s);
  let entered=false,phase2=false;
  for(let i=0;i<9000;i++){
    if(s.phase==='end'||s.phase==='buy'){
      if(s.phase==='end'||s.wave>=5)break;
      shop(s,weapon);
    }else{
      if(s.wave===5&&s.phase==='fight'){
        entered=true;
        const a=s.actors.find(a=>a.bossId);
        assert.equal(a.bossId,next);
        if(a.stage===2)phase2=true;
      }
      S.step(s,s.phase==='countdown'?{reload:true}:track(s,style),.05);
    }
  }
  assert(s.phase==='buy'||p.dead,'对局超时 '+[map,seed,style]);
  const prize=s.treasures.last;
  if(prize){
    assert.equal(prize.id,next);
    assert.equal(prize.level,1);
  }
  return {entered,phase2,cleared:s.wave-(p.dead?1:0),id:prize&&prize.id};
}
const count=Number(process.argv[2]||32);
assert(Number.isInteger(count)&&count>=1&&count<=500);
const maps=['dock','town','pine','market','reef','park'];
const titles=['站定开镜','接战跳跃','跳跃加近身侧移','近身侧移与条件跳跃'];
for(const [style,title] of titles.entries()){
  let entered=0,phase2=0,cleared=0,prizes=0;
  const examples={};
  for(const map of maps)for(let seed=1;seed<=count;seed++){
    const o=run(seed,map,style);
    entered+=Number(o.entered);phase2+=Number(o.phase2);
    if(o.cleared===5)cleared++;
    if(o.id)prizes++;
    if(o.id&&o.cleared===5&&!examples[o.id])examples[o.id]=[map,seed];
  }
  console.log(title,JSON.stringify({runs:maps.length*count,entered,phase2,cleared,prizes,examples}));
}
