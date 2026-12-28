'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {compileFunction} = require('node:vm');
const game={};
for(const id of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim']) {
  const filename=resolve(__dirname,'../game',id+'.js');
  compileFunction(readFileSync(filename,'utf8'),['window'],{filename})(game);
}
const {Maps,Sim}=game;
// 1.9.0 (59682cc) 的 m.grid 逐行统计 0，保留离线复现能力，测试机无需 Git 历史。
const original={
  dock:368,town:362,pine:353,market:342,reef:432,park:491,
  mill:476,isle:640,ruins:507,orbit:619,sugar:648,rail:626
};
const bomb=['mill','isle','ruins','orbit','sugar','rail'];
const toCell=(m,p)=>Math.floor(p.x)+Math.floor(p.y)*m.w;
const dirs=[[1,0],[0,-1],[-1,0],[0,1]];

// 这个图独立计算坡度和梯子通行规则，每条边同时与模拟器导出的 canStep 比对。
function walkGraph(m) {
  const keys=[],neighbours=Array.from({length:m.w*m.h},()=>[]);
  const counts=[0,0,0,0,0];
  let high=0,max=0;
  for(const key of ['grid','elev','terrain','steps']) {
    assert.equal(m[key].length,m.h);
    assert.ok(m[key].every(r=>r.length===m.w),m.id+' '+key);
  }
  for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w-1;x++) {
    const type=m.terrain[y][x],z=m.elev[y][x],pos=m.id+' '+x+','+y;
    assert.ok(Number.isFinite(z)&&z>=0&&z<=3,pos);
    assert.ok(Number.isInteger(type)&&type>=0&&type<=4,pos);
    if(m.grid[y][x]){
      assert.ok(type!==1&&type!==2,pos+' 出入口被挡');
      continue;
    }
    const index=x+y*m.w;
    keys.push(index); counts[type]++; high+=+(z>0); max=Math.max(max,z);
    const delta=[];
    for(const [dx,dy] of dirs) {
      const u=x+dx,v=y+dy;
      if(m.grid[v][u])continue;
      const d=m.elev[v][u]-z;
      const climb=Math.abs(d)<=1.8&&(d>0 ? type : m.terrain[v][u])===2;
      // 独立采样共边两侧的真实高度，不以粗格中心的高差代替踏面。
      const allowed=climb||[.25,.75].every(f=>{
        const a=x+(dx?(dx+1)/2:f),b=y+(dy?(dy+1)/2:f);
        const z1=Sim.groundAt(m,a-.01*dx,b-.01*dy);
        const z2=Sim.groundAt(m,a+.01*dx,b+.01*dy);
        return z2-z1<=.36;
      });
      assert.equal(Sim.canStep(m,x,y,u,v),allowed,pos);
      if(allowed){neighbours[index].push(u+v*m.w);delta.push(d);}
      else {
        // 上行高差只限制行走，两侧在上层地面以上 0.3 格的子弹仍可飞过。
        const high=Math.max(z,m.elev[v][u]);
        assert.ok(Sim.rayStop(m,x+.5,y+.5,high+.3,dx,dy,0,1)>=1,pos+' 高台上方不应阻挡弹道');
      }
    }
    if(type===1){
      assert.ok(m.steps[y][x]&&delta.some(d=>d>0)&&delta.some(d=>d<0),pos+' 缺台阶');
    }
    if(type===2)assert.ok(delta.includes(1.5),pos+' 梯口无可达平台');
  }
  return {keys,neighbours,counts,high,max};
}
function distances(graph,start,blocked=-1) {
  const {neighbours}=graph;
  const result=new Int16Array(neighbours.length).fill(-1);
  const queue=new Uint16Array(neighbours.length);
  result[start]=0;
  queue[0]=start;
  for(let i=0,end=1;i<end;i++) {
    const from=queue[i];
    for(const next of neighbours[from])if(next!==blocked&&result[next]===-1) {
      result[next]=result[from]+1;
      queue[end++]=next;
    }
  }
  return result;
}
const graphs={},show=process.argv.includes('--report');
for(const m of Object.values(Maps))graphs[m.id]=walkGraph(m);
test('14 图逐格核对高差，所有空地双向可达，旧图可走面积接近翻倍',()=>{
  const rows=[];
  for(const [id,m] of Object.entries(Maps)) {
    const g=graphs[id],open=g.keys.length,prior=original[id];
    const field=distances(g,toCell(m,m.spawn));
    for(const k of g.keys)assert.ok(field[k]>=0,id+' 不可达 '+k%m.w+','+Math.floor(k/m.w));
    const z=m.elev.flat();
    const withoutClimb={neighbours:g.neighbours.map((links,k)=>links.filter(j=>Math.abs(z[k]-z[j])<=.5))};
    const stairOnly=distances(withoutClimb,toCell(m,m.spawn));
    assert.ok(g.keys.every(k=>stairOnly[k]>=0),id+' 出现必须依赖梯子的孤岛');
    if(prior)assert.ok(open>=prior*1.95&&open<=prior*2.05,id+' 可走面积变化 '+open/prior);
    assert.ok(g.high>=open*.16,id+' 缺少高地区域');
    assert.ok(g.counts[1]>=20&&g.counts[2]>=2&&g.counts[3]>=4&&g.counts[4]>=24,id);
    assert.equal(g.max,id==='tower'?3:1.5,id);
    assert.ok(g.counts[1]%3===0,id+' 台阶未成组');
    const route=Sim.create(bomb.includes(id)?'bomb':'survival',id,5,'attack',79,'normal');
    assert.equal(route.cells.length,open,id+' AI 路图缺格');
    rows.push({id,prior,open,ratio:prior?(open/prior).toFixed(3):'-',high:g.high,
      steps:g.counts[1],ladders:g.counts[2],decks:g.counts[3],max:g.max});
  }
  if(show)console.table(rows);
});
test('六张爆破图攻防出生区光幕齐平，A/B 路线留有绕行余量',()=>{
  const rows=[];
  for(const id of bomb) {
    const m=Maps[id],graph=graphs[id];
    const [left,right,a,b]=[m.spawn,m.enemy,...m.sites].map(p=>toCell(m,p));
    const fromLeft=distances(graph,left),fromRight=distances(graph,right);
    assert.equal(Sim.visible(m,m.spawn,m.enemy),false,id+' 出生点对穿');
    for(const x of [7,8,m.w-9,m.w-8]) {
      for(let y=1;y<m.h-1;y++)if(!m.grid[y][x])assert.equal(m.elev[y][x],0,id+' 门口错层');
    }
    for(const [i,site] of m.sites.entries()) {
      const x=Math.floor(site.x),y=Math.floor(site.y);
      assert.equal(m.grid[y][x-3],7+i,id+' 包点牌');
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++) {
        assert.equal(m.grid[y+dy][x+dx],0,id+' 安拆区有墙');
        assert.equal(m.elev[y+dy][x+dx],0,id+' 安拆区有高度差');
      }
    }
    // 每次封一格。任一出生点或目标本身被封时，余下三个仍须互通。
    for(const k of graph.keys) {
      const field=distances(graph,k===left?right:left,k);
      for(const end of [left,right,a,b])if(k!==end)assert.ok(field[end]>=0,id+' 关键路线单点阻塞 '+k);
    }
    const row={id,attackA:fromLeft[a],attackB:fromLeft[b],defendA:fromRight[a],defendB:fromRight[b],
      redirect:distances(graph,a)[b]};
    rows.push(row);
    assert.ok(Math.abs(fromLeft[a]-fromLeft[b])<=2,id+' 进攻 A/B 选择距离偏差过大');
    assert.ok(Math.abs(fromRight[a]-fromRight[b])<=4,id+' 防守 A/B 选择距离偏差过大');
    for(const target of [a,b])assert.ok(fromLeft[target]/fromRight[target]<=1.8,id+' 防守先手过长');
  }
  if(show)console.table(rows);
});
test('通过实际移动输入逐条上下楼梯与爬梯，普通断崖允许下落且不能反向穿墙',()=>{
  let stairLanes=0,ladderFaces=0,cliffs=0;
  for(const [id,m] of Object.entries(Maps)) {
    const demolition=bomb.includes(id);
    const s=Sim.create(demolition?'bomb':'bio',id,demolition?5:7,'attack',81,'normal');
    // 延长原有购买/准备时间并撤掉出生围栏，隔离 AI 对测试行走路线的影响。
    s.timer=3600;
    s.barriers=null;
    const p=s.player;
    function follow(x,y,dx,dy,n) {
      Object.assign(p,{x:x+.5,y:y+.5,a:Math.atan2(dy,dx)});
      const start=Sim.foot(m,p);
      for(let i=0;i<300;i++) {
        Sim.step(s,{forward:1},1/60);
        if((p.x-x-.5)*dx+(p.y-y-.5)*dy>=n-.05)break;
      }
      const where=id+' '+x+','+y+' 沿 '+dx+','+dy;
      assert.equal(Math.floor(p.x),x+dx*n,where);
      assert.equal(Math.floor(p.y),y+dy*n,where);
      assert.ok(Math.abs(Math.abs(Sim.foot(m,p)-start)-1.5)<.05,where+' 高度');
    }
    let stopped=false;
    for(const k of graphs[id].keys) {
      const x=k%m.w,y=Math.floor(k/m.w),z=m.elev[y][x];
      for(const [dx,dy] of dirs) {
        const u=x+dx,v=y+dy,d=m.elev[v][u]-z;
        if(m.grid[v][u])continue;
        if(m.terrain[y][x]===2&&d===1.5) {
          follow(x,y,dx,dy,1);follow(u,v,-dx,-dy,1);ladderFaces++;
        } else if(d===.25&&z%1.5===0&&m.terrain[v][u]===1&&
            m.steps[v][u]===dx+2*dy&&m.elev[v+dy][u+dx]===z+.75) {
          // 入口与上口中心相距四格，包含下平台最后的半格平地。
          follow(x,y,dx,dy,4);follow(x+4*dx,y+4*dy,-dx,-dy,4);stairLanes++;
          for(let i=0;i<=6;i++){
            const t=.75+i*.5;
            const ax=x+.5+t*dx,ay=y+.5+t*dy;
            for(const shift of [-.24,.24]){
              const px=ax+shift*dx,py=ay+shift*dy;
              assert.equal(Sim.groundAt(m,px,py),z+i*.25,id+' 踏面长度应为半格');
              assert.equal(Sim.terrainAt(m,px,py)===1,i>0&&i<6,id+' 平台与楼梯边界');
            }
            if(i===6)break;
            const stop=Sim.rayStop(m,ax,ay,z+i*.25+.125,dx,dy,0,.6);
            assert.ok(Math.abs(stop-.25)<1e-6,id+' 射线需命中半格立面');
          }
        } else if(!stopped&&d===1.5&&m.terrain[y][x]!==2) {
          Object.assign(p,{x:x+.5,y:y+.5,a:Math.atan2(dy,dx)});
          Sim.step(s,{forward:1},1);
          assert.equal(toCell(m,p),k,id+' 断崖可误穿');
          Object.assign(p,{x:u+.5,y:v+.5,a:Math.atan2(-dy,-dx)});
          const hp=p.hp;
          for(let i=0;i<60 && toCell(m,p)!==k;i++)Sim.step(s,{forward:1},1/60);
          assert.equal(toCell(m,p),k,id+' 高台边缘仍有空气墙');
          assert.ok(Sim.foot(m,p)>z+1,id+' 越过边缘时不能瞬移落地');
          Sim.step(s,{},.8);
          assert.equal(Sim.foot(m,p),z,id+' 应落到地面');
          assert.equal(p.hp,hp);
          stopped=true; cliffs++;
        }
      }
    }
    assert.ok(stopped,id);
  }
  assert.equal(stairLanes,Object.values(graphs).reduce((n,g)=>n+g.counts[1]/3,0));
  if(show)console.log({stairLanes,ladderFaces,cliffs});
});
test('挂梯可转向实弹射击，停住与慢爬均使用移动散布，离梯恢复',()=>{
  for(const id of ['school','tower']){
    const m=Maps[id],key=graphs[id].keys.find(k=>m.terrain[Math.floor(k/m.w)][k%m.w]===2);
    const x=key%m.w,y=Math.floor(key/m.w);
    const [dx,dy]=dirs.find(([i,j])=>!m.grid[y+j][x+i] && m.elev[y+j][x+i]===m.elev[y][x]+1.5);
    for(const aim of [false,true])for(const forward of [0,.25]){
      const s=Sim.create('survival',id,5,'attack',17,'easy'),p=s.player;
      Object.assign(p,{x:x+.5+dx*.27,y:y+.5+dy*.27,a:Math.atan2(dy,dx)});
      const ammo=p.ammo;
      Sim.step(s,{forward,turn:Math.PI,aim,fire:true},1/60);
      assert.ok(p.onLadder && p.moving<.5);
      assert.equal(p.ammo,ammo-1);
      assert.equal(p.lastShot.spread,Sim.spread({...p,onLadder:false,moving:1,bloom:0}));
      assert.ok(p.lastShot.shotEye>m.elev[y][x]+.5);
      Object.assign(p,{...m.spawn,bloom:0});
      Sim.step(s,{aim},1/60);
      assert.equal(p.onLadder,false);
      assert.ok(p.spread<p.lastShot.spread);
    }
  }
});
test('教室课桌、分层中庭与主楼梯保持可用，梯子中段有真实高度',()=>{
  const {school,tower}=Maps;
  assert.deepEqual(school.grid.slice(14,19).map(r=>r[13]),[9,14,3,15,10]);
  assert.equal(school.grid[14][6],4);
  assert.ok(game.Textures.height('school',4)<.6);
  for(const m of [school,tower]) {
    for(const key of graphs[m.id].keys) {
      const x=key%m.w,y=Math.floor(key/m.w);
      if(m.terrain[y][x]!==2)continue;
      for(const [dx,dy] of dirs) {
        if(m.grid[y+dy][x+dx]||m.elev[y+dy][x+dx]-m.elev[y][x]!==1.5)continue;
        const sample=d=>Sim.foot(m,{x:x+.5+d*dx,y:y+.5+d*dy});
        const a=sample(0),b=sample(.27),c=sample(.55);
        assert.ok(a<b&&b<c&&c-a===1.5,m.id+' 梯面高度 '+key);
      }
    }
  }
  for(const [x,y,dx,dy,z] of [[6,15,1,0,0],[6,23,1,0,0],[5,11,0,-1,1.5],[5,27,0,1,1.5]]) {
    for(let i=0;i<=6;i++) {
      assert.equal(tower.grid[y+i*dy][x+i*dx],0);
      assert.equal(tower.elev[y+i*dy][x+i*dx],z+[0,0,0,.25,.75,1.25,1.5][i]);
    }
  }
});
test('学校两层，实走首间教室至南北楼梯、二层教室再返回出生点',()=>{
  const m=Maps.school;
  assert.deepEqual([...new Set(graphs.school.keys
    .filter(k=>m.terrain[Math.floor(k/m.w)][k%m.w]!==1)
    .map(k=>m.elev[Math.floor(k/m.w)][k%m.w]))].sort(),[0,1.5]);
  for(const sign of [-1,1]){
    const s=Sim.create('bio','school',7,'attack',6,'normal');
    s.timer=120;
    const p=s.player;
    const path=[[3,16],[3,16+4*sign],[14,16+4*sign],[14,16+2*sign],
      [17,16+2*sign],[17,16+9*sign],[10,16+9*sign],[10,16+12*sign]];
    for(const [x,y] of path.slice(1).concat(path.slice(0,-1).reverse())) {
      const a=x+.5,b=y+.5;
      p.a=Math.atan2(b-p.y,a-p.x);
      for(let frame=0;frame<300&&Math.hypot(a-p.x,b-p.y)>.05;frame++)Sim.step(s,{forward:1},1/60);
      assert.ok(Math.hypot(a-p.x,b-p.y)<.06,'到达 '+x+','+y);
      assert.equal(Sim.foot(m,p),Math.abs(16-y)>=8?1.5:0,'上下楼 '+x+','+y);
    }
  }
});
