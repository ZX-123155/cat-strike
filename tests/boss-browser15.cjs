// 真正的离线 HTML。测试上下文固定种子、站位和波次，正式游戏不含调试入口。
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const out=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(root,'dist','cat-strike.html'))).href;
const ids=['rhino','bear','owl','wolf','frog','queen'];
const errors=[];
const click=(p,selector)=>p.locator(selector).first().click();
const tab=(p,id)=>click(p,'[data-shelf="'+id+'"]');
const snap=(p,name)=>p.screenshot({path:path.join(out,'boss15-'+name+'.png')});
const back=p=>click(p,'header [data-cmd=back]');
const frame=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
const state=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
async function open(browser,mobile=false) {
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:720},
    offline:true,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(String(e.stack||e)));
  p.on('request',r=>{if(r.url()!==entry&&!r.url().startsWith('data:'))errors.push(r.url().slice(0,120));});
  await p.goto(entry);await p.waitForFunction(()=>window.Screens&&window.Achievements&&Achievements.ready());
  await require('./fixture20.cjs').mount(p);
  await click(p,'[data-mode=survival]');
  return p;
}
async function fit(p,name){
  const overflow=await p.evaluate(()=>{
    const el=document.getElementById('panel'),result=[];
    for(const e of [el,...el.querySelectorAll('button,.bossPrize,.prizePath,.bossPair,.bossTech,.bossRule,.bossFile,.archive,.jobCard,#shopInfo')]){
      if(!e.clientWidth||e.classList.contains('square'))continue;
      if(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+3)
        result.push([e.id||e.className,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
    }
    return result;
  });
  assert.deepEqual(overflow,[],name+' '+JSON.stringify(p.viewportSize())+' '+JSON.stringify(overflow));
}
async function guide(p,mobile){
  await click(p,'[data-cmd=intel]');
  await click(p,mobile?'[data-enemy=boss]':'[data-intel=bosses]');
  assert.equal(await p.locator('.bossFace.selected [data-boss=rhino]').count(),1);
  const seen=new Set();
  for(const id of ids){
    await click(p,'[data-intel=bosses-'+id+']');
    assert.equal(await p.locator('.bossRoster canvas').count(),6);
    assert.equal(await p.locator('.bossPair [data-boss='+id+'] canvas').count(),2);
    assert.equal(await p.locator('.bossPrize [data-relic='+id+'] canvas').count(),1);
    const slots=await p.locator('.prizePath [data-art] canvas').evaluateAll(list=>list.map(el=>el.parentElement.dataset.art));
    const recipes=await p.evaluate(id=>Object.values(Evolution.paths).flat().filter(row=>row.route<3&&row.relic===id).map(r=>'evo:'+r.id+':'+r.route+':3'),id);
    assert.deepEqual(slots,recipes);
    seen.add(await p.locator('.bossPrize b').textContent());
    await fit(p,'图鉴 '+id);
    if(id==='owl')await snap(p,mobile?'book-touch':'book');
  }
  assert.equal(seen.size,6);
  for(const [width,height] of mobile?[[320,568],[568,320],[844,390],[390,844]]:[[1300,1333],[900,700],[1280,720]]){
    await p.setViewportSize({width,height});await frame(p);await fit(p,'图鉴');
  }
  await click(p,'[data-intel=units]');await back(p);
}
function instrument(id){
  const create=Sim.create,step=Sim.step;
  window.raw15=step;
  Sim.create=(...args)=>{
    args[4]=21;
    const s=window.s15=create(...args);
    s.bosses.next=id;
    s.wave=4;
    for(const a of s.actors){a.dead=true;a.hp=0;}
    return s;
  };
  // 不修改页面的状态切换，帧输入由测试逐次放行。
  Sim.step=(s,input,dt)=>{
    if(s.phase==='countdown'){step(s,{},.1);return;}
    if(s.wave===4||window.finish15)step(s,window.finish15?{fire:true}:{},dt);
  };
}
function pose(stage){
  const s=s15,a=s.actors.find(a=>a.bossId),p=s.player;
  const check=(v,t)=>{if(!v)throw new Error(t);};
  const advance=(pred,limit=240)=>{
    for(let n=0;n<limit&&!pred();n++)raw15(s,{},1/60);
    check(pred(),'没有到达目标状态 '+a.bossId+' / '+stage);
  };
  if(stage===1){
    for(const b of s.actors)if(b!==a){b.dead=true;b.hp=0;}
    Object.assign(p,{x:3.5,y:10.5,a:0,pitch:0,armor:40});
    Object.assign(a,{x:8.5,y:10.5,a:Math.PI,cd:0});
    raw15(s,{},1/60);
    check(a.stage===1,'初始阶段');
  }else if(stage===2){
    a.hp=Math.floor(a.maxHp/2)+1;
    raw15(s,{fire:true},1/60);
    check(a.stage===2&&a.hp<=a.maxHp/2&&s.bosses.flash>0,'未触发半血阶段');
    check(!s.bosses.marks.length,'半血打断旧技能失败');
    return {name:Bosses.defs[a.bossId].name};
  }else if(stage===4){
    advance(()=>s.bosses.marks.some(m=>m.state==='live'));
    for(let i=0;i<5;i++)raw15(s,{},1/60);
    return {live:s.bosses.marks.map(m=>m.shape)};
  }
  advance(()=>a.charge>.05&&s.bosses.marks.length>0);
  const definition=Bosses.defs[a.bossId];
  const marks=s.bosses.marks;
  const screen=document.getElementById('world'),radar=document.getElementById('radar');
  function pixels(radarOnly){
    if(radarOnly)View.map(s);else View.draw(s,1280,720,false,false,270);
    const el=radarOnly?radar:screen;
    return new Uint32Array(el.getContext('2d').getImageData(0,0,el.width,el.height).data.buffer);
  }
  function compare(onRadar){
    const src=pixels(onRadar);s.bosses.marks=[];const dst=pixels(onRadar);s.bosses.marks=marks;
    let delta=0;for(let i=0;i<src.length;i++)if(src[i]!==dst[i])delta++;
    return delta;
  }
  const ground=compare(false),mini=compare(true);
  // 恢复差分前的雷达，模拟时钟暂停时不会自动刷新。
  View.map(s);
  return {name:definition.name,skill:definition.skill,ground,mini,count:marks.length};
}
async function battle(p,id,mobile){
  await p.evaluate(instrument,id);
  await click(p,'[data-value=normal]');await click(p,'[data-cmd=start]');
  await p.locator('[data-good=refresh]').waitFor();
  const preview=await p.evaluate(()=>({id:Bosses.peek(s15),...Bosses.defs[Bosses.peek(s15)]}));
  assert.equal(preview.id,id);
  assert.match(await p.locator('#shopInfo').innerText(),new RegExp(preview.name));
  await tab(p,'bounty');
  await fit(p,'首领预告');
  assert.equal(await p.locator('.contractZone [data-boss='+id+'] canvas').count(),1);
  assert((await p.locator('#shopInfo').innerText()).includes(preview.second));
  await click(p,'[data-good="bounty:rush"]');
  await click(p,'.shopFoot [data-cmd=back]');
  await p.waitForFunction(()=>s15.phase==='fight'&&s15.wave===5);
  const proof=[];
  for(const stage of [1,2,3,4]){
    const data=await p.evaluate(pose,stage);
    // 在帧率变化或设备繁忙时等待游戏自己绘制目标帧，不能假定两次回调一定已经绘制。
    await p.waitForFunction(stage=>{
      const text=document.getElementById('objective').textContent;
      const a=s15.actors.find(a=>a.bossId),alert=document.getElementById('bossAlert');
      const tip=Bosses.defs[a.bossId],g=Bosses.guard(s15,a),ward=document.getElementById('bossWard');
      // 预警转为实际攻击时，名称、血量和技能说明可能完全不变。等待护盾和蓄力倒数也更新。
      if(stage===4&&a.charge<=0&&/\d\.\ds/.test(alert.textContent))return false;
      if(g?(!ward||ward.classList.contains('active')!==g.active):ward)return false;
      return text.includes(a.stage===1?'一阶段':'二阶段')&&text.includes(a.hp+' / '+a.maxHp)&&
        !alert.hidden&&alert.textContent.includes(stage===2?tip.second:tip.skill)&&
        (stage===2||alert.textContent.includes(tip.tip));
    },stage);
    const hud=await p.locator('#objective').textContent();
    assert(hud.includes(preview.name)&&hud.includes(stage===1?'一阶段':'二阶段'),id+' '+hud);
    assert(await p.locator('#bossGauge').isVisible());
    const tip=await p.locator('#bossAlert').innerText();
    if(stage===1){
      const overlaps=await p.evaluate(()=>{
        const bars=['mission','contractHud','radarWrap','bossAlert','buy','pause','talentHud','kitHud','notice']
          .map(id=>[id,document.getElementById(id).getBoundingClientRect()]).filter(([id,b])=>b.width&&b.height);
        const out=[];
        for(let i=0;i<bars.length;i++)for(let j=0;j<i;j++){
          const [a,x]=bars[i],[b,y]=bars[j];
          if(Math.min(x.right,y.right)>Math.max(x.left,y.left)+1&&Math.min(x.bottom,y.bottom)>Math.max(x.top,y.top)+1)
            out.push([a,b]);
        }
        return out;
      });
      assert.deepEqual(overlaps,[],'首领战状态栏互相遮挡');
      assert(tip.includes(preview.skill),tip);
      assert.equal(data.count,{rhino:1,bear:1,owl:1,wolf:1,frog:1,queen:3}[id]);
    }
    if(stage===2)assert(tip.includes(preview.second),tip);
    if(stage===3)assert.equal(data.count,{rhino:1,bear:3,owl:2,wolf:1,frog:1,queen:5}[id]);
    if(stage===1||stage===3){
      assert(data.mini>0&&data.ground>0,JSON.stringify(data));
      proof.push([data.ground,data.mini]);
    }
    if(stage===4)assert(data.live.length>0,id);
    const shield=await p.evaluate(()=>{
      const a=s15.actors.find(o=>o.bossId),g=Bosses.guard(s15,a),el=document.querySelector('#bossWard');
      if(!g)return !el;
      if(!el||el.classList.contains('active')!==g.active)return false;
      const message=g.spec.name+' '+(g.active?'减伤 '+g.spec.percent+'%':'蓄能');
      if(el.textContent!==message)return false;
      const box=el.getBoundingClientRect();
      const others=['contractHud','radarWrap','bossAlert','buy','pause','talentHud','kitHud','notice'];
      return others.every(id=>{
        const b=document.getElementById(id).getBoundingClientRect();
        return b.right<=box.left||b.left>=box.right||b.bottom<=box.top||b.top>=box.bottom||!b.width||!b.height;
      });
    });
    assert(shield,id+' 第 '+stage+' 帧护盾状态或位置不正确');
    if(stage===1&&id==='bear'){
      await p.evaluate(()=>{const a=s15.actors.find(o=>o.bossId);while(a.charge>.45)raw15(s15,{},1/60);});
      await p.locator('#bossWard.active').waitFor();
      assert.equal(await p.locator('#bossWard').textContent(),'炉甲 减伤 25%');
      await snap(p,'bear-shield');
    }
    if(stage===2&&id==='owl'){
      const before=await state(p);
      await click(p,'#pause');await click(p,'[data-cmd=intel]');
      assert.equal(await p.locator('[data-enemy=boss] [data-boss=owl][data-stage="2"]').count(),1);
      await click(p,'[data-enemy=boss]');await fit(p,'暂停看首领');
      assert.equal(await p.locator('.bossFace.selected [data-boss=owl]').count(),1);
      await back(p);await back(p);
      assert.equal((await state(p)).time,before.time);
    }
    if(stage!==2)await snap(p,id+'-'+stage+(mobile?'-touch':''));
  }
  await p.evaluate(fail=>{
    const s=s15,p=s.player,a=s.actors.find(a=>a.bossId);
    if(fail)s.bounty.active.elapsed=21;
    a.hp=1;p.a=Math.atan2(a.y-p.y,a.x-p.x);p.pitch=0;p.cd=0;
    window.finish15=true;
  },id==='frog');
  await p.locator('[data-good=refresh]').waitFor();
  const won=await state(p);
  assert.equal(won.bounty.result.reason,id==='frog'?'failed':'success');
  assert.equal(won.treasures.last.id,id);
  assert.equal(won.treasures.last.level,1);
  assert.equal(won.boss.marks.length,0);assert.notEqual(won.boss.next,id);
  assert((await p.locator('#shopInfo').innerText()).includes(won.treasures.last.name));
  await fit(p,'击败结算');
  if(id==='frog'||id==='queen')await snap(p,id+'-won');
  await tab(p,'bounty');await tab(p,'vault');await tab(p,'treasures');
  assert.equal(await p.locator('.jobCard.equipped [data-relic='+id+']').count(),1);
  await fit(p,'专属遗物');
  if(id==='owl')await snap(p,'inventory');
  console.log(preview.name,JSON.stringify(proof),won.treasures.last.name,
    id==='frog'?'悬赏超时，专属遗物已获得':'完成悬赏并获得专属遗物');
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    for(const [i,id] of ids.concat('queen').entries()){
      const mobile=i===6,p=await open(browser,mobile);
      try{
        if(i===0||mobile)await guide(p,mobile);
        if(mobile)await p.setViewportSize({width:844,height:390});
        await battle(p,id,mobile);
      }catch(e){
        await snap(p,'failure');console.error(errors.slice(0,1));throw e;
      }finally{await p.close();}
    }
  }finally{await browser.close();}
  assert.deepEqual(errors,[]);
  console.log('离线首领图鉴、六位首领与触屏战斗、两段地面与小地图预警、胜败奖励分离均通过。');
})().catch(e=>{console.error(e);process.exitCode=1;});
