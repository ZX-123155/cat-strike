// 本地浏览器验收。菜单、触屏操作与键鼠用真实控件，战场时间固定，保证截图落在同一帧。
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),out=path.resolve(root,'artifacts');
const url=pathToFileURL(path.resolve(root,process.argv[2]||'dist/cat-strike.html')).href;
async function field(browser,width,height,touch){
  const p=await browser.newPage({offline:true,viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  p.setDefaultTimeout(8000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>window.Sim&&window.View&&Achievements.ready());
  await p.evaluate(()=>{
    const original=Sim.create;
    Sim.create=(...args)=>{args[4]=114;return window.live=original(...args);};
    window.step20=Sim.step;
    // 保留游戏的绘制和事件循环，只按测试输入推进模拟。
    Sim.step=()=>{};
    window.recheck=()=>{
      Screens.update(live,false,true);
      View.draw(live,Math.max(innerWidth,innerHeight),Math.min(innerWidth,innerHeight),false,false,270);
      return document.getElementById('floorBadge').innerText;
    };
  });
  const click=q=>touch?p.locator(q).tap():p.locator(q).click();
  const snap=async name=>{
    if(width!==844&&width!==1280)return;
    await p.screenshot({path:path.join(out,name+(touch?'-phone':'')+'.png')});
  };
  const home=async()=>{await click('#pause');await click('[data-cmd=home]');};
  const select=(slot,value)=>click('[data-choice='+slot+'][data-value="'+value+'"]');
  const footprint=()=>p.evaluate(()=>{
    const b=document.getElementById('panel'),bounds=b.getBoundingClientRect(),issues=[];
    if(b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+2)issues.push('panel overflow');
    for(const el of b.querySelectorAll('.packList button,.packHead button,.carrierPick')){
      const r=el.getBoundingClientRect();
      if(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2||r.left<bounds.left-1||
        r.top<bounds.top-1||r.right>bounds.right+1||r.bottom>bounds.bottom+1)issues.push(el.innerText);
    }
    return issues;
  });
  for(const size of [5,10,20]){
    await click('[data-mode=bomb]');await select('size',size);
    await click('[data-cmd=start]');await click(touch?'#special':'#buy');
    assert.deepEqual(await footprint(),[]);
    await click('[data-carry=list]');
    assert.equal(await p.locator('.packList button').count(),size);
    assert.deepEqual(await footprint(),[]);
    if(size===20)await snap('bomb20-select');
    await click('[data-carry=cancel]');await click('[data-carry=list]');
    await click('[data-carry="'+(size-1)+'"]');
    assert.equal(await p.evaluate(()=>live.pack.owner),size-1);
    if(size===20)await snap('bomb20-store');
    await click('[data-carry=list]');await click('[data-carry="0"]');
    assert.equal(await p.evaluate(()=>live.pack.owner),0);
    await click('.shopFoot [data-cmd=back]');
    const receipt=await p.evaluate(()=>{
      step20(live,{},10);
      // 在进攻方出生地外短距离丢包，检查恢复者身份和持包图标。
      step20(live,{forward:1},1.2);
      step20(live,{use:true},.66);
      recheck();
      return {...live.pack};
    });
    assert.equal(receipt.dropped,1);assert(receipt.drop||receipt.picked===1);
    if(size===5)await snap('pack20');
    const pick=await p.evaluate(()=>{
      for(let i=0;i<200&&live.pack&&live.pack.drop;i++)step20(live,{forward:1},1/30);
      recheck();return live.pack&&[live.pack.picked,live.pack.owner];
    });
    assert(pick&&pick[0]===1&&pick[1]>0,JSON.stringify(pick));
    await home();
  }
  console.log(width,height,'触屏/键鼠持包选择、交接与主动丢包通过');
  if(width<800){assert.deepEqual(errors,[]);await p.close();return;}
  await click('[data-mode=bio]');await select('map','school');await snap('school20-menu');
  await click('[data-cmd=start]');
  await snap('school20-lobby');
  const walk=async path=>p.evaluate(path=>{
    const s=live,p=s.player;
    s.timer=10;
    for(const [u,v] of path){
      const x=u+.5,y=v+.5;
      p.a=Math.atan2(y-p.y,x-p.x);
      for(let i=0;i<300&&Math.hypot(x-p.x,y-p.y)>.05;i++)step20(s,{forward:1},1/60);
      if(Math.hypot(x-p.x,y-p.y)>.06)throw Error('未抵达 '+u+','+v);
    }
    return [recheck(),Sim.foot(s.map,p)];
  },path);
  const stairs=await walk([[3,12],[14,12],[14,14],[17,14],[17,10]]);
  assert.match(stairs[0],/1F.*2F/);
  assert(stairs[1]>0&&stairs[1]<1.5);
  await snap('school20-stairs');
  const next=await walk([[17,7],[10,7],[10,4]]);
  assert.match(next[0],/2F/);assert.equal(next[1],1.5);
  await snap('school20-upper');
  const returned=await walk([[10,7],[17,7],[17,14]]);
  assert.match(returned[0],/1F/);assert.equal(returned[1],0);
  await home();
  await click('[data-mode=bio]');await select('map','tower');await click('[data-cmd=start]');
  const second=await walk([[3,15],[6,15],[12,15]]);
  assert.match(second[0],/2F/);assert.equal(second[1],1.5);
  await snap('tower20-gallery');
  const third=await walk([[13,15],[13,11],[5,11],[5,5]]);
  assert.match(third[0],/3F/);assert.equal(third[1],3);
  await snap('tower20-high');
  await home();
  await click('[data-mode=survival]');await select('map','school');await select('difficulty','normal');
  await click('[data-cmd=start]');
  const warnings=await p.evaluate(()=>{
    const s=live;
    s.wave=4;s.arrivals.length=0;step20(s,{},1/60);
    Sim.closeShop(s);step20(s,{},3.75);
    const pending=s.arrivals.filter(a=>a.warning);
    Object.assign(pending[0],{x:7.5,y:15.4});
    Object.assign(pending[1],{x:7.5,y:17.6});
    Object.assign(s.player,{x:3.5,y:16.5,a:0,pitch:-.04});
    recheck();
    return [pending[0].kind,pending[1].kind,s.actors.length];
  });
  assert.equal(warnings[0],'boss');assert.notEqual(warnings[1],'boss');assert.equal(warnings[2],0);
  await snap('marks20');
  await p.evaluate(()=>{step20(live,{},1.01);recheck();});
  await snap('marks20-live');
  assert.deepEqual(errors,[]);
  await p.close();
  console.log(width,height,'两层学校、三层大楼和首领出场预警通过');
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{for(const args of [[844,390,true],[1280,720,false],[568,320,true],[390,844,true]])await field(b,...args);}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
