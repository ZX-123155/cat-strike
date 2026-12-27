'use strict';
// 真实分批入场和经济。输入由追瞄器给出，切枪、换线、购料、接单均走触屏按钮。
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const {track,visible}=require('./balance.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(root,'game','index.html'))).href;

function pilot(){
  const create=Sim.create,step=Sim.step;
  const log=window.live20={frames:0,events:[],pause:'',seen:new Set()};
  Sim.create=(...args)=>{args[4]=21;return window.run20=create(...args);};
  Sim.step=(s,input,dt)=>{
    if(log.pause)return;
    if(s.phase==='countdown'){step(s,{reload:true},.1);return;}
    if(s.phase!=='fight'){step(s,input,dt);return;}
    const p=s.player,t=log.frames++;
    const {nearest,turn,tilt,fire}=track(Sim,s,'head',.21,.3);
    const near=Number.isFinite(nearest);
    step(s,{turn,tilt,fire,aim:near&&nearest>=4&&Math.abs(turn)<.12,
      jump:t%24===0,right:nearest<4?(t%32<16?.25:-.25):0,
      reload:!near&&p.ammo<Sim.capacity(p)*.4,slot:input.slot,switchTo:input.switchTo},.1);
    if(s.phase!=='fight'||s.wave!==6)return;
    const id=p.weapon,run=s.evolution.run,pattern=run.patterns[id];
    if(!pattern||log.seen.has(id))return;
    const arcs=s.effects.filter(fx=>fx.form===id).length;
    // 第四次命中触发步枪贯穿，标配命中会在 0.4 秒后对随行目标引爆。
    const pending=run.pending.filter(q=>q.type==='pattern'&&q.id===id&&q.form===3&&q.v===3).length;
    if(id==='rifle'&&pattern.count>=4&&pattern.count%4===0&&arcs>=2||id==='pistol'&&pending&&arcs){
      log.events.push({id,count:pattern.count,arcs,pending,stage:Evolution.stage(s,id)});
      log.seen.add(id);log.pause=id;
    }
  };
}
async function play(p){
  const tap=sel=>p.locator(sel).first().tap();
  const tab=id=>tap('[data-shelf="'+id+'"]'),buy=id=>tap('[data-good="'+id+'"]');
  const read=()=>p.evaluate(()=>JSON.parse(render_game_to_text()));
  const snap=id=>p.screenshot({path:path.join(out,'evo20-live-'+id+'.png')});
  async function choose(id,index){
    const group=3+5*Math.floor((index-3)/5);
    await tab('evo');await tab('evo-'+id);await tap('.pickSet');
    await tap('.evoGenres [data-shelf="evo-'+id+'-'+group+'"]');
    await tab('evo-'+id+'-'+index);
    await buy('path:'+id+':'+index);
    const s=await read();
    assert.equal(s.routes[id].route,index);assert.equal(s.market.tracked,id);
  }
  await p.goto(entry);
  await p.waitForFunction(()=>typeof render_game_to_text==='function'&&Achievements.ready());
  await p.addScriptTag({content:'const assert={ok(v){if(!v)throw Error("无效视角");}};'+visible.toString()+'\n'+track.toString()});
  await p.evaluate(pilot);
  await tap('[data-mode=survival]');await tap('[data-value=easy]');await tap('[data-cmd=start]');
  for(let n=1;n<=6;n++){
    for(;;){
      await p.waitForFunction(()=>live20.pause||run20.phase==='end'||['shop','level'].includes(Screens.current()),null,{timeout:45000});
      const s=await read();
      if(s.screen==='level'){await tap('.xpCard.growth');continue;}
      const id=await p.evaluate(()=>live20.pause);
      if(!id)break;
      const active=p.locator('#weaponSlots [data-weapon="'+id+'"]');
      const route=id==='rifle'?41:21;
      assert.equal(await active.getAttribute('aria-pressed'),'true');
      assert.equal(await active.locator('[data-art="evo:'+id+':'+route+':3"]').count(),1);
      assert.equal(await p.locator('#gun').innerText(),id==='rifle'?'蜂王脉冲':'蜜桃逐星');
      await snap(id);
      await p.evaluate(()=>{live20.pause='';});
      if(id==='rifle')await tap('#weaponSlots [data-weapon="pistol"]');
    }
    const s=await read();
    assert.equal(s.phase,'buy');assert.equal(s.wave,n);assert(!s.player.dead);
    assert(!s.incoming.length&&!s.others.length);
    console.log('第 '+n+' 波',s.player.kills,'击败',s.player.money,'金币',s.rogue.slots.skill.length,'天赋');
    if(n===1){
      await choose('pistol',21);await tab('growth');await buy('refresh');
      await buy('pawLift');await buy('capTide');
      assert.equal((await read()).routes.pistol.stage,2);
      await choose('rifle',41);
    }
    if(n===2){
      await buy('pawDry');await buy('capRun');
      await tab('weapons');await buy('rifle');
      assert.equal((await read()).routes.rifle.stage,2);
    }
    if(n===3||n===4){
      await buy(s.market.offers.find(o=>o.kind==='skill').id);
      await tab('weapons');await buy('ammo');
      if(n===4){
        assert.equal((await read()).rogue.slots.skill.length,4);
        await buy('armor');await tab('bounty');await buy('bounty:rush');
      }
    }
    if(n>=5){
      assert.deepEqual(new Set(s.evolved),new Set(['pistol','rifle']));
      assert.equal(s.rogue.slots.skill.length,4);
    }
    if(n===5){
      assert.equal(s.bounty.result.tier,'rush');assert.equal(s.treasures.last.id,'queen');
      await snap('upgrade');
      await tab('bounty');await buy('bounty:'+s.bounty.offers[0].id);
      await tab('weapons');await buy('ammo');
      await tab('evo');await tab('evo-rifle');await tap('.viewSet');await snap('stages');
    }
    if(n!==6)await tap('.shopFoot [data-cmd=back]');
  }
  const result=await p.evaluate(()=>live20.events);
  assert.deepEqual(result.map(r=>[r.id,r.stage]),[['rifle',3],['pistol',3]]);
  console.log('双终阶连续实射通过',result);
}
async function main(){
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  const p=await browser.newPage({viewport:{width:1280,height:720},isMobile:true,hasTouch:true,offline:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
  try{await play(p);assert.deepEqual(errors,[]);}
  catch(err){console.error(errors);await p.screenshot({path:path.join(out,'evo20-live-error.png')});throw err;}
  finally{await browser.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
