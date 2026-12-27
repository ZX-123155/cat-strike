'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const S=require('./squad13.cjs').load();
const tick=(s,sec=1/60,input={})=>S.step(s,input,sec);
function arena(side='attack',bot=false,size=5){
  const s=S.create('bomb','mill',size,side,31,'normal'),p=s.player;
  if(bot&&side==='attack')assert(S.passPack(s));
  tick(s,10);
  const m=s.map;
  s.map={...m,grid:m.grid.map((row,y)=>row.map((_,x)=>+(!y||!x||x===m.w-1||y===m.h-1))),
    elev:null,terrain:null,sites:[{x:19.5,y:9.5,name:'A'},{x:24.5,y:19.5,name:'B'}]};
  s.fields.clear();s.cells=[];
  for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w-1;x++)s.cells.push({x:x+.5,y:y+.5});
  const atk=s.actors.filter(a=>a.team===s.attack);
  s.route=0;
  for(const [i,a] of atk.entries())Object.assign(a,{x:4.5+i,y:14.5,site:0,cd:500,think:0});
  for(const [i,a] of s.actors.filter(b=>b.team!==s.attack).entries())Object.assign(a,{x:30.5,y:2.5+i,site:1,cd:500});
  Object.assign(p,{x:7.5,y:9.5,a:0,pitch:0});
  return {s,p,atk,site:s.map.sites[0]};
}
function until(s,check,max=12){
  for(let i=0;i<max*30&&!check();i++)tick(s,1/30);
  assert(check(),JSON.stringify([s.phase,s.pack,s.timer,s.bomb]));
}
test('5、10、20 人队伍只有一个装置，备战可指派所有进攻队员，开战锁定',()=>{
  for(const size of [5,10,20])for(const side of ['attack','defend']){
    const s=S.create('bomb','isle',size,side,17,'normal');
    const initial=S.carrier(s);assert(initial&&!initial.dead);assert.equal(initial.team,s.attack);
    assert.equal(initial===s.player,side==='attack');
    const seen=new Set();
    for(let i=0;i<size;i++){
      seen.add(S.carrier(s).id);
      assert.equal(S.passPack(s),side==='attack');
    }
    assert.equal(seen.size,side==='attack'?size:1);
    assert.equal(S.carrier(s),initial);
    if(side==='attack'){
      assert.equal(S.passPack(s,size),false);
      assert.equal(S.passPack(s,size-1),true);assert.equal(s.pack.owner,size-1);
    }
    tick(s,10);assert.equal(S.passPack(s),false);
  }
});
test('同点集合时仅持包方能安放。玩家长按 2.5 秒，按钮中断清空进度',()=>{
  const {s,p,atk,site}=arena();
  Object.assign(atk[0],site);
  tick(s,3);
  assert.equal(s.bomb,null);assert.equal(s.operator,-1);
  Object.assign(p,site);
  tick(s,1,{use:true});assert.equal(s.operator,p.id);assert(s.progress>.38);
  tick(s);assert.equal(s.progress,0);tick(s,2.45,{use:true});assert(!s.bomb);
  tick(s,.05,{use:true});
  assert.equal(s.bomb,site);assert.equal(s.pack.owner,-1);assert(!s.pack.drop);
  assert.equal(s.timer,30);assert.equal(s.player.money,1100);
});
test('持包人机能自行安装，不持包的玩家在另一点长按不能安装',()=>{
  for(const side of ['attack','defend']){
    const {s,p,site}=arena(side,true),bot=S.carrier(s);
    Object.assign(bot,site);Object.assign(p,s.map.sites[1]);
    tick(s,.35,{use:true});assert.equal(s.operator,bot.id);
    tick(s,2.15,{use:true});assert.equal(s.bomb,site);assert(!S.carrier(s));
  }
});
test('持包人阵亡中断安放，继任者必须从零安放，玩家与队友同时到达只捡一次',()=>{
  const {s,p,atk,site}=arena('attack',true),a=S.carrier(s);
  Object.assign(a,site);tick(s,2.25);
  assert(s.progress>.89);Object.assign(p,site);Object.assign(atk[1],site);
  a.dead=true;
  tick(s);assert.equal(s.progress,0);assert.equal(s.pack.dropped,1);assert.equal(s.pack.picked,1);
  assert.equal(s.pack.owner,0);assert(!s.pack.drop);assert.equal(s.operator,-1);
  tick(s,2.44,{use:true});assert(!s.bomb);tick(s,.07,{use:true});assert.equal(s.bomb,site);
});
test('长按丢包可取消，丢包者短时不能捡回，守方站在包上也不能拾取',()=>{
  const {s,p,atk}=arena();
  tick(s,.6,{use:true});assert.equal(S.carrier(s),p);
  tick(s);assert.equal(s.pack.hold,0);
  tick(s,.65,{use:true});assert(s.pack.drop);assert.equal(s.pack.owner,-1);
  const q=s.actors.find(a=>a.team!==s.attack);
  Object.assign(q,s.pack.drop);
  tick(s,.05,{use:true});
  assert.equal(s.pack.owner,-1);assert.equal(s.pack.picked,0);
  assert(atk.some(a=>a.id===s.pack.runner));
  p.x-=3;
  until(s,()=>s.pack.picked===1);
  assert(atk.includes(S.carrier(s)));assert.deepEqual(s.pack.jobs,{});assert(!s.pack.drop);
  until(s,()=>s.bomb,20);
  assert.equal(s.pack.dropped,1);assert.equal(s.pack.picked,1);
});
test('路径代价优先于直线近邻。回收者倒地后队友接替，掩护者各守一个角度',()=>{
  const {s,p,atk}=arena('attack',true,10),dead=S.carrier(s);
  Object.assign(p,{x:3.5,y:3.5});Object.assign(dead,{x:11.5,y:10.5,dead:true});
  const team=atk.filter(a=>a!==dead);
  team.forEach((a,i)=>Object.assign(a,{x:11.5+i,y:20.5}));
  for(let y=2;y<18;y++)s.map.grid[y][10]=1;
  s.cells=s.cells.filter(c=>!s.map.grid[Math.floor(c.y)][Math.floor(c.x)]);
  Object.assign(team[0],{x:9.5,y:10.5}); // 两格外，但隔长墙
  Object.assign(team[1],{x:15.5,y:10.5});Object.assign(team[2],{x:11.5,y:4.5});
  tick(s);
  assert.equal(s.pack.runner,team[1].id);
  const jobs=Object.values(s.pack.jobs);
  assert.equal(jobs.filter(j=>j.role==='recover').length,1);
  const covers=jobs.filter(j=>j.role==='cover').map(j=>j.goal);
  assert.equal(covers.length,2);assert(Math.hypot(covers[0].x-covers[1].x,covers[0].y-covers[1].y)>=3);
  team[1].dead=true;tick(s);assert.equal(s.pack.runner,team[2].id);
  until(s,()=>!!S.carrier(s));assert.equal(S.carrier(s),team[2]);
  until(s,()=>!!s.bomb,16);assert.equal(s.pack.picked,1);
});
test('实弹击倒敌方持包人后掉在原地，进攻机器人会跨格捡回并完成安放',()=>{
  const {s,p,atk}=arena('defend'),bot=S.carrier(s);
  Object.assign(bot,{x:11.5,y:p.y,hp:1});
  p.pitch=S.aimAt(s,bot,'body');
  tick(s,1/60,{fire:true});
  assert(bot.dead);assert.equal(s.pack.dropped,1);
  assert.deepEqual(s.pack.drop,{x:11.5,y:9.5});
  until(s,()=>s.pack.picked===1);
  assert(atk.includes(S.carrier(s))&&S.carrier(s)!==bot);
  until(s,()=>s.bomb,15);
});
test('近身隔层不能拾取，平层可回收且不可重复',()=>{
  const {s,p}=arena('attack',true),bot=S.carrier(s);
  s.map.elev=s.map.grid.map(r=>r.map(()=>0));s.map.terrain=s.map.grid.map(r=>r.map(()=>0));
  Object.assign(p,{x:8.15,y:9.5});Object.assign(bot,{x:7.85,y:9.5,dead:true});s.map.elev[9][8]=1.5;
  tick(s);assert.equal(s.pack.owner,-1);assert(s.pack.drop);
  s.map.elev[9][8]=0;
  tick(s,.2);assert.equal(S.carrier(s),p);assert.equal(s.pack.picked,1);
});
