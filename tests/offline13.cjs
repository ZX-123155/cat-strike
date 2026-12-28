// 直接用 file:// 打开独立 HTML。临时浏览器不共享实际用户存档，拒绝所有网络和旁路文件。
'use strict';
const { chromium }=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {version}=require('../package.json');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');
const file=path.resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))||path.join(out,'猫猫突击队-'+version+'.html'));
const entry=pathToFileURL(file).href,issues=[],layouts=[];
const state=page=>page.evaluate(()=>JSON.parse(render_game_to_text()));
const shot=(p,label)=>p.screenshot({path:path.join(out,'web13-'+label+'.png')});
const step=(p,sel)=>p.locator(sel).click();
const back=p=>step(p,'header [data-cmd=back]');
const launch=(p,mode)=>step(p,'[data-mode='+mode+']');
async function page(b,touch=false,refuse=false){
  const p=await b.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},
    isMobile:touch,hasTouch:touch,offline:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(9000);
  p.on('pageerror',e=>issues.push(e.message));
  p.on('request',r=>{if(r.url()!==entry&&!r.url().startsWith('data:'))issues.push(r.url().slice(0,100));});
  if(refuse) await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied');}}));
  await p.goto(entry);
  await p.waitForFunction(()=>typeof render_game_to_text==='function'&&Achievements.ready());
  const info=await p.evaluate(async()=>{
    const decode=async url=>{const img=new Image();img.src=url;await img.decode();return [img.naturalWidth,img.naturalHeight];};
    const icon=document.querySelector('link[rel=icon]');
    return {version:document.querySelector('meta[name=version]').content,styles:document.styleSheets.length,
      font:(await document.fonts.load('14px Fusion')).length,poster:await decode(getComputedStyle(document.querySelector('#poster')).backgroundImage.slice(5,-2)),
      icon:icon?await decode(icon.href):null,online:Ranks.online(),ranks:Ranks.storage(),achievements:Achievements.storage(),
      licenses:!!JSON.parse(document.querySelector('#asset-licenses').textContent)['OFL.txt']};
  });
  assert.equal(info.version,version);assert.equal(info.online,false);assert(info.licenses);
  assert(info.font&&info.styles>=3&&info.poster[0]>1200);
  assert(info.icon&&info.icon[0]>=128&&info.icon[0]===info.icon[1]);
  assert.equal(info.achievements,refuse?'readError':'device');
  assert.equal(info.ranks,refuse?'readError':'device');
  return p;
}
async function fit(p,name){
  const result=await p.evaluate(()=>{
    const e=document.querySelector('#panel'), bad=[];
    const panel=e.getBoundingClientRect();
    for(const el of e.querySelectorAll('button,.armInfo,.arm small,.rowLabel,.perk,.perk small,.lootCard em')) {
      if(!el.offsetWidth) continue;
      const r=el.getBoundingClientRect();
      // 关闭键有一个 40px 透明热区，单独按可见画布检查，保留全部按钮的面板边界检查。
      const visible=el.matches('.square')?el.querySelector('canvas').getBoundingClientRect():null;
      const overflow=visible ? (visible.left<r.left||visible.right>r.right||visible.top<r.top||visible.bottom>r.bottom) :
        (el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+3);
      if(overflow||r.left<panel.left-1||r.right>panel.right+1)
        bad.push([el.outerHTML.slice(0,90),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
    }
    return [e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight,bad];
  });
  if(result[0]>1||result[1]>2||result[2].length)layouts.push({size:p.viewportSize(),name,result});
}
function fixture() {
  // 只在测试进程设置波间测试点，不向交付文件写入调试开关。
  const create=Sim.create;
  Sim.create=(...args)=>{args[4]=823;return window.battle13=create(...args);};
}
async function screens(b){
  const p=await page(b,true);await p.evaluate(fixture);
  for(const [width,height] of [[390,844],[320,568],[360,800],[768,1024],[568,320],[844,390],[1280,720]]){
    const label=width+'x'+height;
    await p.setViewportSize({width,height});await p.waitForTimeout(80);
    await launch(p,'survival');
    await step(p,'[data-value=impossible]');
    assert.match(await p.locator('#intensity').innerText(),/3.*50%/);
    await fit(p,'survival');
    if([390,844].includes(width))await shot(p,'setup-'+label);
    await step(p,'[data-cmd=intel]');await step(p,'[data-enemy=bomber]');
    assert.match(await p.locator('#intelSummary').innerText(),/130 金币/);await fit(p,'units');
    await step(p,'[data-intel=drops]');await fit(p,'loot');
    assert.match(await p.locator('.lootList').innerText(),/火箭筒/);
    if([320,844].includes(width))await shot(p,'drops-'+label);
    await step(p,'[data-intel=units]');await back(p);
    await step(p,'#panel [data-cmd=ranks]');await fit(p,'rank');
    assert.deepEqual(await p.locator('.tabGroup button').allInnerTexts(),['简单','中等','困难','不可能','爆破','生化']);
    assert.equal(await p.locator('[data-rank=impossible]').getAttribute('aria-pressed'),'true');
    await back(p);await back(p);
    for(const mode of ['bomb','bio']) {
      await launch(p,mode);await fit(p,mode);await back(p);
    }
    await launch(p,'survival');await step(p,'[data-cmd=start]');
    await p.waitForFunction(()=>window.battle13&&battle13.phase==='fight');
    const battle=await state(p);
    assert.equal(battle.alive[1]+battle.incoming.length,15);
    await p.evaluate(()=>{const s=battle13; s.player.money=21000; s.arrivals.length=0;for(const a of s.actors){a.dead=true;a.hp=0;}});
    await p.locator('[data-shelf=weapons]').waitFor();
    assert.equal((await state(p)).player.money,21150);
    await fit(p,'growth');
    await step(p,'[data-shelf=build]');await fit(p,'perks');
    assert.equal(await p.locator('.perk').count(),17);
    if(width===844) await shot(p,'perks');
    await step(p,'[data-shelf=weapons]');await fit(p,'armory');
    assert.equal(await p.locator('.armRow.primary .goods').count(),5);
    assert.equal(await p.locator('.armRow.secondary .goods').count(),4);
    for(const id of ['smg','hmg','sheriff','shorty','smg'])await step(p,'[data-good='+id+']');
    const before=await state(p);
    assert.equal(before.player.weapon,'smg');
    assert.equal(before.player.slots.secondary,'shorty');
    assert.equal(before.player.money,21150-950-3400-800-300);
    await step(p,'[data-good=ammo]');await step(p,'[data-good=ammo]');
    const after=await state(p);assert.equal(after.player.reserve,360);assert.equal(after.player.ammo,30);
    if([320,844,1280].includes(width))await shot(p,'armory-'+label);
    await step(p,'.shopFoot [data-cmd=back]');await step(p,'#pause');await step(p,'[data-cmd=home]');
  }
  await p.close();
  console.log('手机横竖屏、四档选择、图鉴、成长和枪店完成。');
}
async function local(b){
  const p=await page(b);
  await p.evaluate(fixture);
  // 分批入场，正前方不保证立刻有目标。用方向键找敌、开火，自然结算后核查记录。
  await launch(p,'survival');await step(p,'[data-value=impossible]');await step(p,'[data-cmd=start]');
  await require('./play-keys.cjs').scanAndFire(p,1);
  await p.waitForFunction(()=>battle13.player.kills>0,null,{timeout:18000});
  await p.waitForFunction(()=>battle13.phase==='end'&&Ranks.storage()==='device'&&Ranks.list('impossible').length===1,null,{timeout:35000});
  const score=await p.evaluate(()=>Ranks.last().score);assert(score>=10);
  await p.reload();
  await p.waitForFunction(()=>Achievements.ready()&&Ranks.storage()==='device');
  assert.equal(await p.evaluate(()=>Achievements.snapshot().progress.first),1);
  await step(p,'#trophy');
  for(const id of ['easy','normal','hard','impossible']){
    await step(p,'[data-rank='+id+']');
    assert.equal(await p.locator('.rankLine:not(.titles)').count(),id==='impossible'?1:0);
  }
  assert.equal(Number(await p.locator('.rankLine.recent span:last-child,.rankLine.medal1 span:last-child').first().innerText()),score);
  await shot(p,'rank');await back(p);
  await p.evaluate(fixture);
  for(const mode of ['bio','bomb']){
    await launch(p,mode);await step(p,'[data-value=impossible]');await step(p,'[data-cmd=start]');
    await step(p,'#buy');
    await step(p,'[data-good='+(mode==='bomb'?'sheriff':'smg')+']');
    assert.equal((await state(p)).player.weapon,mode==='bomb'?'sheriff':'smg');
    await fit(p,mode+' store');
    await p.waitForFunction(()=>battle13.phase==='fight',null,{timeout:21000});
    const ready=await state(p);assert.equal(ready.mode,mode);
    assert.equal(ready.screen,ready.player.kind==='mother'?'mutation':'battle');
    if(mode==='bomb')assert.equal(ready.barriers,null);else assert.equal(ready.alive[1],2);
    if(ready.screen==='mutation')await step(p,'[data-mutation=guard]');
    await step(p,'#pause');await step(p,'[data-cmd=home]');
  }
  await p.close();
  const q=await page(b,false,true);
  await launch(q,'survival');await step(q,'[data-cmd=start]');
  await q.waitForFunction(()=>JSON.parse(render_game_to_text()).steps>3);
  await q.close();
  console.log('真实首杀、四榜隔离、刷新读档、爆破与生化开局、无存储降级均通过。');
}
async function main(){
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    const jobs=process.argv.includes('--fit')?[screens(b)]:[screens(b),local(b)];
    const results=await Promise.allSettled(jobs);
    for(const result of results)if(result.status==='rejected')issues.push(String(result.reason.stack||result.reason));
    fs.writeFileSync(path.join(out,'web13-issues.json'),JSON.stringify({issues,layouts},null,2));
    if(issues.length||layouts.length)throw new Error(JSON.stringify({issues,layoutIssues:layouts.length,first:layouts.slice(0,3)}));
    console.log('独立版所有检查通过，无额外请求。');
  } finally {await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
