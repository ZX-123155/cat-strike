// 用同一套当前画面渲染两个版本的人机位置。只读旧提交，脚本不进入游戏包。
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const {load}=require('./squad13.cjs');
const {before,course,observe}=require('./formation19.cjs');
const root=path.resolve(__dirname,'..');
function sample(S,scene,second) {
  const s=course(S,scene,'grunt',0),p=s.player;
  p.owned.push('mg');
  p.slots.primary=p.weapon='mg';
  p.stock.mg={ammo:60,reserve:0};
  S.step(s,{},second);
  const count=observe(s.actors,p,S,s.map);
  assert.equal(s.actors.length,10);
  assert.equal(count.count,10);
  assert.equal(s.phase,'fight');
  return {count,s:JSON.parse(JSON.stringify(s))};
}
async function sheet(frames) {
  await document.fonts.load('20px Fusion');
  const world=document.getElementById('world'),sheet=document.createElement('canvas');
  sheet.width=1200;sheet.height=1026;
  const ctx=sheet.getContext('2d',{alpha:false});
  ctx.imageSmoothingEnabled=false;
  const fill=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const text=(msg,x,y,size,color,align='left')=>{
    ctx.textAlign=align;ctx.fillStyle=color;ctx.font=size+'px Fusion,"Microsoft YaHei",sans-serif';
    ctx.fillText(msg,x,y);
  };
  const yellow='#ffce48',mint='#71efd6',light='#eef8ff',blue='#a4c1df';
  fill('#0a182e',0,0,sheet.width,sheet.height);
  fill(yellow,20,19,6,32);
  text('队形对照',39,47,32,light);
  text('10 名普通兵从同一列出发   /   中等难度   /   同一视角',1180,43,20,blue,'right');
  for(let i=0;i<frames.length;i++){
    const {s,count}=frames[i],p=s.player,now=i%2===1;
    const x=now?608:16,y=68+Math.floor(i/2)*453;
    const tile=now?mint:yellow;
    fill('#19324d',x,y,576,437);
    text(now?'1.9.0':'1.8.0',x+14,y+28,24,tile);
    text(i<2?'开阔地   6 秒':'窄巷出口   10 秒',x+560,y+27,20,light,'right');
    s.units=[p,...s.actors];
    View.draw(s,576,252,false,false,252);
    ctx.drawImage(world,x,y+40,576,252);
    // 俯视图按相同比例画每格。玩家朝左，红点为全体敌人，横线只标记准星方向。
    const k=16,px=x+12,py=y+309,ox=q=>Math.round(px+(q-2)*k),oy=q=>Math.round(py+(q-7)*k);
    fill('#091d34',px,py,320,112);
    for(let r=7;r<=13;r++)for(let c=2;c<=21;c++){
      fill(s.map.grid[r][c]?'#405c78':'#102744',ox(c),oy(r),15,15);
    }
    for(let a=px;a<ox(p.x);a+=8)fill('#92b3cf',a,oy(p.y),4,1);
    for(const a of s.actors){
      fill('#491f31',ox(a.x)-5,oy(a.y)-5,10,10);
      fill('#ff7e62',ox(a.x)-4,oy(a.y)-4,8,8);
      fill('#ffd3a6',ox(a.x)-3,oy(a.y)-3,4,2);
    }
    for(let j=0;j<6;j++)fill(mint,ox(p.x)-7+2*j,oy(p.y)-j,2,2*j+2);
    text('同线受挡',x+350,y+345,20,blue);
    text(count.line+' 人',x+558,y+345,24,light,'right');
    text('互相靠近',x+350,y+392,20,blue);
    text(count.close+' 人',x+558,y+392,24,light,'right');
  }
  text('红点是敌人，绿色箭头是玩家。上方为游戏画面，下方为同帧俯视位置。',20,1001,19,blue);
  text('固定靶场  /  同一随机种子',1180,1001,18,blue,'right');
  return sheet.toDataURL().split(',')[1];
}
(async()=>{
  const old=before(),now=load(),shots=[];
  for(const [scene,time] of [['open',6],['exit',10]]){
    for(const S of [old,now])shots.push(sample(S,scene,time));
  }
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    const page=await b.newPage({offline:true,reducedMotion:'reduce'});
    await page.goto(pathToFileURL(path.join(root,'game','index.html')).href);
    await page.waitForFunction(()=>window.View&&window.Achievements&&Achievements.ready());
    const img=await page.evaluate(sheet,shots);
    fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
    fs.writeFileSync(path.join(root,'artifacts','lineup19.png'),Buffer.from(img,'base64'));
    console.table(shots.map(row=>row.count));
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
