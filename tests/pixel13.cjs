// 1.3 像素验收。可传入最终单页路径，在 file:// 且网络断开的环境执行同一组检查。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium} = require('playwright-core');
const root=path.resolve(__dirname,'..'), output=path.join(root,'artifacts');

async function check() {
  const browser=await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'chrome', headless:true});
  const errors=[];
  try {
    const page=await browser.newPage({offline:true,viewport:{width:568,height:320},hasTouch:true});
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,route=>{errors.push('意外网络请求');return route.abort();});
    if(process.argv[2]) {
      await page.goto(pathToFileURL(path.resolve(process.argv[2])).href);
      await page.waitForFunction(()=>document.getElementById('loading').hidden);
    } else {
      await page.setContent('<canvas id="world"></canvas><canvas id="radar" width="160" height="160"></canvas>');
      for(const name of ['maps','art','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim','charms','render']) {
        await page.addScriptTag({path:path.join(root,'game',name+'.js')});
      }
    }
    await require('./fixture20.cjs').mount(page);
    const {report,images}=await page.evaluate(inspect);
    assert.deepEqual(errors,[]);
    fs.mkdirSync(output,{recursive:true});
    for(const [name,data] of Object.entries(images)) {
      fs.writeFileSync(path.join(output,'pixel13-'+name+'.png'),Buffer.from(data.split(',')[1],'base64'));
    }
    console.log('1.3 像素验收通过',report);
  } finally {await browser.close();}
}

