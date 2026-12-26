// 整张地图压力测试。没有托管玩家，原地观察队友，只控制玩家第二回合的枪与瞄准输入。
'use strict';
const {load}=require('./pressure17.cjs');
const assert=require('node:assert/strict');
const S=load(process.argv[2]||'game'), seeds=Number(process.argv[3])||1;
const maps=['mill','isle','ruins','orbit','rail','sugar'];
function scan(s){
  const p=s.player;
  let target=null,best=Infinity;
  for(const t of s.actors){
    if(t.dead||t.team===p.team)continue;
    const d=Math.hypot(p.x-t.x,p.y-t.y);
    if(d<best&&S.visible(s.map,p,t)){best=d;target=t;}
  }
  return target;
}
function run(map,size,difficulty,side,seed){
  const s=S.create('bomb',map,size,side,seed,difficulty),p=s.player;
  assert(s.map&&s.map.sites.length===2,map);
  const rows=[];
  for(let round=1;round<=2;round++){
    assert.equal(s.phase,'buy');
    if(round===2){
      p.money=9000;S.buy(s,'mg');S.buy(s,'armor');
      assert.equal(p.weapon,'mg');
    }
    S.step(s,{},10);
    const start=s.time;
    let planted=false,first=-1,fired=0,aimed=0,age=0,prev=null,kills=p.kills;
    for(let i=0;s.phase==='fight'&&i<2400;i++){
      const input={};
      if(round===2&&!p.dead){
        const t=scan(s);
        if(t!==prev){age=0;prev=t;}
        if(t&&++age>=4){
          if(age%3===1){
            input.turn=Math.atan2(t.y-p.y,t.x-p.x)-p.a;
            input.tilt=S.aimAt(s,t,'body')-p.pitch;
            aimed++;
          }
          input.fire=true;
        }
      }
      const before=p.ammo;
      S.step(s,input,p.dead?.05:.1);
      fired+=Number(before>p.ammo);
      planted=planted||!!s.bomb;
      if(s.feed.length&&first<0)first=s.time-start;
    }
    assert.equal(s.phase,'between');
    rows.push({map,size,difficulty,side,seed,round,win:s.result.includes('胜利'),planted,dead:p.dead,
      result:s.result.split(' · ').pop(),first,elapsed:s.time-start,alive:s.alive.slice(),fired,aimed,kills:p.kills-kills});
    S.step(s,{},4);
  }
  return rows;
}
for(const difficulty of ['normal','hard'])for(const size of [5,10,20]){
  const rows=[];
  for(const map of maps)for(const side of ['attack','defend'])for(let n=0;n<seeds;n++){
    rows.push(...run(map,size,difficulty,side,517+n));
  }
  for(const round of [1,2]){
    const part=rows.filter(r=>r.round===round),sum=key=>part.reduce((a,r)=>a+Number(r[key]),0);
    const counts={};
    for(const r of part)counts[r.result]=(counts[r.result]||0)+1;
    console.log(JSON.stringify({difficulty,size,round,total:part.length,win:sum('win'),dead:sum('dead'),planted:sum('planted'),
      kills:sum('kills'),fired:part.filter(r=>r.fired>0).length,avgSeconds:+(sum('elapsed')/part.length).toFixed(1),counts}));
  }
}
