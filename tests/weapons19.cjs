// 从本地源码读取真实枪模、商店图标和战场。在 Git 检出目录可附加 --compare 旧提交号。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');

async function run(){
  const ref=process.argv[2]==='--compare'?process.argv[3]:null;
  const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.route(/^https?:/,route=>{errors.push(route.request().url());return route.abort();});
    await page.setContent('<canvas id="world"></canvas><canvas id="radar" width="160" height="160"></canvas>');
    if(ref){
      assert.match(ref,/^[0-9a-f]{7,40}$/i);
      const content=execFileSync('git',['-c','safe.directory='+root.replace(/\\/g,'/'),'show',ref+':game/art.js'],
        {cwd:root,encoding:'utf8'});
      await page.addScriptTag({content:content+'\nwindow.OldArt=window.Art;'});
    }
    for(const name of ['maps','art','rogue-art','boss-art','growth','rogue','engineer','bounty','bosses',
      'treasures','evolution','gadgets','market','evo-art','sim','render','charms']){
      await page.addScriptTag({path:path.join(root,'game',name+'.js')});
    }
    const result=await page.evaluate(inspect);
    fs.mkdirSync(out,{recursive:true});
    for(const [name,data] of Object.entries(result.sheets)){
      fs.writeFileSync(path.join(out,'weapons19'+name+'.png'),Buffer.from(data.split(',')[1],'base64'));
    }
    console.log('1.9 枪械像素验收',result.report);
    assert.deepEqual(errors.concat(result.errors),[]);
  }finally{await browser.close();}
}

