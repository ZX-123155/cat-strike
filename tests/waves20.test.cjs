'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./squad13.cjs').load();
const maps=['dock','town','pine','market','reef','park','school','tower'];
const sizes={easy:5,normal:7,hard:10,impossible:15};
const frame=1/60,step=(s,n=frame,input={})=>S.step(s,input,n);
function fresh(level,wave=1,map='dock'){
  const s=S.create('survival',map,5,'attack',2024,level);
  if(wave>1){
    s.wave=wave-1;s.arrivals.length=0;step(s);assert.equal(s.phase,'buy');
    assert(S.closeShop(s));step(s,3);
    assert.equal(s.wave,wave);
  }
  return s;
}
test('固定首波基数分段增长，无复利或逐波取整误差，20 和 40 波之后换挡',()=>{
  const knots=[[1,100],[2,110],[5,140],[19,280],[20,290],[21,310],[22,330],[39,670],[40,690],[41,720],[42,750],[60,1290],[100,2490]];
  for(const [level,base] of Object.entries(sizes))for(const [wave,percent] of knots){
    const roster=S.roster(wave,level);
    assert.equal(roster.length,Math.round(base*percent/100));
    assert.equal(roster.filter(x=>x==='boss').length,+(wave%5===0));
    for(const [kind,entry] of Object.entries(S.enemies)){
      if(wave===entry.wave)assert(roster.includes(kind),level+' '+wave+' '+kind);
      if(entry.wave>wave)assert(!roster.includes(kind));
    }
    if(wave>60)continue;
    const s=fresh(level,wave);
    assert.equal(s.actors.length,0);
    assert.equal(s.arrivals.length,roster.length);
    for(const [kind,hp,dmg] of [['grunt',150,8],['boss',5850,16],['drone',108,6]]){
      const fighter=s.arrivals.find(a=>a.kind===kind);if(!fighter)continue;
      assert.equal(fighter.hp,Math.round(hp*percent/100));
      assert.equal(fighter.damage,Math.round(Math.round(dmg*percent/100)*(level==='impossible'?1.32:1)));
    }
  }
});
test('四档分批比例分别为 10、25、33、50%，不同数量无漏分、重分和空批',()=>{
  for(const [level,ratio] of Object.entries({easy:10,normal:25,hard:33,impossible:50})){
    assert.equal(S.waves[level].percent,ratio);
    for(let total=1;total<=1000;total++){
      const cuts=S.batches(total,level);
      assert.equal(cuts.length,Math.min(total,Math.round(100/ratio)));
      assert.equal(cuts.at(-1),total);
      cuts.forEach((n,i)=>{
        assert(n>(cuts[i-1]||0));
        if(total>=Math.round(100/ratio)&&i!==cuts.length-1)assert(Math.abs(n-total*(i+1)*ratio/100)<=.501);
      });
    }
  }
  assert.deepEqual(S.batches(100,'hard'),[33,66,100]);
  assert.deepEqual(S.batches(15,'impossible'),[8,15]);
  assert.deepEqual(S.batches(7,'normal'),[2,4,5,7]);
  assert.deepEqual(S.batches(5,'easy'),[1,2,3,4,5]);
  const gaps=Object.keys(sizes).map(k=>S.waves[k].gap);
  for(let i=1;i<gaps.length;i++)assert(gaps[i]>0&&gaps[i]<gaps[i-1]);
});
test('八图按真实计时分批，预警可见但不受伤；杀光当前批次不会提前开店',()=>{
  for(const map of maps)for(const [level,n] of Object.entries(sizes)){
    const s=fresh(level,1,map),cuts=S.batches(n,level),seen=new Set();
    const p=s.player,first=s.arrivals[0];
    p.a=Math.atan2(first.y-p.y,first.x-p.x);p.pitch=S.aimAt(s,first,'body');
    assert.equal(S.target(s),null);step(s,frame,{fire:true});
    assert.equal(first.hp,150);assert.equal(p.kills,0);assert(!s.actors.length);
    for(const [i,cut] of cuts.entries()){
      const time=1.2+i*S.waves[level].gap;
      const expected=s.arrivals.slice(0,cut-(cuts[i-1]||0));
      step(s,time-.05-s.aiTime);
      assert.equal(s.phase,'fight');assert(!s.alive[1]);
      assert.deepEqual(s.arrivals.filter(a=>a.warning).map(a=>a.id),expected.map(a=>a.id));
      const at=expected.map(a=>[a.x,a.y]);
      step(s,.05);
      assert.equal(s.actors.length,cut);
      assert.equal(s.arrivals.length,n-cut);
      assert.equal(s.alive[1],expected.length);
      for(const [j,a] of expected.entries()){
        assert(!seen.has(a.id)&&s.actors.includes(a));seen.add(a.id);
        assert(!a.warning&&a.cd>.5);assert(Math.abs(a.appeared-time)<.0001);
        assert(Math.hypot(a.x-at[j][0],a.y-at[j][1])<.1);
        a.dead=true;
      }
      step(s);
      assert.equal(s.phase,cut===n?'buy':'fight');
    }
    assert.equal(seen.size,n);
    const hold=s.time;step(s,12);assert.equal(s.time,hold);
    assert(S.closeShop(s));step(s,2.95);assert.equal(s.phase,'countdown');
    step(s,.05);assert.equal(s.phase,'fight');assert.equal(s.wave,2);assert(!s.actors.length);
  }
});
test('首领比小兵提前亮圈，时停与升级同时冻结待入场倒计时，悬赏从入场才开始计时',()=>{
  for(const level of Object.keys(sizes)){
    const s=fresh(level,5,'school'),b=s.arrivals[0];
    assert.equal(b.kind,'boss');assert(b.bossId&&b.warning);
    assert.equal(s.arrivals.filter(a=>a.warning).length,1);
    s.freeze=2;const t=s.aiTime;step(s,2);
    assert.equal(s.aiTime,t);assert.equal(s.bounty.active.elapsed,0);
    step(s,.6);assert.equal(s.arrivals.filter(a=>a.warning).length,S.batches(s.arrivals.length,level)[0]);
    s.xpOrbs.push({x:s.player.x,y:s.player.y,age:.4,amount:36});
    step(s,.5);assert.equal(s.xp.choices.length,3);
    const time=s.aiTime;step(s,4);assert.equal(s.aiTime,time);
    assert(S.claim(s,s.xp.choices[0].id));
    step(s,b.enterAt-s.aiTime);assert(s.actors.includes(b));
    assert.equal(s.bounty.active.elapsed,0);
    step(s,.1);assert(s.bounty.active.elapsed>.09);
  }
});
test('两批间隙拾取弹药，清图炸弹和时停保留到下批到达',()=>{
  const s=fresh('normal'),p=s.player;
  step(s,1.2);
  for(const a of s.actors)a.dead=true;
  s.drops=['freeze','ammo','nuke'].map(kind=>({kind,x:p.x,y:p.y,life:10}));
  p.ammo=2;const start=p.reserve;
  step(s);
  assert.equal(s.phase,'fight');assert.equal(s.freeze,0);
  assert.deepEqual(s.drops.map(x=>x.kind),['freeze','nuke']);assert(p.reserve>start);
  step(s,s.arrivals[0].enterAt-s.aiTime+.05);
  assert.equal(s.phase,'fight');assert.equal(s.alive[1],0);assert(s.arrivals.length>0);
  assert.equal(s.freeze,0);assert.equal(s.drops.length,1);
});
