// 断网验收进化图标、枪模和实际战场。默认读离线成品，--source 单独加载本机模块。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'artifacts');

async function check() {
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  const failures=[];
  try {
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    page.on('pageerror',e=>failures.push(String(e)));
    await page.route(/^https?:/,route=>{failures.push(route.request().url());return route.abort();});
    if(process.argv[2]==='--source'){
      await page.setContent('<canvas id="world"></canvas><canvas id="radar" width="160" height="160"></canvas>');
      for(const name of ['maps','art','rogue-art','boss-art','growth','rogue','engineer','bounty',
        'bosses','treasures','evolution','gadgets','market','evo-art','sim','render','charms']){
        await page.addScriptTag({path:path.join(root,'game',name+'.js')});
      }
    }else{
      const file=process.argv[2]||path.join(root,'dist','cat-strike.html');
      await page.goto(pathToFileURL(path.resolve(file)).href);
      await page.waitForFunction(()=>document.getElementById('loading').hidden);
    }
    const {report,images,errors}=await page.evaluate(inspect);
    fs.mkdirSync(output,{recursive:true});
    for(const [name,data] of Object.entries(images)){
      const png=Buffer.from(data.split(',')[1],'base64');
      fs.writeFileSync(path.join(output,'evo-art16-'+name+'.png'),png);
    }
    console.log('进化武器像素检查',report);
    assert.deepEqual(failures.concat(errors),[]);
  }finally{await browser.close();}
}

