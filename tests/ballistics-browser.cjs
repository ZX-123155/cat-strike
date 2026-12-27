// 离线实机浏览器输入测试。只为生存模式设置耐久静止靶，不注入视角、命中、弹药或武器。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'), out=path.join(root,'artifacts');
const errors=[];
const state=page=>page.evaluate(()=>JSON.parse(render_game_to_text()));
const snap=(page,name)=>page.screenshot({path:path.join(out,name+'.png')});
function near(actual,expected,tol=.0001) {
  assert(Math.abs(actual-expected)<tol,'测量值 '+actual+'，预期 '+expected);
}

function setupRange() {
  const create=Sim.create;
  Sim.create=function(...args) {
    args[4]=321;
    const s=create(...args);
    window.rangeMatch=s;
    if(s.mode==='survival') {
      const a=s.actors[0];
      Object.assign(a,{x:s.player.x+3,y:s.player.y,cd:90,a:Math.PI,hp:500,maxHp:500});
      s.actors=[a];s.units=[s.player,a];
    }
    return s;
  };
  // 在实际绘制后的第一帧核对命中叉。画布的动态分辨率可在低帧率设备上变化。
  window.impacts=[];
  function observe() {
    const s=window.rangeMatch, p=s && s.player, hit=p && p.lastShot;
    if(hit && !impacts.some(a=>a.time===hit.time)) {
      const canvas=document.getElementById('world'), w=canvas.width,h=canvas.height;
      const focal=Math.max(w*.555,h*.79)*(p.zoom?1.43:1);
      const x=w/2+Math.round(hit.x*focal), y=Math.round(h*.494)-Math.round(hit.y*focal);
      const pixels=canvas.getContext('2d').getImageData(x-10,y-10,21,21).data;
      function rgb(i,j) {
        const k=4*((j+10)*21+i+10);
        return pixels[k]*65536+pixels[k+1]*256+pixels[k+2];
      }
      let match=0;
      for(const a of [-1,1]) for(const b of [-1,1]) for(let i=4;i<=8;i++) {
        if(rgb(a*i,b*i)===(hit.zone==='head'?0xffcb32:0xff5239)) match++;
      }
      impacts.push(Object.assign({},hit,{match,xPixel:x-w/2,yPixel:y-Math.round(h*.494),
        missPixel:rgb(0,0)===0xffbb76,pitch:p.pitch,hp:s.actors[0].hp}));
    }
    requestAnimationFrame(observe);
  }
  requestAnimationFrame(observe);
}

async function open(browser,portrait=false,mode='survival') {
  const page=await browser.newPage({offline:true,viewport:portrait?{width:390,height:844}:{width:1280,height:720},
    isMobile:portrait,hasTouch:portrait});
  page.setDefaultTimeout(7000);
  page.on('pageerror',err=>errors.push(String(err)));
  await page.route(/^https?:/,r=>{errors.push('意外网络请求');return r.abort();});
  await page.goto(pathToFileURL(path.join(root,'game','index.html')).href);
  await page.waitForFunction(()=>document.getElementById('loading').hidden);
  await require('./fixture20.cjs').mount(page);
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(setupRange);
  const act=portrait?'tap':'click';
  await page.locator('[data-mode="'+mode+'"]')[act]();
  await page.locator('[data-cmd=start]')[act]();
  await page.waitForFunction(()=>window.rangeMatch && rangeMatch.time>.05);
  return page;
}

// 从实际画布扫描血条和水平准星。其相对位置应跟随俯仰与开镜变化。
function reticle() {
  const cv=document.getElementById('world'), w=cv.width,h=cv.height;
  const data=cv.getContext('2d').getImageData(0,0,w,h).data, mid=w/2,y=Math.round(h*.494);
  const p=rangeMatch.player, focus=Math.max(w*.555,h*.79)*(p.zoom?1.43:1);
  function rgb(x,y) {
    const k=(x+y*w)*4;
    return data[k]*65536+data[k+1]*256+data[k+2];
  }
  const arm=[];
  for(let x=3;x<=42;x++) if([0xffdf35,0xfffef0].includes(rgb(mid+x,y))) arm.push(x);
  let bar=-1;
  for(let i=0;i<h;i++) if(rgb(mid,i)===0xff4945 && rgb(mid-3,i)===0xff4945) {bar=i;break;}
  const expected=y+Math.round(p.pitch*focus)+Math.round(.275*focus/3)-Math.round(.89*focus/3)-5;
  return {gap:arm.length?arm[arm.length-1]-2:-1,expectedGap:Math.round(p.spread*focus)+4,
    bar,expected,pitch:p.pitch,zoom:p.zoom,spread:p.spread,focus};
}
async function checkView(page) {
  const v=await page.evaluate(reticle);
  near(v.bar,v.expected,2);
  assert.equal(v.gap,v.expectedGap,'准星未随散布同步');
  return v;
}