function inspect() {
  function ok(value,message) {if(!value) throw Error(message);}
  function pixels(c) {
    return new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer);
  }
  function diff(a,b) {
    let n=0;
    for(let i=0;i<a.length;i++) if(a[i]!==b[i]) n++;
    return n;
  }
  function board(w,h) {
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;
    g.fillStyle='#13243e';g.fillRect(0,0,w,h);
    g.font='bold 15px monospace';g.textAlign='center';
    return g;
  }
  const report={},images={};
  const guns=['pistol','sheriff','shorty','frenzy','smg','mg','hmg','rocket'];
  const items=['chain','thorns','magnet','ammo','freeze','nuke','crate'];
  const gallery=board(1128,512);
  const icons=new Set();
  for(const [i,id] of guns.concat(items).entries()) {
    const x=i%8*140+4,y=Math.floor(i/8)*130+4;
    const c=Art.icon(id),data=pixels(c);
    ok(c===Art.icon(id)&&c.width===32&&c.height===32,id+' 图标缓存或尺寸错误');
    ok(data.filter(n=>n).length>170 && data.some(n=>!n) && data.every(n=>!n||(n>>>24)===255),id+' 图标透明度');
    icons.add(data.join(','));
    gallery.fillStyle='#c7ebff';gallery.fillRect(x,y,136,102);
    gallery.drawImage(c,x+17,y+3,96,96);gallery.drawImage(c,x+112,y+76,20,20);
    gallery.fillStyle='#fff4ba';gallery.fillText(id,x+68,y+122);
  }
  ok(icons.size===guns.length+items.length,'出现重复图标'); report.icons=icons.size;
  let frames=0;
  for(const [i,kind] of ['runner','bomber'].entries()) {
    const angles=new Set();
    for(let dir=0;dir<8;dir++) {
      const poses=new Set();
      for(let f=0;f<4;f++) {
        const c=Art.sprite(kind,f,1,dir),data=pixels(c),id=kind+' '+dir+' '+f;
        ok(c===Art.sprite(kind,f,1,dir)&&c.width===40&&c.height===40,id+' 精灵缓存或尺寸');
        ok(data.every(n=>!n||(n>>>24)===255)&&data.subarray(1560).some(n=>n),id+' 边缘透明度或脚底');
        if(dir>4) {
          const right=pixels(Art.sprite(kind,f,1,8-dir));
          ok(data.every((n,k)=>n===right[k+39-2*(k%40)]),id+' 镜像');
        }
        poses.add(data.join(','));frames++;
        if(f===0) angles.add(data.join(','));
        if(f===dir%4) {
          const x=4+dir*140,y=267+i*122;
          gallery.fillStyle=i?'#ffe8b0':'#bbebff';gallery.fillRect(x,y,136,116);
          gallery.drawImage(c,x+12,y+1,112,112);
        }
      }
      ok(poses.size===4,kind+' 方向 '+dir+' 步态数 '+poses.size);
    }
    ok(angles.size===8,kind+' 朝向重复');
  }
  report.frames=frames;
  images.gallery=gallery.canvas.toDataURL();
  const gear=board(1218,40+guns.length*133);
  const poses=[['HIP',0,0,0],['AIM',0,0,1],['FIRE',0,.9,0],['RELOAD',.5,0,0]];
  for(const [i,[title]] of poses.entries()) {
    gear.fillStyle='#fff4ba';gear.fillText(title,245+i*276,26);
  }
  const still=new Set(),aimed=new Set();
  for(const [i,id] of guns.entries()) {
    const cap=Sim.weapons[id].mag,y=35+i*133;
    gear.fillStyle='#b6d6f1';gear.fillRect(4,y,100,129);
    gear.drawImage(Art.icon(id),7,y+2,96,96);gear.fillStyle='#13243e';gear.fillText(id,54,y+115);
    let idle;
    for(const [j,[title,phase,recoil,aim]] of poses.entries()) {
      const x=110+j*276;
      const stamp=Art.weapon(id,phase,recoil,aim,phase?1:cap-(recoil?1:0));
      const data=pixels(stamp);
      ok(stamp.width===240 && stamp.height===135 && data.filter(n=>n).length>850,id+' 武器图层');
      if(!j) { idle=data;still.add(data.join(',')); }
      else ok(diff(idle,data)>(id==='rocket'&&phase?80:120),id+' 缺少动作或余弹变化 '+title);
      if(aim) {
        aimed.add(data.join(','));
        for(let y=64;y<=72;y++) ok(!data.subarray(240*y+116,240*y+125).some(n=>n),id+' 挡住准星');
      }
      gear.fillStyle=i%2?'#9cd7f6':'#bee9ff';gear.fillRect(x,y,270,129);
      gear.drawImage(stamp,60,49,180,86,x,y,270,129);
      if(id==='rocket'&&phase) {
        gear.fillStyle='#13243e';gear.fillText('1 / 5',x+40,y+22);
      }
    }
    if(['rocket','sheriff','shorty'].includes(id)) {
      const chambers=new Set();
      for(let n=0;n<=cap;n++) chambers.add(pixels(Art.weapon(id,0,0,0,n)).join(','));
      ok(chambers.size===cap+1,id+' 弹位不随余弹更新');
      if(id!=='rocket') {
        const a=pixels(Art.weapon(id,.81,0,0,0,1));
        ok(diff(a,pixels(Art.weapon(id,.81,0,0,0,cap)))>20,id+' 未按备弹数装填');
      }
    }
  }
  ok(still.size===guns.length&&aimed.size===guns.length,'第一人称武器重复');
  report.weapons=still.size;images.gear=gear.canvas.toDataURL();
  const world=document.getElementById('world'), radar=document.getElementById('radar');
  // 固定读回路径，避免 Chromium 多次读取后切换 GPU/CPU 时雷达三角形边缘的舍入差。
  radar.getContext('2d',{willReadFrequently:true});
  world.getContext('2d',{alpha:false,willReadFrequently:true});
  const previews=board(968,822);
  function battle(count=0) {
    const s=Sim.create('survival','dock',5,'attack',32);
    s.map={...s.map,elev:null,terrain:null,grid:s.map.grid.map((row,y)=>row.map((v,x)=>+(x===0||y===0||x===s.map.w-1||y===s.map.h-1)))};
    s.actors=s.actors.slice(0,count);
    s.units=[s.player,...s.actors];
    Object.assign(s.player,{x:3.5,y:10.5,a:0});
    s.actors.forEach((a,i)=>Object.assign(a,{x:6.3+i*.25,y:10.5+i*.6,kind:i?'bomber':'runner',a:Math.PI}));
    return s;
  }
  function draw(s,index,quality=270) {
    View.draw(s,568,320,false,false,quality);View.map(s);
    if(index!=null) {
      const x=2+index%2*484,y=2+Math.floor(index/2)*274;
      previews.drawImage(world,x,y,480,270);
      if(!index) {
        previews.fillStyle='#112742db';previews.fillRect(x+4,y+4,114,114);
        previews.drawImage(radar,x+4,y+4,114,114);
      }
    }
    return pixels(world);
  }
  function kit(s,id) {
    s.player.stock[id]={ammo:Sim.weapons[id].mag,reserve:id==='rocket'?0:50};
    s.player.weapon=id;
  }
  const empty=battle(),old=draw(empty);
  delete empty.drops;delete empty.freeze;delete empty.effects;delete empty.projectiles;
  ok(!diff(old,draw(empty)),'旧局字段缺失时显示异常');
  const fixture=battle();
  const stash=['ammo','freeze','nuke','crate'];
  const cases={
    chain:{kind:'chain',x:6.5,y:9.7,z:.32,tx:7.1,ty:11.3,tz:.5,max:.22,life:.18},
    thorns:{kind:'thorns',fromPlayer:true,x:3.25,y:10,z:.35,tx:6.6,ty:9.6,tz:.35,max:.22,life:.15},
    mirror:{kind:'chain',toPlayer:true,x:7.1,y:11.3,z:.33,tx:3.5,ty:10.5,tz:.35,life:.12,max:.22},
    detonation:{kind:'detonation',x:6.5,y:10.1,z:.38,radius:1.5,duration:.4,life:.27},
    rocket:{kind:'rocket',x:7,y:10.1,z:.4,a:0,age:.17,life:1.6,vx:22,vy:0,vz:.25}
  };
  const sizes={};
  for(const wall of [false,true]) {
    if(wall) fixture.map.grid.forEach(row=>{row[5]=2;});
    for(const quality of [180,225,270]) {
      const bare=draw(fixture,null,quality),mini=pixels(radar),stamps=new Set();
      for(const kind of stash) {
        fixture.drops.push({kind,x:7,y:9.8,life:4});
        const n=diff(bare,draw(fixture,null,quality));
        const mark=pixels(radar);
        ok(wall?n===0:n>60,kind+' 地面遮挡 '+n);
        ok(diff(mini,mark)>40,kind+' 缺少雷达标识');
        stamps.add(mark.join(','));
        if(!wall&&quality===180) sizes[kind]=n;
        fixture.drops[0].life=0;
        const residual=diff(bare,draw(fixture,null,quality)),blip=diff(mini,pixels(radar));
        ok(!residual&&!blip,kind+' 过期残留 '+[quality,residual,blip]);
        fixture.drops.length=0;
      }
      ok(stamps.size===4,'雷达图案不能区分');
      for(const [key,e] of Object.entries(cases)) {
        const list=e.kind==='rocket'?fixture.projectiles:fixture.effects;
        list.push({...e});
        const n=diff(bare,draw(fixture,null,quality));
        ok(wall?n===0:n>25,key+' 特效可见性 '+n);
        if(!wall&&quality===180) sizes[key]=n;
        list[0].life=0;
        ok(!diff(bare,draw(fixture,null,quality)),key+' 过期残留');
        list.length=0;
      }
    }
  }
  report.at180=sizes;
  const edge=battle();
  edge.player.y=11;
  edge.map.grid.forEach((row,i)=>{if(i>=11) row[5]=2;});
  const unlit=draw(edge);
  edge.drops.push({kind:'crate',x:6.5,y:11,life:5});
  const lit=draw(edge);
  let left=0,right=0;
  for(let i=0;i<lit.length;i++) if(lit[i]!==unlit[i]) {
    if(i%world.width<world.width/2) left++;else right++;
  }
  ok(left>100 && !right,'墙角漏光 '+left+' / '+right);
  report.corner={left,right};
  const loot=battle();
  loot.drops=stash.map((kind,i)=>({kind,x:5.6+i*.17,y:9.3+i*.79,life:6}));
  kit(loot,'sheriff');draw(loot,0);
  const close=battle(2);
  const [runner,bomber]=close.actors;
  kit(close,'frenzy');
  Object.assign(runner,{x:5.1,y:9.73});
  Object.assign(bomber,{x:4.95,y:10.9});
  const idle=draw(close);runner.shot=.11;
  const slash=draw(close);
  ok(diff(slash,idle)>50,'缺少疾行兵刀痕');
  runner.target=0;ok(!diff(slash,draw(close)),'疾行兵误绘弹迹');
  bomber.charge=.15;
  const warm=draw(close);
  bomber.charge=.76;
  const hot=draw(close,1);
  ok(diff(slash,warm)>150&&diff(warm,hot)>100,'自爆预警进度错误');
  close.map.grid.forEach(row=>{row[4]=2;});
  const block=draw(close);bomber.charge=runner.shot=0;
  ok(!diff(block,draw(close)),'墙后出现近战预警');
  const arc=battle(2);
  kit(arc,'shorty');
  Object.assign(arc.actors[0],{x:6.5,y:9.7});
  Object.assign(arc.actors[1],{x:7.1,y:11.3});
  arc.effects=[cases.chain,cases.thorns];draw(arc,2);
  const live=board(968,1100),integrated=[];
  for(const [i,id] of guns.entries()) {
    const s=battle(2),p=s.player,w=Sim.weapons[id];
    s.freezeAt=s.time;s.freeze=8;
    Object.assign(s.actors[0],{x:9.5,y:10.5,hp:2000,maxHp:2000,kind:'grunt'});
    Object.assign(s.actors[1],{x:10.5,y:9.3,hp:2000,maxHp:2000,kind:'runner'});
    if(id==='rocket') {
      s.drops.push({kind:'crate',x:p.x,y:p.y,life:10});
      Sim.step(s,{},1/60);
    } else if(id!=='pistol') {
      p.money=5000;s.phase='buy';Sim.buy(s,id);s.phase='fight';
    }
    ok(p.weapon===id && p.ammo===w.mag,id+' 未成功装备');
    const hip=draw(s);
    live.drawImage(world,2+i%2*484,2+Math.floor(i/2)*274,480,270);
    Sim.step(s,{aim:true},1/60);
    View.draw(s,568,320,p.zoom,false,270);
    ok(p.zoom && diff(hip,pixels(world))>5000,id+' 未开镜');
    Sim.step(s,{fire:true},1/60);
    ok(p.ammo===w.mag-1 && p.shot>0 && diff(hip,draw(s))>300,id+' 开火反馈');
    if(id==='rocket') {
      ok(!p.reserve && s.projectiles.some(q=>q.kind==='rocket'),'火箭未发射');
      Sim.step(s,{reload:true},.11);
      ok(!p.reload && p.ammo===4,'火箭筒错误装填');
      const shot=draw(s,3),q=s.projectiles.pop();
      ok(q&&diff(shot,draw(s))>40,'在途火箭不可见');
      s.projectiles.push(q);
      Sim.step(s,{},.18);
      ok(s.effects.some(q=>q.kind==='detonation') && p.lastShot.zone==='blast','缺少火箭爆炸');
    } else {
      Sim.step(s,{reload:true},w.load*.5);
      ok(p.reload>.4 && p.reload<.6 && diff(hip,draw(s))>350,id+' 换弹动画');
      Sim.step(s,{},w.load*.55);
      ok(!p.reload && p.ammo===w.mag,id+' 未完成装填');
    }
    integrated.push(id);
  }
  report.live=integrated;images.live=live.canvas.toDataURL();
  const stop=battle(2);kit(stop,'hmg');
  // 超出近敌示警半径，仅比较时停边框。近敌爪印在时停中隐藏的行为由 alert19 单测。
  Object.assign(stop.actors[0],{x:8.7,y:9.6,kind:'drone'});
  Object.assign(stop.actors[1],{x:9.0,y:10.7,kind:'runner'});
  const normal=draw(stop);
  stop.freezeAt=stop.time;stop.freeze=3;
  const stopped=draw(stop,4);
  let frozen=0;
  for(let i=0;i<normal.length;i++) if(stopped[i]!==normal[i]) {
    const x=i%world.width,y=Math.floor(i/world.width);
    ok(x<8||x>=world.width-8||y<8||y>=world.height-8,'时停遮住战场中央');
    frozen++;
  }
  ok(frozen>600,'时停缺少边缘提示');report.frozen=frozen;
  stop.time+=.83;
  const later=draw(stop);
  // 只比较目标，避免把解冻时边框淡出或枪身摆动算成敌人移动。
  const targetRegion=frame=>frame.subarray(10*world.width,135*world.width)
    .filter((v,i)=>i%world.width>=120&&i%world.width<350);
  const moved=stopped.findIndex((n,i)=>n!==later[i]);
  report.firstMovement=moved<0?null:[moved%world.width,Math.floor(moved/world.width)];
  ok(!diff(targetRegion(stopped),targetRegion(later)),'时停时目标仍在移动 '+report.firstMovement);
  stop.freeze=0;stop.aiTime+=.83;
  ok(diff(targetRegion(later),targetRegion(draw(stop)))>200,'解冻后目标姿态不变');
  const tiny=battle(1);kit(tiny,'mg');
  Object.assign(tiny.actors[0],{x:4.65,y:10.1,kind:'bomber',charge:.8});
  tiny.drops=[{kind:'crate',x:6.2,y:11.55,life:7}];
  draw(tiny,5,180);
  report.small=[world.width,world.height];
  ok(world.width===320&&world.height===180,'低画质尺寸错误');
  images.battle=previews.canvas.toDataURL();
  return {report,images};
}
check().catch(error=>{console.error(error);process.exitCode=1;});
