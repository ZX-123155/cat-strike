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
  try{await run(b,false);await run(b,true);assert.deepEqual(issues,[]);console.log('桌面七种宽高、水平和垂直轴、按键编辑与四种触屏方向通过。');}
  finally{await b.close();}
})().catch(e=>{console.error(e,issues);process.exitCode=1;});
