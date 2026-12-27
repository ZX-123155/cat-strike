// 在真实 Chromium Canvas 上隔离验证光幕、状态特效和图标，不使用截图文件做基准。
'use strict';
const path = require('node:path');
const { chromium } = require('playwright-core');

async function check() {
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    const page=await browser.newPage();
    await page.setContent('<canvas id="world"></canvas><canvas id="radar" width="160" height="160"></canvas>');
    for(const name of ['maps','art','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim','render']) {
      await page.addScriptTag({path:path.resolve(__dirname,'../game',name+'.js')});
    }
    await require('./fixture20.cjs').mount(page);
    const result=await page.evaluate(renderCases);
    console.log('像素渲染测试通过',result);
  } finally {
    await browser.close();
  }
}

function renderCases() {
  const requirePixel=(ok,label)=>{ if(!ok) throw new Error(label); };
  // 反复读回会让 Chromium 途中切换 Canvas 后端，枪械缩放的像素取整会相差一列。
  // 让基线、目标与遮挡帧从第一帧起就在相同的读回后端渲染。
  document.getElementById('world').getContext('2d',{alpha:false,willReadFrequently:true});
  function read(el) {
    return new Uint32Array(el.getContext('2d').getImageData(0,0,el.width,el.height).data.buffer);
  }
  function frame(s) {
    View.draw(s,480,270,false,false);
    View.map(s);
    return [read(document.getElementById('world')),read(document.getElementById('radar'))];
  }
  function changed(a,b) {
    let n=0;
    for(let i=0;i<a.length;i++) if(a[i]!==b[i]) n++;
    return n;
  }
  function compareGate(s) {
    const cuts=s.barriers, on=frame(s);
    s.barriers=null;
    const off=frame(s);
    s.barriers=cuts;
    return [changed(on[0],off[0]),changed(on[1],off[1])];
  }
  function cover(s,x) {
    // 生成等高的实墙，排除二层平台上方实际可见的光幕。
    s.map=Object.assign({},s.map,{elev:null,terrain:null,grid:s.map.grid.map(row=>{const copy=row.slice();copy[x]=2;return copy;})});
  }

  const stamps=new Set();
  for(const id of ['speed','crit','regen','health','damage','blast','burn','slow','poison','haste','leech','reload']) {
    const icon=Art.icon(id), p=read(icon);
    requirePixel(icon===Art.icon(id) && p.length===1024 && p.some(n=>n) && p.some(n=>!n),id);
    requirePixel(p.every(n=>!(n>>>24)||(n>>>24)===255),'图标含半透明像素 '+id);
    stamps.add(p.join(','));
  }
  requirePixel(stamps.size===12,'重复升级图标');
  const recruits=['medic','flamer','elite','toxic','frost'], poses=new Set();
  for(const kind of recruits) {
    const walk=new Set();
    for(let f=0;f<4;f++) {
      const cv=Art.sprite(kind,f,1), pix=read(cv);
      requirePixel(cv.width===40 && cv.height===40 && pix.some(n=>n) && pix.some(n=>!n),kind+' 角色尺寸');
      requirePixel(pix.every(n=>!(n>>>24)||(n>>>24)===255),kind+' 边缘透明度');
      walk.add(pix.join(','));
      if(!f) poses.add(pix.join(','));
    }
    requirePixel(walk.size>=3,kind+' 缺少迈步动作');
  }
  requirePixel(poses.size===recruits.length && !poses.has(read(Art.sprite('grunt',0,1)).join(',')),'图鉴造型重复');

  let views=0;
  for(const id of ['mill','isle']) for(const side of ['attack','defend']) {
    const s=Sim.create('bomb',id,5,side,123);
    requirePixel(s.phase==='buy' && s.timer===10 && s.barriers.length===2,'备战初始化');
    s.actors=[];
    const facing=s.player.a, baseline=frame(s)[0];
    s.time=.25;
    const animated=frame(s)[0];
    requirePixel(changed(baseline,animated)>100,'光幕静止');
    for(const turn of [-.4,0,.4]) {
      s.player.a=facing+turn;
      const [world,radar]=compareGate(s);
      requirePixel(world>300 && radar>80,'缺少光幕 '+[id,side,turn,world,radar]);
      views++;
    }
    s.player.a=facing;
    s.phase='fight';
    requirePixel(compareGate(s).every(n=>n===0),'战斗期残留光幕');
    s.phase='buy';
    cover(s,side==='attack'?6:s.map.w-7);
    requirePixel(compareGate(s)[0]===0,'实墙透光');
  }
  const round=Sim.create('bomb','mill',5,'attack',456);
  Sim.step(round,{},10);
  requirePixel(round.phase==='fight' && !round.barriers,'十秒后光幕未撤除');

  const s=Sim.create('survival','dock',5,'attack',789);
  s.barriers=[8,s.map.w-8];s.phase='buy';
  s.map={...s.map,elev:null,terrain:null,grid:s.map.grid.map((r,y)=>r.map((v,x)=>y===10&&x>=2&&x<12?0:v))};
  requirePixel(compareGate(s).every(n=>n===0),'生存误画光幕');
  const a=s.actors[0];
  Object.assign(s.player,{x:3.5,y:10.5,a:0});
  Object.assign(a,{x:7.5,y:10.5,kind:'grunt',charge:0});
  s.actors=[a];s.phase='fight';
  const base=frame(s)[0];
  for(const tag of ['burn','slow','poison']) {
    a[tag]=1;
    requirePixel(changed(base,frame(s)[0])>8,'缺少状态 '+tag);
    a[tag]=0;
  }
  s.player.critFlash=.2;
  requirePixel(changed(base,frame(s)[0])>8,'缺少暴击准星');
  s.player.critFlash=0;
  s.effects=[{kind:'blast',x:a.x,y:a.y,life:.19}];
  requirePixel(changed(base,frame(s)[0])>20,'缺少爆炸环');
  s.effects=[];
  for(const kind of ['flamer','toxic','frost','sniper']) {
    a.kind=kind;
    const rest=frame(s)[0];
    a.charge=.35;
    const windup=frame(s)[0];
    requirePixel(changed(rest,windup)>25,kind+' 未显示蓄力告警');
    const laser=changed(rest.subarray(210*480),windup.subarray(210*480))>0;
    requirePixel(laser===(kind==='sniper'),kind+' 狙击激光错位');
    a.charge=0;
  }
  for(const kind of ['medic','grunt']) {
    a.kind=kind;
    const normal=frame(s)[0];
    a.healTarget=kind==='medic'?3:null;
    a.healFx=.53;
    const healing=frame(s)[0];
    requirePixel(changed(normal,healing)>25,kind+' 未显示医疗十字');
    a.healFx=.09;
    requirePixel(changed(healing,frame(s)[0])>25,kind+' 医疗十字未移动');
    a.healFx=0;a.healTarget=null;
  }
  s.actors=[];
  const empty=frame(s)[0];
  s.actors=[a];a.kind='elite';
  const [enhanced,miniature]=frame(s);
  requirePixel(enhanced.includes(0xff46e3ff) && miniature.includes(0xff46e3ff),'精英金色标志缺失');
  function width(pix) {
    let left=480,right=0;
    for(let i=0;i<pix.length;i++) if(pix[i]!==empty[i]) {
      left=Math.min(left,i%480);right=Math.max(right,i%480);
    }
    return right-left+1;
  }
  const larger=width(enhanced)/width(base);
  requirePixel(larger>1.15 && larger<1.55,'精英体型错误 '+larger);
  cover(s,5);
  const blocked=frame(s)[0];
  a.burn=a.slow=a.poison=1;a.healFx=.3;
  s.effects=[{kind:'blast',x:a.x,y:a.y,life:.19}];
  for(const kind of recruits) {
    a.kind=kind;a.charge=Sim.enemies[kind].windup||0;
    requirePixel(changed(blocked,frame(s)[0])===0,kind+' 墙后特效透出');
  }
  return {icons:stamps.size,views,effects:5,recruits:poses.size,eliteWidth:larger.toFixed(2)};
}
check().catch(e=>{console.error(e);process.exitCode=1;});
