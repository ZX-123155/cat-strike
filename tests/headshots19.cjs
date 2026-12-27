// 用实际页面的 Web Audio 和 Canvas 验证音色、爆头图层与准星。临时靶位不写入游戏。
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(root,'game/index.html'))).href;
async function audition(rate) {
  // 浏览器按实际采样率渲染游戏的源节点、滤波和增益。时间偏移只用于把各次试听分开。
  const ctx=new OfflineAudioContext(1,Math.round(rate*6.8),rate);
  let at=0;
  const fake={get currentTime(){return at;},sampleRate:rate,destination:ctx.destination,state:'running',
    suspend(){return Promise.resolve();},resume(){return Promise.resolve();}};
  for(const key of ['createBuffer','createBufferSource','createBiquadFilter','createGain','createOscillator']){
    fake[key]=ctx[key].bind(ctx);
  }
  const save=window.AudioContext,rng=Math.random;
  let seed=761;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  window.AudioContext=function(){return fake;};
  try{Sfx.unlock();}finally{window.AudioContext=save;Math.random=rng;}
  Sfx.toggle();Sfx.play('headKill');at=.38;Sfx.toggle();
  const ids=['hit','headHit','headKill'];
  for(let i=0;i<6;i++){
    at=.65+i*.68;
    if(i>2)Sfx.play('pistol');
    Sfx.play(ids[i%3]);
  }
  for(let i=0;i<30;i++){
    at=4.96+i*.044;
    Sfx.play('smg');Sfx.play(i%7===6?'headKill':'headHit');
  }
  const a=(await ctx.startRendering()).getChannelData(0);
  function meter(begin,finish) {
    const j=Math.round(begin*rate),last=Math.round(finish*rate);
    let sq=0,top=0,crossings=0;
    for(let i=j;i<last;i++){
      sq+=a[i]*a[i];
      top=Math.max(top,Math.abs(a[i]));
      if(i>j&&a[i]*a[i-1]<0)crossings++;
    }
    return {peak:+top.toFixed(5),rms:+Math.sqrt(sq/(last-j)).toFixed(5),crossings};
  }
  const parts=ids.map((id,i)=>{const t=.65+i*.68;return {id,...meter(t,t+.18),tail:meter(t+.165,t+.31).rms};});
  const samples=a.slice(Math.round(rate*.56),Math.round(rate*4.65));
  const pcm=new Int16Array(samples.length);
  for(let i=0;i<samples.length;i++)pcm[i]=Math.round(32767*samples[i]);
  let binary='';
  const bytes=new Uint8Array(pcm.buffer);
  if(rate===48000)for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {rate,parts,mute:meter(0,.345),total:meter(0,6.8),rapid:meter(4.95,6.8),samples:btoa(binary)};
}
function writeWav(samples,rate){
  const data=Buffer.from(samples,'base64'),header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(36+data.length,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);
  header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(data.length,40);
  fs.writeFileSync(path.join(out,'headshots19.wav'),Buffer.concat([header,data]));
}

