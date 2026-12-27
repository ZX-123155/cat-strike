// 桌面分屏不能被当成竖握手机。以真实指针和编辑入口核对坐标轴。
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const home=path.resolve(__dirname,'..'),out=path.join(home,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(home,'dist','cat-strike.html'))).href;
const issues=[];
const sizes=[[1300,1333],[1300,1301],[1300,1300],[1300,1299],[810,1080],[620,870],[1366,768]];
const wait=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
const state=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
async function geometry(p,w,h,rot){
  const actual=await p.evaluate(()=>{
    const b=id=>document.getElementById(id).getBoundingClientRect();
    const r=b('root'),hud=b('stats'),radar=b('radar'),pause=b('pause');
    return {rot:document.getElementById('root').classList.contains('rotated'),
      inside:r.x>=-.5&&r.y>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5,
      centered:Math.abs((hud.right+hud.left)/2-innerWidth/2)<2,
      upright:radar.x<pause.x&&radar.y<innerHeight/4&&hud.width>hud.height};
  });
  assert.equal(actual.rot,rot,w+'×'+h+' 方向错误 '+JSON.stringify(actual));
  assert(actual.inside);
  if(!rot)assert(actual.centered&&actual.upright);
}
async function lobbyGeometry(p,screen,safe) {
  const view=await p.evaluate(([sel,keep])=>{
    const root=document.querySelector('#root'),panel=document.querySelector('#panel');
    const rot=innerHeight>innerWidth;
    const isHome=sel==='#home',node=document.querySelector(isHome?'#modes .mode':'#panel');
    const box=node.getBoundingClientRect();
    const controls=Array.from(document.querySelectorAll(sel+' button')).filter(el=>el.offsetHeight);
    const bad=controls.filter(el=>{
      const r=el.getBoundingClientRect();
      const mid=document.elementFromPoint((r.left+r.right)*.5,(r.top+r.bottom)*.5);
      return r.left<-.5||r.right>innerWidth+.5||r.top<keep-.5||r.bottom>innerHeight+.5||!el.contains(mid);
    }).map(el=>el.outerHTML.slice(0,76));
    return {turn:root.classList.contains('rotated'),rot,bad,
      inside:root.clientWidth===Math.max(innerWidth,innerHeight)&&root.clientHeight===Math.min(innerWidth,innerHeight),
      wide:rot?box.height>box.width:box.width>box.height,
      overflow:!isHome&&[panel.scrollWidth-panel.clientWidth,panel.scrollHeight-panel.clientHeight],
      grid:!isHome&&getComputedStyle(panel.querySelector('.content')).gridTemplateColumns.split(' ').length,
      size:[node.offsetWidth,node.offsetHeight,controls.length]};
  },[screen,safe]);
  const why=screen+' '+JSON.stringify(p.viewportSize())+' '+JSON.stringify(view);
  assert.equal(view.turn,view.rot,why);
  assert(view.inside&&view.wide,why);
  assert.deepEqual(view.bad,[],why);
  if(view.overflow){assert.equal(view.grid,2,why);assert(view.overflow[0]<=1&&view.overflow[1]<=2,why);}
  return view.size;
}
// 直接点击真实控件，核对竖握、设备旋转、胶囊遮挡、进入对局和退出时的布局一致性。
async function mobileLobby(b,host) {
  const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},offline:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>issues.push(e.message));
  const gap=host?47:0;
  if(host) await p.addInitScript(()=>{
    window.xhs={miniTool:{
      async getLaunchOptions(){return {miniToolEnv:{buildVersion:9550000}};},
      async getWindowInfo(){return {safeArea:{top:22,bottom:innerHeight-12},menuButtons:{capsule:{bottom:47,width:110,height:36}}};}
    }};
  });
  const tap=sel=>p.locator(sel).tap();
  const size=async(width,height)=>{
    await p.setViewportSize({width,height});
    await p.waitForFunction(([w,h])=>{
      const root=document.getElementById('root');
      return root.clientWidth===Math.max(w,h)&&root.clientHeight===Math.min(w,h)
        &&root.classList.contains('rotated')===(h>w);
    },[width,height]);await wait(p);
  };
  try {
    await p.goto(entry);await p.waitForFunction(()=>typeof render_game_to_text==='function');
    if(host)await p.waitForFunction(()=>getComputedStyle(document.getElementById('root')).getPropertyValue('--left')==='47px');
    for(const [w,h] of [[390,844],[320,568],[768,1024],[412,460]]){
      await size(w,h);
      const first=await lobbyGeometry(p,'#home',gap);
      if(w===390&&!host)await p.screenshot({path:path.join(out,'lobby21-turn.png')});
      for(const mode of ['bio','bomb','survival']){
        await tap('[data-mode='+mode+']');
        const panels=await lobbyGeometry(p,'#panel',gap);
        const map=p.locator('[data-choice=map]').last(),val=await map.getAttribute('data-value');
        await map.tap();
        await size(h,w);
        const upright=await lobbyGeometry(p,'#panel',gap);
        if(!host) assert.deepEqual(panels,upright,'同尺寸的横屏选图页应保持一致');
        assert.equal((await state(p)).config.map,val);
        if(w===390&&!host)await p.screenshot({path:path.join(out,'setup21-'+mode+'.png')});
        await tap('header [data-cmd=back]');
        const returned=await lobbyGeometry(p,'#home',gap);
        if(!host)assert.deepEqual(returned,first);
        if(w===390&&!host&&mode==='bio')await p.screenshot({path:path.join(out,'lobby21.png')});
        await size(w,h);
      }
    }
    await size(390,844);
    await tap('#settings');await wait(p);
    assert.equal((await state(p)).screen,'settings');await tap('[data-setting=cancel]');
    await tap('[data-mode=survival]');await tap('[data-cmd=start]');
    await p.waitForFunction(()=>JSON.parse(render_game_to_text()).steps>3);
    await geometry(p,390,844,true);
    await tap('#pause');await tap('[data-cmd=home]');assert.equal((await state(p)).screen,'home');
    await lobbyGeometry(p,'#home',gap);
  } finally {await p.close();}
}
async function run(b,touch){
  const p=await b.newPage({isMobile:touch,hasTouch:touch,viewport:touch?{width:390,height:844}:{width:1300,height:1333},offline:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(8500);
  p.on('pageerror',e=>issues.push(e.message));
  await p.goto(entry);await p.waitForFunction(()=>typeof render_game_to_text==='function');
  await p.locator('[data-mode=survival]').click();
  await p.locator('[data-value=easy]').click();
  await p.locator('[data-cmd=start]').click();
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).steps>3);
  const steps=touch?[[390,844],[844,390],[768,1024],[1300,1333]]:sizes;
  for(const [w,h] of steps){
    await p.setViewportSize({width:w,height:h});await wait(p);
    if(!touch && w===1300 && h===1333)await p.screenshot({path:path.join(out,'orientation15-'+(process.argv[3]||'desktop')+'.png')});
    await geometry(p,w,h,touch&&w<h*.85);
    if(touch)continue;
    const pre=await state(p);
    await p.mouse.move(w*.42,h*.43);await p.mouse.down({button:'right'});
    await p.mouse.move(w*.48,h*.43,{steps:3});await p.mouse.up({button:'right'});await wait(p);
    const after=await state(p);
    assert(after.player.a>pre.player.a+.06,'向右拖动应向右转身');
    assert(Math.abs(after.player.pitch-pre.player.pitch)<.005,'水平转身不应改变俯仰');
  }
  if(!touch){
    await p.setViewportSize({width:1300,height:1333});await wait(p);
    await p.locator('#pause').click();await p.locator('#panel [data-cmd=settings]').click();await wait(p);
    assert(await p.evaluate(()=>!document.getElementById('root').classList.contains('rotated')));
  }
  await p.close();
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{await mobileLobby(b,false);await mobileLobby(b,true);await run(b,false);await run(b,true);assert.deepEqual(issues,[]);console.log('手机大厅、三种选图、旋转、胶囊区、战斗往返、桌面七种宽高、方向轴与按键编辑通过。');}
  finally{await b.close();}
})().catch(e=>{console.error(e,issues);process.exitCode=1;});
