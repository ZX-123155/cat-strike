// 真正的断网单文件交互。固定掉落位置与经验总量，读取 UI 产物，不向运行时代码注入测试 API。
'use strict';
const {chromium}=require('playwright-core');
const {mount}=require('./fixture20.cjs');
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const entry=pathToFileURL(path.resolve(__dirname,'../dist/cat-strike.html')).href;
const errors=[];
async function play(b,width,height,touch){
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
  const snap=name=>p.screenshot({path:path.resolve(__dirname,'../artifacts/field18-'+width+'-'+name+'.png')});
  const click=async selector=>touch?p.locator(selector).first().tap():p.locator(selector).first().click();
  const state=()=>p.evaluate(()=>JSON.parse(render_game_to_text()));
  const screen=name=>p.waitForFunction(k=>JSON.parse(render_game_to_text()).screen===k,name);
  const clearWave=async wave=>{
    await p.waitForFunction(n=>run.phase==='fight'&&run.wave===n&&run.actors.length>0&&!run.arrivals.length,wave);
    await p.evaluate(()=>{
      for(const a of run.actors)a.dead=true;
      if(run.wave===1)run.player.money=9999;
    });
    await screen('shop');
  };
  const fit=async name=>{
    const out=await p.evaluate(()=>{
      const panel=document.querySelector('#panel'),issues=[];
      for(const e of [panel,...panel.querySelectorAll('.xpCard,.xpDesc,.manualTabs,.controls,.heroPick,.pinStock,.stockCard,.stockCard small,.manualLink,.stockName,.take,.purchase,.pinDetail')]){
        let r=e.getBoundingClientRect();
        if(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+3||r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1)issues.push([e.className,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
      }
      return issues;
    });
    assert.deepEqual(out,[],name+' '+width+' × '+height+' '+JSON.stringify(out));
  };
  try{
    await p.goto(entry);
    await p.waitForFunction(()=>document.getElementById('loading').hidden);
    await p.evaluate(()=>document.fonts.ready);
    // 此处冻结敌方行动以验证商店跨波锁格。冻结也会暂停后续入场，先部署完整编队。
    await mount(p);
    await p.evaluate(()=>{
      const create=Sim.create;
      Sim.create=(mode,map,size,side,seed,diff)=>{
        const s=window.run=create(mode,map,size,side,17,diff);
        s.freeze=120;
        return s;
      };
    });
    await click('[data-mode=survival]');await click('[data-cmd=start]');await screen('battle');
    await p.evaluate(()=>{run.player.hp=18;run.xpOrbs.push({x:run.player.x+1.7,y:run.player.y,age:0,amount:160});});
    await snap('health');
    await screen('level');await fit('选择');
    await snap('level');
    const before=await state();
    assert.equal(before.xp.level,2);
    assert.equal(await p.locator('[data-reward]').count(),3);
    await p.keyboard.press('Escape');assert.equal((await state()).time,before.time);
    const list=[];
    for(let n=0;n<3;n++){
      const data=await state();assert.equal(data.xp.level,n+2);
      list.push(data.xp.choices[n].id);
      if(touch)await click('[data-reward="'+list[n]+'"]');
      else await p.keyboard.press('Digit'+(n+1));
    }
    await screen('battle');
    const after=await state();
    assert.equal(after.levels[list[0]],1);assert(after.gadgets.includes(list[1]));
    assert(after.rogue.slots.skill.includes(list[2]));assert.equal(after.player.money,before.player.money);
    await click('#xpRow');await screen('manual');
    for(const name of ['grow','skills','store','wave','bosses','gear']){
      await click('[data-manual='+name+']');await fit(name);
      if(name==='skills')await snap('manual');
      if(name==='gear'){
        assert.equal(await p.locator('.myGear article').count(),3);
        await snap('gear');
      }
    }
    await click('.row [data-cmd=back]');await screen('battle');
    await click('#pause');await click('#panel [data-cmd=manual]');await p.keyboard.press('Escape');
    await screen('pause');await click('#panel [data-cmd=help]');await screen('help');await fit('近敌说明');
    assert.match(await p.locator('#panel').innerText(),/猫耳勋章[\s\S]*近敌方位/);
    await snap('help');await p.keyboard.press('Escape');await screen('pause');
    await click('.row [data-cmd=back]');
    await clearWave(1);await fit('商店');
    const inventory=(await state()).market.offers;
    const first=inventory.find(o=>o.kind==='round');
    assert(first&&first.price>0);assert(inventory.every(o=>o.price>0));
    assert.doesNotMatch(await p.locator('#panel').innerText(),/免费|赠送/);
    for(const o of inventory)assert.equal((await p.locator('[data-good="'+o.id+'"]').innerText()).trim(),String(o.price));
    await click('[data-pin="'+first.id+'"]');await click('[data-good=refresh]');
    await snap('lock');
    await click('.manualLink');await click('.row [data-cmd=back]');await screen('shop');
    const refreshed=(await state()).market.offers;
    const held=refreshed[3];
    assert(held.locked&&held.id===first.id&&held.price===first.price&&held.price>0);
    assert(refreshed.every(o=>o.locked||!inventory.some(c=>c.id===o.id)));
    await click('.shopFoot [data-cmd=back]');
    const countdown=await state();
    assert.equal(countdown.phase,'countdown');
    assert(countdown.timer>0&&countdown.timer<=3);
    await clearWave(2);await fit('第二波商店');
    const next=(await state()).market.offers;
    assert(next[3].id===first.id&&next[3].locked&&next[3].price===first.price);
    assert(next.every(o=>o.locked||!refreshed.some(c=>c.id===o.id)));
    const wallet=(await state()).player.money;
    await click('[data-good="'+first.id+'"]');
    assert.equal((await state()).player.money,wallet-first.price);
    assert(!(await state()).market.offers[3].locked);
    const skill=next[2];
    await p.evaluate(()=>{run.player.money=10;Screens.shop(run,'','growth');});
    await click('[data-shelf="item-'+skill.id+'"]');await fit('差额');
    assert(await p.locator('.purchase').isDisabled());
    assert.match(await p.locator('.purchase').innerText(),new RegExp('还差\\s*'+(skill.price-10)));
    assert.equal((await state()).player.money,10);
    await snap('short');
    await p.evaluate(()=>Screens.awakening());
    await fit('觉醒');await snap('hero');
    assert(await p.evaluate(()=>[...document.querySelectorAll('.heroArt canvas')].every(c=>c.width>100)));
    console.log(width,height,'经验三连升、换页、锁格、觉醒立绘通过');
  }catch(err){await snap('error');console.error(errors);throw err;}finally{await p.close();}
}
(async()=>{
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    for(const v of [[844,390,true],[390,844,true],[568,320,true],[1280,720,false],[1300,1333,false]])await play(b,...v);
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
