// 无干预的爆破首回合。玩家进攻时在商店指定队友，开局后保持原地，双方人机独立推进。
'use strict';
const assert=require('node:assert/strict');
const Sim=require('./squad13.cjs').load();
const maps=['mill','isle','ruins','orbit','sugar','rail'];
const count=Number(process.argv[2]||1),games=[];
function match(map,size,side,seed) {
  const s=Sim.create('bomb',map,size,side,seed,'normal');
  if(!s.attack)assert(Sim.passPack(s,1+(seed%(size-1))));
  const pack=s.pack;
  assert.notEqual(pack.owner,0);
  Sim.step(s,{},10);
  let attempts=0,plant='',last=-1,longest=0,down=0,runner=-1,changes=0;
  while(s.phase==='fight'&&s.aiTime<221){
    if(s.bomb)plant=s.bomb.name;
    assert.equal(Number(!!s.bomb)+Number(!!pack.drop)+Number(!!Sim.carrier(s)),1);
    if(s.operator!==-1&&!s.bomb){
      assert.equal(s.operator,pack.owner);
      if(last!==s.operator)attempts++;
    }
    last=s.operator;
    if(pack.drop){
      if(!down)down=s.aiTime;
      longest=Math.max(longest,s.aiTime-down);
      const a=s.actors.find(a=>a.id===pack.runner);
      if(a&&!a.dead){
        assert.equal(a.team,s.attack);
        assert.equal(pack.jobs[a.id].role,'recover');
        if(runner!==-1&&runner!==pack.runner)changes++;
        runner=pack.runner;
      }
    }else{down=0;runner=-1;}
    Sim.step(s,{},s.player.dead?1/80:1/10);
  }
  assert.equal(s.phase,'between',map+' '+seed+' 未正常结束');
  assert(pack.dropped>=pack.picked&&pack.dropped<=pack.picked+1);
  return {map,size,side,seed,botSurvivors:s.actors.filter(a=>a.team===s.attack&&!a.dead).length,seconds:+s.aiTime.toFixed(1),dropped:pack.dropped,picked:pack.picked,
    longest:+longest.toFixed(1),changes,attempts,plant,result:s.result.split(' · ').pop()};
}
for(let i=0;i<count;i++)for(const map of maps)for(const size of [5,10,20])for(const side of ['attack','defend']){
  const seed=(99857+Math.imul(games.length,1242607))>>>0;
  games.push(match(map,size,side,seed));
}
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
function totals(rows) {
  return {n:rows.length,dropped:sum(rows,'dropped'),picked:sum(rows,'picked'),attempts:sum(rows,'attempts'),
    planted:rows.filter(r=>r.plant).length,recoveredPlants:rows.filter(r=>r.picked&&r.plant).length,
    outcomes:rows.reduce((out,r)=>{out[r.result]=(out[r.result]||0)+1;return out;},{})};
}
for(const m of maps)console.log(m,JSON.stringify(totals(games.filter(r=>r.map===m))));
const report=totals(games);
console.log('all',JSON.stringify(report));
for(const r of games)if(r.longest>12||r.result==='守点成功')console.log('inspect',JSON.stringify(r));
assert(report.planted>0&&report.picked>0&&report.dropped>0&&report.recoveredPlants>0);