async function inspect(flat) {
  const world=document.getElementById('world'),sheet=document.createElement('canvas');
  const ctx=sheet.getContext('2d');
  sheet.width=990;sheet.height=958;
  ctx.imageSmoothingEnabled=false;ctx.fillStyle='#10223f';ctx.fillRect(0,0,sheet.width,sheet.height);
  await document.fonts.ready;
  const check=(condition,why)=>{if(!condition)throw new Error(why);};
  const draw=(s,h=270,aim=false)=>{
    View.draw(s,480,270,aim,false,h);
    return new Uint32Array(world.getContext('2d').getImageData(0,0,world.width,h).data.buffer);
  };
  function card(i,name){
    const x=10+490*(i%2),y=10+316*Math.floor(i/2);
    ctx.fillStyle='#223f63';ctx.fillRect(x,y,480,36);
    ctx.font='20px Fusion, sans-serif';ctx.fillStyle='#ffdb53';ctx.fillText('0'+(i+1),x+10,y+25);
    ctx.fillStyle='#ffffee';ctx.fillText(name,x+48,y+25);ctx.drawImage(world,x,y+36,480,270);
  }
  function scenario(mode,hp,zone,weapon='pistol',behind=false){
    const s=Sim.create(mode,mode==='bomb'?'mill':'dock',5,'attack',321,'normal'),p=s.player;
    if(mode!=='survival')Sim.step(s,{},10);
    const a=s.actors.find(a=>a.team!==p.team);
    s.actors.forEach((b,i)=>Object.assign(b,{x:1.5+i%4,y:2.5+Math.floor(i/4),cd:12}));
    const w=Sim.weapons[weapon];
    p.stock[weapon]={ammo:w.mag,reserve:w.mag*4};
    if(!p.owned.includes(weapon))p.owned.push(weapon);
    Object.assign(p,{x:4.5,y:10.5,a:0,weapon});p.slots[w.slot]=weapon;
    Object.assign(a,{x:p.x+3,y:p.y,a:Math.PI,hp,maxHp:Math.max(hp,100),armor:0,protectedUntil:0});
    if(behind)Object.assign(s.actors.find(b=>b!==a&&b.team!==p.team),{x:2.5,y:10.5});
    if(mode==='bomb')s.map={...s.map,grid:s.map.grid.map((r,y)=>r.map((v,x)=>x>=3&&x<=9&&y===10?0:v))};
    p.pitch=Sim.aimAt(s,a,zone);
    Sim.step(s,{fire:true,aim:weapon==='sniper'},1/60);
    check(p.lastShot&&p.lastShot.zone===zone,mode+' '+weapon+' '+zone+' '+JSON.stringify(p.lastShot));
    return s;
  }
  const body=scenario('survival',400,'body'),hit=scenario('survival',400,'head');
  const kill=scenario('survival',65,'head'),bomb=scenario('bomb',100,'head','rifle',true);
  const bio=scenario('bio',45,'head','pistol'),scope=scenario('survival',110,'head','sniper');
  const tests=[body,hit,kill,bomb,bio,scope];
  const titles=['身体命中','头部命中 · 金色碎光','爆头击杀 · 猫耳勋章','爆破 · 身后仍有近敌','生化 · 爆头击倒','狙击镜 · 保留十字线'];
  const cases=[];
  for(const [i,s] of tests.entries()){
    const aim=s===scope;
    const start=s.time;
    s.time=start+.071;
    if(i>=2)check(s.headMedal&&s.headMedal.kills===1,'无勋章 '+titles[i]);
    for(const h of [180,225,270]){
      const q=s.headBurst,m=s.headMedal;
      s.headBurst=s.headMedal=null;
      draw(s,h,aim);draw(s,h,aim);const base=draw(s,h,aim);
      s.headBurst=q;
      const impact=draw(s,h,aim);
      s.headMedal=m;
      const final=draw(s,h,aim);
      let spark=0,medal=0;
      for(let k=0;k<base.length;k++){
        if(impact[k]!==base[k])spark++;
        if(final[k]!==impact[k])medal++;
        const x=k%world.width-world.width/2,y=Math.floor(k/world.width)-Math.round(h*.494);
        if(Math.abs(x)<5&&Math.abs(y)<5)check(base[k]===final[k],'影响准星 '+titles[i]);
      }
      check(i?spark>8:spark===0,'命中光效 '+h+' '+titles[i]+' '+spark+' '+base.findIndex((v,j)=>impact[j]!==v));
      check(i>=2?medal>300:medal===0,'勋章 '+h+' '+titles[i]+' '+medal+' '+final.findIndex((v,j)=>impact[j]!==v));
      cases.push({i,h,spark,medal});
    }
    card(i,titles[i]);
    s.time=start;
  }
  const masked=scenario('survival',400,'head');
  masked.map={...masked.map,grid:masked.map.grid.map(row=>{const r=row.slice();r[6]=1;return r;})};
  const wall=draw(masked);
  masked.headBurst=null;
  const other=draw(masked);check(wall.every((x,i)=>x===other[i]),'弹着点穿墙');
  const frames=new Set();
  const m=kill.headMedal;
  kill.headBurst=null;kill.player.lastShot=null;
  for(let i=0;i<18;i++){
    kill.time=m.time+i/60;
    const current=draw(kill);
    kill.headMedal=null;const off=draw(kill);kill.headMedal=m;
    frames.add(current.reduce((sum,x,j)=>sum+(x!==off[j]),0));
  }
  check(flat?frames.size===1:frames.size>4,'减少动态效果与展开帧 '+frames.size);
  return {cases,stages:frames.size,sheet:sheet.toDataURL().split(',')[1]};
}