async function tilt(page,pixels) {
  const before=(await state(page)).player;
  await page.mouse.move(640,360);
  await page.mouse.down({button:'right'});
  await page.mouse.move(640,360-pixels,{steps:4});
  await page.mouse.up({button:'right'});
  const goal=before.pitch+pixels*.9/720*(before.zoom ? .61 : 1);
  await page.waitForFunction(n=>Math.abs(rangeMatch.player.pitch-n)<.001,goal);
}

async function fire(page,zone,damage,keyboard=false) {
  await page.waitForFunction(()=>!rangeMatch.player.cd && !rangeMatch.player.bloom);
  const before=await page.evaluate(()=>({hp:rangeMatch.actors[0].hp,count:impacts.length,ammo:rangeMatch.player.ammo}));
  if(keyboard) await page.keyboard.press('j');
  else await page.mouse.click(640,360);
  await page.waitForFunction(n=>impacts.length>n,before.count);
  const hit=await page.evaluate(()=>impacts[impacts.length-1]);
  assert.equal(hit.zone,zone);assert.equal(hit.damage,damage);
  assert.equal(before.hp-hit.hp,damage);
  assert(Math.hypot(hit.x,hit.y)<=hit.spread+1e-10);
  if(zone) assert.equal(hit.match,20,'命中叉偏离弹着点 '+JSON.stringify(hit));
  else assert(hit.missPixel,'未命中弹着点缺失');
  assert.equal((await state(page)).player.ammo,before.ammo-1);
  return hit;
}

async function desktop(browser) {
  const page=await open(browser);
  const normal=await checkView(page);
  const body=await fire(page,'body',26);
  await tilt(page,68);
  const up=await checkView(page);
  assert(up.bar>normal.bar,'抬头后目标应向画面下方移动');
  const head=await fire(page,'head',78);
  await snap(page,'head-hit');
  await tilt(page,-124);
  const down=await checkView(page);
  assert(down.bar<normal.bar);
  const foot=await fire(page,'feet',22,true);
  await tilt(page,-75);await fire(page,'',0);
  await tilt(page,325);await fire(page,'',0);
  await page.keyboard.press('l');await page.waitForFunction(()=>!rangeMatch.player.pitch && !rangeMatch.player.bloom);
  await page.keyboard.down('i');await page.waitForFunction(()=>rangeMatch.player.pitch>.045);await page.keyboard.up('i');
  await page.keyboard.down('k');await page.waitForFunction(()=>rangeMatch.player.pitch<-.035);await page.keyboard.up('k');
  await page.keyboard.press('l');await page.waitForFunction(()=>!rangeMatch.player.pitch);
  await page.keyboard.press('f');await page.waitForFunction(()=>rangeMatch.player.zoom);
  const ads=await checkView(page);
  assert(ads.bar<normal.bar && ads.spread<normal.spread,'开镜未放大目标或收紧散布');
  await tilt(page,112);
  await checkView(page);await snap(page,'ads');
  await fire(page,'head',78);
  await page.mouse.click(640,360,{button:'middle'});await page.waitForFunction(()=>!rangeMatch.player.zoom);
  await page.keyboard.press('l');await page.waitForFunction(()=>!rangeMatch.player.pitch && !rangeMatch.player.bloom);
  await page.mouse.move(640,360);await page.mouse.down();await page.mouse.move(650,306,{steps:3});
  await page.waitForFunction(()=>rangeMatch.player.pitch>.05 && rangeMatch.player.a>.01);
  await page.mouse.up();
  assert((await state(page)).player.ammo<9);
  await page.close();
  return {body:body.damage,head:head.damage,legs:foot.damage};
}