function inspect(){
  const ids=Object.keys(Evolution.recipes).filter(id=>id!=='rocket'),errors=[],images={};
  const report={icons:0,models:0,frames:0,clear:0,flashes:0,knife:0,combat:0};
  function ok(value,message){if(!value)errors.push(message);}
  function pixels(cv){
    return new Uint32Array(cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.buffer);
  }
  function diff(a,b,shape=false){
    let n=0;
    for(let i=0;i<a.length;i++)if(shape?!!a[i]!==!!b[i]:a[i]!==b[i])n++;
    return n;
  }
  function board(w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const g=cv.getContext('2d');g.imageSmoothingEnabled=false;
    g.fillStyle='#13233d';g.fillRect(0,0,w,h);
    g.textAlign='center';g.textBaseline='middle';g.font='bold 18px "Microsoft YaHei",sans-serif';
    return g;
  }
  function title(g,s,x,y,c='#ffde65'){
    g.fillStyle=c;g.fillText(s,x,y);
  }
  function stamp(g,cv,x,y,i,knife=false){
    g.fillStyle=i%2?'#96d2ef':'#c6ebff';g.fillRect(x,y,328,180);
    g.drawImage(cv,knife?56:76,45,164,90,x,y,328,180);
  }
  function frame(id,phase,recoil,aim,ammo,reserve){
    const c=EvoArt.weapon(id,phase,recoil,aim,ammo,reserve),a=pixels(c);
    const label=[id,phase,recoil,aim,ammo,reserve].join('/');
    ok(c.width===240&&c.height===135,label+' 尺寸');
    ok(a.filter(Boolean).length>780,label+' 武器像素太少');
    ok(a.every(z=>!z||(z>>>24)===255),label+' 半透明边缘');
    let blocked=false;
    for(let y=62;y<=74;y++)if(a.subarray(y*240+115,y*240+126).some(Boolean))blocked=true;
    ok(!blocked,label+' 遮挡准星');
    report.frames++;
    return {c,a};
  }
  // 将静止枪身向右上逐像素配准。只有平移、没有枪口反馈时会找到零差异的偏移。
  function muzzle(id,aim,n){
    const rest=pixels(EvoArt.weapon(id,0,0,aim,n));
    const fired=pixels(EvoArt.weapon(id,0,1,aim,n));
    let least=Infinity;
    for(let dx=0;dx<=7;dx++)for(let up=0;up<=11;up++){
      let extra=0;
      for(let y=40;y<=100;y++)for(let x=60;x<206;x++){
        if(fired[y*240+x]&&!rest[(y+up)*240+x-dx])extra++;
      }
      least=Math.min(least,extra);
    }
    ok(least>=(aim?12:35),[id,aim,n].join('/')+' 缺少独立枪焰 '+least);
    report.flashes++;
  }
  const gallery=board(1810,44+ids.length*185),actions=board(1810,44+ids.length*185);
  const names=['初始','进化','瞄准','射击','换弹'];
  for(const [j,key] of names.entries()){
    title(gallery,key,302+j*333,22);
    title(actions,['最大后坐','回落','瞄准射击','取出弹匣','装填到位'][j],302+j*333,22);
  }
  const icons=new Set(),models=new Set(),sights=new Set();
  for(const [i,id] of ids.entries()){
    const row=Evolution.recipes[id],icon=EvoArt.icon(id),a=pixels(icon),base=Art.icon(id);
    const y=44+i*185,cap=Sim.weapons[id].mag;
    ok(icon.width===32&&icon.height===32&&icon===EvoArt.icon(id),id+' 图标缓存');
    ok(Art.icon('evo:'+id)===icon,id+' 商店或武器槽引用');
    ok(a.some(v=>!v)&&a.filter(Boolean).length>175&&a.every(v=>!v||v>>>24===255),id+' 图标透明度');
    ok(diff(a,pixels(base),true)>66,id+' 图标轮廓与原版过近');
    icons.add(a.join());
    for(const g of [gallery,actions]){
      title(g,row.name,68,y+17,row.color);g.drawImage(icon,18,y+32,100,100);
      g.drawImage(base,19,y+138,32,32);g.drawImage(icon,64,y+138,32,32);g.drawImage(icon,105,y+144,20,20);
    }
    const original=Art.weapon(id,0,0,0,cap),old=pixels(original);
    stamp(gallery,original,138,y,i,!cap);
    const poses=cap?[[0,0,0],[0,0,1],[0,.9,0],[.5,0,0]]:[[0,0,0],[0,.25,0],[0,.66,0],[0,1,0]];
    let idle;
    for(const [j,[phase,kick,aim]] of poses.entries()){
      const {c,a}=frame(id,phase,kick,aim,phase?0:cap-(kick&&cap?1:0),cap);
      stamp(gallery,c,138+(j+1)*333,y,i,!cap);
      if(!j){
        models.add(a.join());idle=a;
        ok(diff(a,old,true)>240,id+' 枪身轮廓与原版过近');
      }else ok(diff(a,idle)>270,id+' 动作缺失 '+names[j+1]);
      if(aim)sights.add(a.join());
    }
    const phases=cap?[[0,1,0],[0,.33,0],[0,1,1],[.37,0,0],[.81,0,0]]:
      [[0,1,0],[0,.8,0],[0,.6,0],[0,.4,0],[0,.2,0]];
    for(const [j,[phase,kick,aim]] of phases.entries()){
      const {c}=frame(id,phase,kick,aim,phase?0:Math.max(0,cap-1),cap);
      stamp(actions,c,138+j*333,y,i,!cap);
    }
    if(!cap){
      const swings=new Set();
      for(let j=0;j<=12;j++)swings.add(frame(id,0,j/12,0,0,0).a.join());
      report.knife=swings.size;ok(swings.size===13,'挥刀帧不足');
      for(let j=0;j<5;j++){
        title(gallery,['初始','进化','回刀','横切','出刀'][j],138+333*j+39,y+22,'#345279');
        title(actions,['出刀','横切','横切','回刀','回刀'][j],138+333*j+39,y+22,'#345279');
      }
      continue;
    }
    // 按瞄准量和后坐力组合检查中心 11×13 的透明区域。短炮左右管分别核对。
    for(const n of id==='shorty'?[0,1]:[cap-1])for(let j=0;j<=8;j++)for(let k=0;k<=12;k++){
      const cv=EvoArt.weapon(id,0,k/12,j/8,n,cap);
      const center=cv.getContext('2d').getImageData(115,62,11,13);
      ok(!new Uint32Array(center.data.buffer).some(Boolean),[id,j,k,n].join('/')+' 过渡遮挡');
      report.clear++;
    }
    for(const aim of [0,1]){
      muzzle(id,aim,cap-1);
      if(id==='shorty')muzzle(id,aim,0);
      const recoil=new Set();
      for(const kick of [.1,.3,.6,.85,1]){
        const {a}=frame(id,0,kick,aim,cap-1,cap);recoil.add(a.join());
      }
      ok(recoil.size>=4,id+' 后坐分帧不足');
    }
    const reloads=new Set();
    for(const t of [.1,.28,.5,.72,.9])reloads.add(frame(id,t,0,0,0,cap).a.join());
    ok(reloads.size===5,id+' 换弹阶段重复');
    if(id==='sheriff'||id==='shorty'){
      const rounds=new Set();
      for(let n=0;n<=cap;n++)rounds.add(frame(id,0,0,0,n,0).a.join());
      ok(rounds.size===cap+1,id+' 弹位未跟随余弹');
      const low=frame(id,.81,0,0,0,1).a,full=frame(id,.81,0,0,0,cap).a;
      ok(diff(low,full)>20,id+' 备弹未反映到弹位');
    }
    ok(diff(frame(id,0,0,0,cap,cap).a,idle)===0,id+' 动作结束仍有残影');
  }
  ok(EvoArt.icon('rocket',0,0)===Art.icon('rocket'),'临时武器图标错误');
  ok(!diff(pixels(EvoArt.weapon('rocket',0,0,0,4,0,0,0)),pixels(Art.weapon('rocket',0,0,0,4))),'临时武器枪模错误');
  report.icons=icons.size;report.models=models.size;
  ok(ids.length===10&&icons.size===10&&models.size===10&&sights.size===9,'图标、枪模或瞄具重复');
  images.gallery=gallery.canvas.toDataURL();images.actions=actions.canvas.toDataURL();

  // 相同战场逐把补齐配方，三档分辨率对照进化前后。狙击远瞄单独核对全屏冰镜。
  const live=board(970,5*274+2),aimed=board(970,5*274+2);
  const world=document.getElementById('world');
  function view(s,aim,h){
    View.draw(s,960,540,aim,false,h);
    return pixels(world);
  }
  for(const [i,id] of ids.entries()){
    const s=Sim.create('survival','dock',5,'attack',70),p=s.player,row=Evolution.recipes[id];
    s.actors=[];s.units=[p];
    Object.assign(p,{x:3.5,y:10.5,a:0,money:5000});
    if(!p.owned.includes(id)){s.phase='buy';Sim.buy(s,id);s.phase='fight';}
    p.weapon=id;
    const sizes=[180,225,270],original=sizes.map(h=>view(s,false,h)),scoped=view(s,true,270);
    s.rogue.levels[row.skill]=1;s.rogue.levels[row.round]=1;s.treasures.levels[row.relic]=1;
    ok(Evolution.sync(s).includes(id)&&Evolution.has(s,id),id+' 配方未进化');
    for(const [j,h] of sizes.entries()){
      const after=view(s,false,h);
      ok(diff(original[j],after)>500,id+' 战场未显示进化模型 '+h);
    }
    const x=2+i%2*484,y=2+Math.floor(i/2)*274;
    live.drawImage(world,x,y,480,270);
    if(id==='knife')p.shot=.09;
    const after=view(s,true,270);
    ok(diff(scoped,after)>260,id+' 进化瞄具或挥刀未显示');
    aimed.drawImage(world,x,y,480,270);
    for(const g of [live,aimed]){
      g.fillStyle='#13233d';g.fillRect(x+8,y+8,104,30);title(g,row.name,x+60,y+23,row.color);
    }
    report.combat++;
  }
  images.live=live.canvas.toDataURL();images.aim=aimed.canvas.toDataURL();
  return {report,images,errors};
}
check().catch(err=>{console.error(err);process.exitCode=1;});