// 真实点击一次开火，通过页内正式事件进入爆头反馈，停帧检查常用屏幕和战场控件的相对位置。
async function handsOn(browser,errors,finish) {
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6500);
  try{
    await page.goto(entry);await page.waitForFunction(()=>window.View&&window.Sfx&&Achievements.ready());
    await require('./fixture20.cjs').mount(page);
    await page.evaluate(last=>{
      const create=Sim.create,step=Sim.step,play=Sim.onSound;
      window.fxLog=[];
      Sim.onSound=id=>{fxLog.push(id);play(id);};
      Sim.create=(...args)=>{
        args[4]=321;
        const s=window.fxRange=create(...args),p=s.player;
        s.actors=s.actors.slice(0,last?1:2);
        s.units=[p,...s.actors];
        const a=s.actors[0];Object.assign(a,{x:p.x+3,y:p.y,hp:5,cd:25});
        if(!last)Object.assign(s.actors[1],{x:p.x-1.6,y:p.y,cd:25});
        p.pitch=Sim.aimAt(s,a,'head');
        return s;
      };
      Sim.step=(s,keys,dt)=>{
        if(!keys.fire||s.headMedal)return;
        step(s,keys,1/60);
        if(s.phase==='fight')step(s,{},.08);
      };
    },finish);
    await page.locator('[data-mode=survival]').tap();
    await page.locator('[data-cmd=start]').tap();
    await page.locator('[data-act=fire]').tap();
    await page.waitForFunction(()=>fxRange.headMedal);
    const audio=await page.evaluate(()=>fxLog);
    assert.equal(audio.filter(id=>id==='headKill').length,1);
    assert(!audio.includes('hit')&&!audio.includes('kill'));
    if(finish){
      await page.waitForSelector('.wc-badge');await page.waitForTimeout(330);
      const same=await page.evaluate(()=>{
        const badge=document.querySelector('.wc-badge'),canvas=document.createElement('canvas');
        canvas.width=badge.width;canvas.height=badge.height;
        const ctx=canvas.getContext('2d');
        ctx.imageSmoothingEnabled=false;ctx.drawImage(Art.icon('headMedal'),108,0,48,48);
        const target=ctx.getImageData(108,0,48,48).data,actual=badge.getContext('2d').getImageData(108,0,48,48).data;
        return {t:fxRange.time,kill:fxRange.headMedal.time,wrong:target.reduce((n,a,i)=>n+Number(!!target[(i&~3)+3]&&a!==actual[i]),0)};
      });
      await page.screenshot({path:path.join(out,'headshots19-clear.png')});
      assert.equal(same.wrong,0,'最后一击清波未采用爆头勋章 '+JSON.stringify(same));
      await page.waitForSelector('[data-good=refresh]');
      return;
    }
    const checks=[];
    for(const [width,height] of [[844,390],[390,844],[568,320],[320,568],[768,1024],[1024,768],[1300,1333]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const row=await page.evaluate(()=>{
        const controls=[...document.querySelectorAll('#touch button,#stick,#special,#mission,#notice,#vitals,#ammo')].filter(e=>e.offsetWidth)
          .map(e=>({id:e.id||e.dataset.act,r:e.getBoundingClientRect()}));
        const root=document.getElementById('root'),rotated=root.classList.contains('rotated');
        const canvas=document.getElementById('world'),r=canvas.getBoundingClientRect();
        const checks=[];
        for(const h of [180,225,270]){
          View.draw(fxRange,root.clientWidth,root.clientHeight,false,false,h);
          const w=canvas.width;
          const pixels=new Uint32Array(canvas.getContext('2d').getImageData(0,0,w,h).data.buffer);
          const bad=new Set();
          let found=0;
          for(let j=0;j<pixels.length;j++){
            if(pixels[j]!==0xff4024ac)continue;
            const u=(j%w+.5)/w,v=(Math.floor(j/w)+.5)/h;
            const x=r.left+r.width*(rotated?1-v:u),y=r.top+r.height*(rotated?u:v);
            for(const k of controls)if(x>=k.r.left&&x<=k.r.right&&y>=k.r.top&&y<=k.r.bottom)bad.add(k.id);
            found++;
          }
          checks.push({h,found,bad:Array.from(bad)});
        }
        return checks;
      });
      if(width===844)await page.screenshot({path:path.join(out,'headshots19-touch.png')});
      checks.push(...row.map(check=>({width,height,...check})));
    }
    const bad=checks.filter(c=>!c.found||c.bad.length);
    assert.deepEqual(bad,[],'爆头徽章与默认控件重叠 '+JSON.stringify(bad));
    console.log('触屏实射、爆头声音及 '+checks.length+' 组控件位置通过');
  }finally{await page.close();}
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  const errors=[];
  try{
    for(const flat of [false,true]){
      const page=await b.newPage({offline:true,reducedMotion:flat?'reduce':'no-preference'});
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(entry);await page.waitForFunction(()=>window.Sfx&&window.View&&Achievements.ready());
      await require('./fixture20.cjs').mount(page);
      const {samples,...sound}=await page.evaluate(audition,flat?44100:48000);
      console.log(sound);
      assert.equal(sound.mute.peak,0);assert(sound.total.peak<1);
      assert(sound.parts[1].crossings>sound.parts[0].crossings*1.5);
      assert(sound.parts[2].tail>.001&&sound.parts[0].tail===0&&sound.parts[1].tail===0);
      if(samples)writeWav(samples,sound.rate);
      const image=await page.evaluate(inspect,flat);
      console.log(flat?'静态':'动态',image.stages,'帧',image.cases.length,'个场景',image.cases.filter(v=>v.h===270));
      fs.writeFileSync(path.join(out,flat?'headshots19-reduced.png':'headshots19.png'),Buffer.from(image.sheet,'base64'));
      await page.close();
    }
    await handsOn(b,errors,false);
    await handsOn(b,errors,true);
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
