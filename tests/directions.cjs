// 离线图集和视角集成测试。人物的位置、朝向只在隔离页面内设置。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const base=path.resolve(__dirname,'..'), output=path.join(base,'artifacts');

function inspect() {
  function check(ok,label) {if(!ok) throw new Error(label);}
  function pixels(canvas) {
    return new Uint32Array(canvas.getContext('2d').getImageData(0,0,40,40).data.buffer);
  }
  function board(w,h) {
    const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
    const g=sheet.getContext('2d');g.imageSmoothingEnabled=false;
    g.fillStyle='#112643';g.fillRect(0,0,w,h);
    g.font='19px Fusion,sans-serif';g.textAlign='center';g.textBaseline='middle';
    return g;
  }
  const kinds=Object.keys(Sim.enemies).concat(['human','hero','zombie','mother']);
  const sheet=board(980,62+96*kinds.length);
  const seenRear=new Set();
  let frames=0;
  for(let dir=0;dir<8;dir++) {
    sheet.fillStyle='#ffe765';sheet.fillText('DIR '+dir,190+dir*104,30);
  }
  for(let i=0;i<kinds.length;i++) {
    const kind=kinds[i],team=['human','hero'].includes(kind)?0:['zombie','mother'].includes(kind)?2:1;
    sheet.fillStyle='#fffedd';sheet.fillText(kind,74,105+96*i);
    const poses=new Set();
    for(let dir=0;dir<8;dir++) {
      const walk=new Set();
      for(let f=0;f<4;f++) {
        const label=kind+' '+dir+' '+f, cv=Art.sprite(kind,f,team,dir);
        check(cv===Art.sprite(kind,f,team,dir),label+' 未复用缓存');
        if(!dir) check(cv===Art.sprite(kind,f,team),label+' 缺省正面变化');
        const data=pixels(cv);
        check(cv.width===40 && cv.height===40 && data.some(n=>n) && data.some(n=>!n),label+' 尺寸或透明度错误');
        check(data.every(n=>!(n>>>24)||(n>>>24)===255),label+' 出现半透明边缘');
        if(kind!=='drone') check(data.subarray(1560).some(n=>n),label+' 脚底未对齐');
        if(dir>4) {
          const other=pixels(Art.sprite(kind,f,team,8-dir));
          check(data.every((pixel,n)=>pixel===other[n+39-(n%40)*2]),label+' 左右镜像错位');
        }
        const stamp=data.join(',');
        walk.add(stamp);frames++;
        if(!f) {
          poses.add(stamp);
          if(dir===4) seenRear.add(stamp);
          const x=145+dir*104, y=60+i*96;
          sheet.fillStyle=i%2?'#a3daf4':'#ffe8a8';sheet.fillRect(x,y,90,90);
          sheet.drawImage(cv,x+5,y+5,80,80);
        }
      }
      check(walk.size>=3,kind+' '+dir+' 缺少四帧步态或旋翼动作');
    }
    check(poses.size===8,kind+' 缺少独立朝向');
  }
  check(seenRear.size===kinds.length,'背面装备重复');

  // 从地图中的同一位置看八个朝向，校验实际提交给画布的兵种和视图索引。
  const s=Sim.create('survival','dock',5,'attack',13), a=s.actors[0];
  s.actors=[a];s.units=[s.player,a];
  Object.assign(s.player,{x:3.5,y:10.5,a:0});
  Object.assign(a,{x:6.5,y:10.5,kind:'shield',shield:95});
  const drawn=[], make=Art.sprite;
  Art.sprite=(kind,f,team,dir)=>{drawn.push([kind,dir]);return make(kind,f,team,dir);};
  const views=board(960,540);
  for(let dir=0;dir<8;dir++) {
    a.a=Math.PI-dir*Math.PI/4;
    check(View.direction(a,s.player)===dir,'坐标方向错误 '+dir);
    drawn.length=0;
    View.draw(s,480,270,false,false);
    check(drawn.some(d=>d[0]==='shield' && d[1]===dir),'盾未破损时切错贴图 '+dir);
    views.drawImage(document.getElementById('world'),120,45,240,180,dir%4*240,Math.floor(dir/4)*270,240,180);
    views.fillStyle='#ffdf53';views.fillText('SHIELD '+dir,dir%4*240+120,Math.floor(dir/4)*270+220);
  }
  a.shield=0;drawn.length=0;
  View.draw(s,480,270,false,false);
  check(drawn.some(d=>d[0]==='grunt'),'盾破损后仍在显示盾牌');
  Art.sprite=make;
  return {kinds:kinds.length,frames,sheet:sheet.canvas.toDataURL(),views:views.canvas.toDataURL()};
}

async function run() {
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  const errors=[];
  try {
    const page=await browser.newPage({offline:true});
    page.on('pageerror',e=>errors.push(String(e)));
    await page.route(/^https?:/,r=>{errors.push('意外网络请求');return r.abort();});
    await page.goto(pathToFileURL(path.join(base,'game','index.html')).href);
    await page.waitForFunction(()=>document.getElementById('loading').hidden);
    await require('./fixture20.cjs').mount(page);
    await page.evaluate(()=>document.fonts.ready);
    const {kinds,frames,sheet,views}=await page.evaluate(inspect);
    assert.deepEqual(errors,[]);
    fs.mkdirSync(output,{recursive:true});
    for(const [name,image] of [['directions',sheet],['directions-shield-fixture',views]]) {
      fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(image.split(',')[1],'base64'));
    }
    console.log('八方向图集与实景角度校验通过',{kinds,frames});
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
