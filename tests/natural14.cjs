// 从首波正常开局，不修改金币、掉落、敌人、抽卡或装备。测试驱动瞄准，战斗加速。
// 每一笔交易点 HTML 按钮，首领战按真实游戏时间判定。只写入临时浏览器存储。
'use strict';
const {chromium}=require('playwright-core');
const {visible,track}=require('./balance.cjs');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(root,'dist','cat-strike.html'))).href;
// 首店锁定医疗扳手并追踪轻机枪，第三波购买机枪扳手、锁扩容，第四波再买。第五波用真实遗物同时解锁双进化。
const seed=21;
function pilot(seed) {
  const create=Sim.create,step=Sim.step;
  Sim.create=(...args)=>{args[4]=seed;return window.run=create(...args);};
  window.drive={frames:0,stop:false,captured:false,shots:0,activations:0,seen:new Set(),pending:[]};
  // 一次 100 毫秒输入中，冲锋枪可能开火两次，按实际发射事件计数。
  const down=Bounty.down;
  Bounty.down=(s,...args)=>{
    down(s,...args);
    if(s.bounty.active&&s.bounty.active.outcome)window.drive.bossTime=Number(s.bounty.active.elapsed.toFixed(3));
  };
  const play=Sim.onSound;
  Sim.onSound=id=>{
    if(Object.hasOwn(Sim.weapons,id)&&Sim.weapons[id].mag)window.drive.shots++;
    if(play)play(id);
  };
  // 每次决定输入后推进 100 毫秒，内部物理仍按 60Hz。只改变播放速度，不改模拟时钟。
  Sim.step=(s,input,dt)=>{
    const status=window.drive;
    if(status.stop)return;
    if(s.phase==='countdown'){step(s,{reload:true},.1);return;}
    if(s.phase!=='fight'){step(s,input,dt);return;}
    // 只记录队列长度。瞄准仍只遍历已经入场的敌人。
    const waits=status.pending[s.wave-1]||(status.pending[s.wave-1]=[]);
    if(waits[waits.length-1]!==s.arrivals.length)waits.push(s.arrivals.length);
    const p=s.player;
    const {nearest,turn,tilt,fire}=track(Sim,s,'head',.21,.3);
    const near=Number.isFinite(nearest);
    const keys={turn,tilt,fire,aim:near&&nearest>=4&&Math.abs(turn)<.12,
      jump:status.frames%24===0,right:nearest<4?(status.frames%32<16?.25:-.25):0,
      reload:!near&&p.ammo<Sim.capacity(p)*.4};
    // 第六波靠近到猎蜂的 10 格索敌范围内，再扫射至第一批放飞。
    if(s.wave===6&&p.weapon==='mg'&&!status.hive){
      keys.fire=near&&nearest<9.5;
      keys.forward=near&&nearest>6?.55:0;
    }
    if(!p.ammo&&!p.reserve)keys.switchTo=Sim.slots(p).secondary;
    if(s.wave===6&&status.hive&&!status.switched){keys.slot='secondary';status.switched=true;}
    step(s,keys,.1);
    if(s.wave===6&&s.phase==='fight'){
      const visuals=s.effects.filter(fx=>fx.form===p.weapon&&fx.life>.04&&fx.life<.19);
      if(p.weapon==='mg'&&!status.hive&&visuals.length)status.stop=status.hive=true;
      if(p.weapon==='pistol'&&!status.sting&&visuals.length===2)status.stop=status.sting=true;
    }
    status.frames++;
    if(s.rogue.procs>status.activations){
      status.activations=s.rogue.procs;
      for(const id of p.lastShot&&p.lastShot.rounds||[])status.seen.add(id);
    }
    if(!status.captured&&s.wave>=3&&s.phase==='fight'&&p.lastShot&&p.lastShot.talent&&
       s.eng.towers.length&&s.actors.some(a=>!a.dead)){
      status.captured=status.stop=true;
    }
  };
}
async function main(){
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  const errors=[];
  const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true,offline:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(9000);
  p.on('request',r=>{if(r.url()!==entry&&!r.url().startsWith('data:'))errors.push(r.url().slice(0,120));});
  p.on('pageerror',e=>errors.push(e.message));
  fs.mkdirSync(out,{recursive:true});
  const shot=id=>p.screenshot({path:path.join(out,'play14-'+id+'.png')});
  const state=()=>p.evaluate(()=>JSON.parse(render_game_to_text()));
  const click=sel=>p.locator(sel).first().tap();
  const tab=id=>click('[data-shelf="'+id+'"]');
  const buy=id=>click('[data-good="'+id+'"]');
  try{
    await p.goto(entry);
    await p.waitForFunction(()=>typeof render_game_to_text==='function'&&Achievements.ready());
    await p.addScriptTag({content:'const assert={ok(v){if(!v)throw Error("瞄准数据异常");}};'+visible.toString()+'\n'+track.toString()});
    await p.evaluate(pilot,seed);
    await click('[data-mode=survival]');await click('[data-value=easy]');await click('[data-cmd=start]');
    let lockedPrice;
    for(let n=1;n<=6;n++){
      for(;;){
        await p.waitForFunction(()=>drive.stop||run.phase==='end'||['shop','level'].includes(Screens.current()),null,{timeout:30000});
        if((await state()).screen==='level'){
          await click('.xpCard.growth');
          continue;
        }
        const stopped=await p.evaluate(()=>drive.stop);
        if(!stopped)break;
        const mode=await p.evaluate(()=>drive.sting?'sting':drive.hive?'hive':'proc');
        if(mode!=='proc'){
          const id=mode==='sting'?'pistol':'mg';
          const lanes=await p.evaluate(k=>run.effects.filter(fx=>fx.form===k).map(fx=>fx.lane),id);
          if(id==='pistol')assert.deepEqual(lanes.sort(),[-1,1]);
          else assert(lanes.length>0);
          const slot=p.locator('#weaponSlots button[data-weapon="'+id+'"]');
          assert.equal(await slot.getAttribute('aria-pressed'),'true');
          assert.equal(await slot.locator('[data-art="evo:'+id+':0:3"]').count(),1);
          assert.equal(await p.locator('#gun').innerText(),id==='mg'?'蜂巢机群':'蜂后双刺');
        }
        await shot(mode);await p.evaluate(()=>{drive.stop=false;});
      }
      const s=await state();
      console.log('清场',s.wave,s.phase,s.player.hp,'生命',s.player.kills,'击败',s.player.money,'金币',s.rogue.procs,'强化');
      assert.equal(s.phase,'buy');assert.equal(s.wave,n);assert(!s.player.dead);assert(!s.eng.towers.length);
      const total=Math.round(5*(100+10*(n-1))/100);
      const batches=await p.evaluate(i=>drive.pending[i],n-1);
      assert.deepEqual(batches,Array.from({length:total+1},(_,i)=>total-i),'简单第 '+n+' 波应逐个出场');
      assert.equal(s.incoming.length,0);assert.equal(s.others.length,0);
      if(n===6){
        assert.deepEqual(new Set(s.evolved),new Set(['pistol','mg']));
        assert.deepEqual(s.gadgets,['gdEscortTool']);
        assert(s.rogue.slots.skill.includes('hunt'));
        break;
      }
      if(n===5){
        assert.deepEqual(new Set(s.evolved),new Set(['pistol','mg']));
        assert((await p.locator('#shopInfo').innerText()).includes('蜂后双刺'));
        await shot('evolved');
        await tab('bounty');
        console.log(s.bounty.result);
        assert.equal(s.bounty.result.tier,'rush');
        assert.equal(s.treasures.last.id,'queen');
        assert.equal(s.treasures.last.level,1);
        assert.equal(s.bounty.result.gold,750);
        assert.equal(s.bounty.free,1);assert.equal(s.bounty.offers.length,3);
        await shot('prize');await buy('bounty:'+s.bounty.offers[0].id);
        assert.equal((await state()).bounty.free,0);
        await tab('weapons');await buy('ammo');
        assert((await state()).evolved.includes('mg'));
        await shot('weapons');await tab('evo');await tab('evo-mg');await shot('double');
        await click('.shopFoot [data-cmd=back]');
        continue;
      }
      if(n===1){
        assert(await p.locator('#rewardToast').isHidden());
        assert.equal(await p.locator('.stockCard').count(),6);
        assert.equal(s.market.tracked,'pistol');
        await shot('market');await tab('evo');await shot('recipe');await tab('growth');
        await buy('triple');await buy('bounce');
        assert.equal((await state()).player.money,s.player.money-520);
        // 首店支付天赋和弹头各 260 金币。暂缓购买医疗扳手，下一波再买。
        await click('[data-pin=medicKit]');
        await shot('locked');
        await tab('evo');await tab('evo-mg');await buy('track:mg');
      }
      if(n===2){
        assert(s.market.offers[4].locked&&s.market.offers[4].id==='medicKit');
        await shot('carried');await buy('hunt');await buy('bell');await buy('medicKit');
        await tab('weapons');await buy('mg');
      }
      if(n===3){
        await buy('gunKit');await buy('gdEscortTool');await shot('workshop');
        await tab('weapons');await buy('ammo');
        await tab('growth');await buy('refresh');await buy('bell');
        assert.equal((await state()).rogue.levels.bell,2);
        await buy('refresh');await buy('refresh');
        // 第三波六名敌人，当前金币不足。使用真实锁定格把扩容留至下一波。
        const shop=await state();
        lockedPrice=shop.market.offers.find(o=>o.id==='capacity').price;
        assert(lockedPrice>shop.player.money);
        await click('[data-pin=capacity]');
        assert.equal((await state()).player.money,shop.player.money);
      }
      if(n===4){
        await tab('weapons');await buy('ammo');
        if(await p.locator('[data-good=armor]').isEnabled())await buy('armor');
        const held=s.market.offers.find(o=>o.id==='capacity');
        assert(held.locked);assert.equal(held.price,lockedPrice);
        await tab('growth');await buy('capacity');
        assert.equal((await state()).magazine,68);
        await buy('crit');
        await tab('bounty');await buy('bounty:rush');await shot('contract');
      }
      const slots=(await state()).rogue.slots;
      assert(slots.skill.includes('triple')&&slots.round.includes('bounce'));
      if(n>=2)assert(slots.skill.includes('hunt')&&slots.round.includes('bell'));
      await click('.shopFoot [data-cmd=back]');
    }
    const proof=await p.evaluate(()=>({...drive,seen:[...drive.seen],towers:run.eng.blueprints.gun}));
    assert(proof.seen.includes('bounce'));assert(proof.shots>10&&proof.activations>0&&proof.captured);
    console.log(proof);assert.deepEqual(proof.towers,[1,0,0]);assert(proof.bossTime<=20);
    assert(proof.hive&&proof.sting);
    assert.deepEqual(errors,[]);
  }catch(err){
    console.error(errors);await shot('error');throw err;
  }finally{await b.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