async function travel(page,weapon,key,expected,zoom=false) {
  await page.keyboard.press(key);
  await page.waitForFunction(k=>rangeMatch.player.weapon===k,weapon);
  if(zoom) await page.keyboard.press('f');
  await page.waitForFunction(active=>rangeMatch.player.zoom===active,zoom);
  const rest=await page.evaluate(reticle);
  const dir=['pistol','sniper'].includes(weapon)&&!zoom?'s':'w';
  await page.keyboard.down(dir);
  await page.waitForFunction(()=>rangeMatch.player.speed>0);
  const first=await state(page);
  await page.waitForFunction(t=>rangeMatch.time>=t+.12,first.time);
  const second=await state(page);
  const moving=await page.evaluate(reticle);
  await page.keyboard.up(dir);
  near(second.player.speed,expected);
  near(Math.abs(second.player.x-first.player.x)/(second.time-first.time),expected);
  if(weapon!=='knife') {
    assert(moving.spread>rest.spread);
    if(weapon!=='sniper'||!zoom) {
      assert.equal(moving.gap,moving.expectedGap);
      assert(moving.gap>rest.gap);
    }
  }
  await page.waitForFunction(()=>!rangeMatch.player.speed);
  near((await state(page)).player.spread,rest.spread);
}
async function inventory(browser) {
  for(const weapon of ['smg','mg','sniper','rifle','hmg','shorty','sheriff','frenzy']) {
    const page=await open(browser,false,'bio');
    await page.locator('#buy').click();
    await page.locator('[data-good='+weapon+']').click();
    await page.locator('.shopFoot [data-cmd=back]').click();
    if(weapon==='mg') await travel(page,'knife','3',3.55);
    if(weapon==='rifle') {
      await travel(page,'pistol','2',3.05);
      await travel(page,'pistol','2',1.75,true);
    }
    const w=await page.evaluate(name=>Sim.weapons[name],weapon);
    const key=w.slot==='primary'?'1':'2';
    await travel(page,weapon,key,w.speed);
    await travel(page,weapon,key,w.adsSpeed,true);
    if(weapon==='sniper') await snap(page,'sniper-ads');
    assert.equal((await state(page)).phase,'buy');
    await page.close();
  }
}

async function portrait(browser) {
  const page=await open(browser,true), session=await page.context().newCDPSession(page);
  const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  async function center(selector,id) {
    const b=await page.locator(selector).boundingBox();
    return {id,x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};
  }
  // 竖屏中的逻辑上下方向映射到物理屏幕的左右。
  await touch('touchStart',[{id:1,x:195,y:460}]);
  await touch('touchMove',[{id:1,x:238,y:460}]);
  await touch('touchEnd',[]);
  await page.waitForFunction(()=>rangeMatch.player.pitch>.08);
  near((await state(page)).player.pitch,.086,.001);
  await page.locator('[data-act=fire]').tap();
  await page.waitForFunction(()=>impacts.length>0);
  const hit=await page.evaluate(()=>impacts[0]);
  assert.equal(hit.zone,'head');assert.equal(hit.match,20);
  const stick=await center('#stick',2), gun=await center('[data-act=fire]',3);
  const push={...stick,x:stick.x+35};
  await touch('touchStart',[stick]);await touch('touchMove',[push]);
  await touch('touchStart',[push,gun]);
  await touch('touchMove',[push,{...gun,x:gun.x-40,y:gun.y+24}]);
  await page.waitForFunction(()=>rangeMatch.player.x>3.7 && rangeMatch.player.pitch<.02 &&
    rangeMatch.player.a>.07 && rangeMatch.player.ammo<12);
  await touch('touchEnd',[]);
  await page.locator('[data-act=aim]').tap();await page.waitForFunction(()=>rangeMatch.player.zoom);
  await page.close();
}

async function run() {
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    const hits=await desktop(browser);
    await inventory(browser);await portrait(browser);
    assert.deepEqual(errors,[]);
    console.log('弹道浏览器测试通过。真实输入核对落点、部位、开镜、散布、移速及竖屏双指。',hits);
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);console.error(errors);process.exitCode=1;});