function inspect(){
  const ids=['pistol','sheriff','shorty','frenzy','smg','rifle','mg','hmg','sniper','rocket','launcher'];
  const errors=[],sheets={},report={guns:ids.length,poses:0,flares:0,anchors:0,magazines:0,live:0};
  const world=document.getElementById('world');
  const verify=(value,msg)=>{if(!value&&errors.length<36)errors.push(msg);};
  const pixels=c=>new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer);
  function diff(a,b,shape){
    let count=0;
    for(let i=0;i<a.length;i++)if(shape?!!a[i]!==!!b[i]:a[i]!==b[i])count++;
    return count;
  }
  function sheet(w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const g=cv.getContext('2d');g.imageSmoothingEnabled=false;
    g.fillStyle='#111a35';g.fillRect(0,0,w,h);g.textBaseline='middle';
    g.font='bold 18px "Microsoft YaHei", sans-serif';g.textAlign='center';g.fillStyle='#ffde6e';
    return g;
  }
  function clear(c){
    const data=c.getContext('2d').getImageData(115,62,11,13).data;
    return !new Uint32Array(data.buffer).some(Boolean);
  }
  function near(a,x,y,n){
    for(let j=y-n;j<=y+n;j++)for(let i=x-n;i<=x+n;i++)if(a[j*240+i])return true;
    return false;
  }
  const gallery=sheet(3*488+8,4*278+8),poses=sheet(1580,42+ids.length*150);
  const compare=window.OldArt?sheet(1014,42+ids.length*150):null;
  if(compare){
    compare.fillText('1.8.0',252,22);compare.fillText('1.9.0',760,22);
    report.delta={};
  }
  for(const [i,t] of ['腰射','瞄准','开火','换弹 / 余弹','挂饰'].entries())poses.fillText(t,250+i*294,22);
  function stamp(g,model,x,y,aim,loading){
    g.fillStyle='#bee6fa';g.fillRect(x,y,288,146);
    g.drawImage(model,aim?46:loading?74:96,62,144,73,x,y,288,146);
  }
  function stampIcon(g,model,x,y){
    g.fillStyle='#88c8f4';g.fillRect(x,y,100,146);g.drawImage(model,x+2,y+4,96,96);
    g.drawImage(model,x+13,y+105,32,32);g.drawImage(model,x+65,y+111,20,20);
  }
  function scene(id,index,aim){
    const s=Sim.create('survival','dock',5,'attack',32),p=s.player,gun=Sim.weapons[id];
    s.actors=[];s.units=[p];
    p.stock[id]={ammo:gun.mag,reserve:gun.mag};
    Object.assign(p,{x:3.5,y:10.5,a:0,weapon:id,zoom:aim});
    View.draw(s,960,540,aim,false,270);
    const x=8+(index%3)*488,y=8+Math.floor(index/3)*278;
    verify(world.width===480&&world.height===270,'战场原比例错误');
    gallery.drawImage(world,x,y);
    gallery.fillStyle='#111a35';gallery.fillRect(x+10,y+10,72,96);
    gallery.fillStyle='#ccedff';gallery.fillRect(x+14,y+14,64,64);gallery.drawImage(Art.icon(id),x+14,y+14,64,64);
    gallery.fillStyle='#fff1ad';gallery.fillText(aim?'开镜':gun.name,x+46,y+93);
    report.live++;
  }
  const seen=new Set(),samples={};
  for(const [i,id] of ids.entries()){
    const cap=Sim.weapons[id].mag,icon=Art.icon(id),ip=pixels(icon),y=42+i*150;
    const draw=(a=0,k=0,n=cap,phase=0,reserve=cap)=>Art.weapon(id,phase,k,a,n,reserve);
    const base=pixels(draw()),n=ip.filter(Boolean).length;
    samples[id]=base;
    verify(icon===Art.icon(id)&&icon.width===32&&icon.height===32&&n>170&&n<850,id+' 图标缓存 / 边界');
    verify(ip.every(v=>!v||v>>>24===255)&&base.every(v=>!v||v>>>24===255),id+' 出现半透明像素');
    seen.add(ip.join(','));
    stampIcon(poses,icon,2,y);stamp(poses,draw(),106,y);stamp(poses,draw(1),400,y,true);
    stamp(poses,draw(0,1,cap-1),694,y);stamp(poses,draw(0,0,1,.48),988,y,false,id!=='rocket');
    const charm=sheet(240,135);
    charm.clearRect(0,0,240,135);charm.drawImage(draw(),0,0);
    window.Achievements={equipped:()=>8};
    Charms.hang(charm,{time:1,player:{weapon:id,moving:0}},0,0,240,135,false,0);
    delete window.Achievements;
    verify(diff(pixels(charm.canvas),base)>70,id+' 缺少挂饰');
    stamp(poses,charm.canvas,1282,y);
    scene(id,i,false);
    if(compare){
      const old=OldArt.weapon(id,0,0,0,cap),previous=pixels(old),prevIcon=OldArt.icon(id);
      const delta=[diff(previous,base),diff(previous,base,true),diff(pixels(prevIcon),ip)];
      report.delta[id]=delta;
      verify(delta[0]>450&&delta[1]>60&&delta[2]>100,id+' 与旧版差异不足 '+delta);
      compare.fillStyle='#ffde6e';compare.fillText(Sim.weapons[id].name,50,y+73);
      for(const [x,c,weapon] of [[100,prevIcon,old],[610,icon,draw()]]){
        stampIcon(compare,c,x,y);stamp(compare,weapon,x+104,y);
      }
    }
    let blocked='',unlit='',offGun='';
    for(const n of id==='shorty'?[0,1]:[cap-1])for(let j=0;j<=8;j++){
      const a=j/8,rest=pixels(draw(a,0,n)),baseTip=Art.muzzlePoint(id,a,0,Math.round(a*6),n);
      if(!near(rest,baseTip.x,baseTip.y,2))offGun+=' '+a;
      for(let k=0;k<=12;k++){
        if(!clear(draw(a,k/12,n))&&!blocked)blocked=[n,j,k].join('/');
        report.poses++;
      }
      const dx=Math.round(4*(1-a)),tip=Art.muzzlePoint(id,a,dx,Math.round(-6+6*a),n);
      const shot=pixels(draw(a,1,n));
      let extra=0;
      for(let v=tip.y-28;v<tip.y+9;v++)for(let u=tip.x-31;u<=tip.x+31;u++){
        if(shot[v*240+u]&&!rest[(v+6)*240+u-dx])extra++;
      }
      if(extra<12)unlit+=' '+a;
      report.flares++;
    }
    verify(!blocked,id+' 遮挡准星 '+blocked);
    verify(!unlit,id+' 枪焰不足 '+unlit);
    verify(!offGun,id+' 枪口脱离枪管 '+offGun);
    for(const a of [0,1]){
      const x=a?(id==='pistol'?107:109):(id==='pistol'?154:160);
      const v=a?96:(id==='pistol'?96:95);
      verify(near(pixels(draw(a)),x,v,1),id+' 挂饰脱落 '+a);report.anchors++;
    }
    if(id==='rocket')verify(!diff(base,pixels(draw(0,0,cap,.5))),'火箭筒不能换弹');
    else{
      const clips=new Set();
      for(const phase of [.1,.28,.5,.72,.9]){
        const frame=draw(0,0,0,phase);verify(clear(frame),id+' 装填遮挡准星');
        clips.add(pixels(frame).join(','));report.magazines++;
      }
      verify(clips.size===5,id+' 换弹帧不足');
    }
    if(['launcher','rocket','sheriff','shorty'].includes(id)){
      const chambers=new Set();
      for(let n=0;n<=cap;n++)chambers.add(pixels(draw(0,0,n)).join(','));
      verify(chambers.size===cap+1,id+' 余弹显示不全');
      if(id!=='rocket')verify(diff(pixels(draw(0,0,0,.81,1)),pixels(draw(0,0,0,.81,cap)))>20,id+' 未按备弹装填');
    }
    if(id==='shorty'){
      const left=Art.muzzlePoint(id,0,0,0,0),right=Art.muzzlePoint(id,0,0,0,1);
      verify(right.x-left.x===16&&right.y===left.y,'短炮枪口未按弹位切换');
    }
    verify(!diff(base,pixels(draw())),id+' 动作结束后有残影');
  }
  // 之前的九档开镜已超过姿势缓存容量，轮换时应复用画布，不能串图或影响战斗的随机序列。
  const create=document.createElement,random=Math.random;
  report.extraCanvases=0;report.randomCalls=0;
  document.createElement=function(tag,...args){
    if(tag==='canvas')report.extraCanvases++;
    return create.call(this,tag,...args);
  };
  Math.random=()=>{report.randomCalls++;return random();};
  try{
    for(const id of ids){
      const cap=Sim.weapons[id].mag;
      for(let i=8;i>=0;i--)Art.weapon(id,0,.75,i/8,cap-1,cap);
      if(id!=='rocket')Art.weapon(id,.5,0,0,0,cap);
      verify(!diff(samples[id],pixels(Art.weapon(id,0,0,0,cap,cap))),id+' 轮换后枪身内容不同');
    }
  }finally{document.createElement=create;Math.random=random;}
  verify(!report.extraCanvases&&!report.randomCalls,'热身后创建画布或消耗随机数');
  verify(seen.size===ids.length,'图标重复');
  scene('rifle',ids.length,true);
  sheets['']=gallery.canvas.toDataURL();sheets['-poses']=poses.canvas.toDataURL();
  if(compare)sheets['-compare']=compare.canvas.toDataURL();
  return {report,errors,sheets};
}
run().catch(err=>{console.error(err);process.exitCode=1;});
