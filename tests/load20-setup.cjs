// 只在本地性能测试页使用。命令行固定帧采样与浏览器实时回放共享同一组配置和输入。
'use strict';
module.exports=function setup(mode){
  const S=Sim,cluster=mode==='swarm'||mode==='full',fixed=mode!=='moving'&&mode!=='walk';
  const s=S.create('survival','dock',5,'attack',41,'impossible'),p=s.player;
  s.wave=39;
  s.arrivals.length=0;
  S.step(s,{},1/60);
  if(s.phase!=='buy'||!S.closeShop(s))throw Error(s.phase);
  S.step(s,{},3);
  if(s.wave!==40||s.arrivals.length!==104)throw Error('wave '+s.wave+' '+s.arrivals.length);
  s.actors=s.arrivals.splice(0);s.units=[p,...s.actors];s.alive[1]=s.actors.length;
  p.weapon=p.slots.primary='mg';p.owned.push('mg');p.stock.mg={ammo:2000,reserve:2000};
  Object.assign(p,{hp:1e7,maxHp:1e7,cd:0,a:0,pitch:0});
  Object.assign(s.growth.levels,{haste:10,blast:10,chain:10,burn:5,poison:3,slow:4});
  if(fixed){
    if(!cluster)s.freeze=100;
    s.map={...s.map,elev:null,terrain:null,grid:s.map.grid.map((r,y)=>r.map((v,x)=>+(!x||!y||x===s.map.w-1||y===s.map.h-1)))};
    s.fields.clear();
    Object.assign(p,{x:5.5,y:15.5});
    for(const [i,a] of s.actors.entries()){
      const k=i%9;
      Object.assign(a,{x:p.x+2.6+.5*Math.floor(i/9),y:p.y+(k%2===0?-1:1)*Math.ceil(k/2)*.45,cd:cluster?.5:200,
        a:Math.PI,hp:1e7,maxHp:1e7,kind:'grunt',bossId:null,shield:0});
    }
    s.bosses.owner=null;
  } else for(const a of s.actors)a.hp=a.maxHp=1e7;
  if(mode==='combo'||mode==='pan'||cluster){
    const r=s.rogue;
    r.slots.skill=mode==='full'?Object.keys(Rogue.skill):['ambush','pinpoint','rescue','triple'];
    r.slots.round=Object.keys(Rogue.round);
    for(const id of r.slots.skill.concat(r.slots.round))r.levels[id]=3;
  }
  window.loadCase={s,p,read(i){
    const control={fire:true};
    if(mode==='pan')control.turn=.12*Math.sin(.06*i)-p.a;
    if(cluster){control.turn=.12*Math.sin(.06*i)-p.a;control.right=.58*Math.sin(.04*i);}
    if(mode==='walk'){control.turn=.005*Math.sin(i*.03);control.right=Math.sin(i*.04);}
    return control;
  }};
};
