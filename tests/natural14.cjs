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
// 此种子第一波可选三连和焰芯，第三波出现工程学，第四波有速决悬赏。
const seed=21;
function pilot(seed) {
  const create=Sim.create,step=Sim.step;
  Sim.create=(...args)=>{args[4]=seed;return window.run=create(...args);};
  window.drive={frames:0,stop:false,captured:false,shots:0,activations:0,seen:new Set()};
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
    const p=s.player,w=Sim.weapons[p.weapon];
    const {nearest,turn,tilt,fire}=track(Sim,s,'head',.21,.3);
    const near=Number.isFinite(nearest);
    const keys={turn,tilt,fire,aim:near&&nearest>=4&&Math.abs(turn)<.12,
      jump:status.frames%24===0,right:nearest<4?(status.frames%32<16?.25:-.25):0,
      reload:!near&&p.ammo<w.mag*.4};
    if(!p.ammo&&!p.reserve)keys.switchTo=Sim.slots(p).secondary;
    step(s,keys,.1);
    status.frames++;
    if(s.rogue.procs>status.activations){
      status.activations=s.rogue.procs;
      if(p.lastShot&&p.lastShot.round)status.seen.add(p.lastShot.round);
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
  async function tool(id){
    await tab('workshop-'+id);
    await buy(id);
  }
  try{
    await p.goto(entry);
    await p.waitForFunction(()=>typeof render_game_to_text==='function'&&Achievements.ready());
    await p.addScriptTag({content:'const assert={ok(v){if(!v)throw Error("瞄准数据异常");}};'+visible.toString()+'\n'+track.toString()});
    await p.evaluate(pilot,seed);
    await click('[data-mode=survival]');await click('[data-value=easy]');await click('[data-cmd=start]');
    for(let n=1;n<=5;n++){
      for(;;){
        await p.waitForFunction(()=>drive.stop||run.phase==='end'||Screens.current()==='shop',null,{timeout:30000});
        const stopped=await p.evaluate(()=>drive.stop);
        if(!stopped)break;
        await shot('proc');await p.evaluate(()=>{drive.stop=false;});
      }
      const s=await state();
      console.log('清场',s.wave,s.phase,s.player.hp,'生命',s.player.kills,'击败',s.player.money,'金币',s.rogue.procs,'强化');
      assert.equal(s.phase,'buy');assert.equal(s.wave,n);assert(!s.player.dead);assert(!s.eng.towers.length);
      if(n===5){
        await tab('bounty');
        console.log(s.bounty.result);
        assert.equal(s.bounty.result.tier,'rush');
        assert.equal(s.treasures.last.id,'queen');
        assert.equal(s.treasures.last.level,1);
        assert.equal(s.bounty.result.gold,750);
        assert.equal(s.bounty.free,1);assert.equal(s.bounty.offers.length,3);
        await shot('prize');await buy('bounty:'+s.bounty.offers[0].id);
        assert.equal((await state()).bounty.free,0);
        break;
      }
      await tab('talents');
      if(n===1){
        assert(await p.locator('#rewardToast').isHidden());
        assert(await p.locator('[data-shelf=album]').isVisible());
        await shot('talents');
      }
      for(const [kind,id] of [['skill','triple'],['round','fuse']]){
        const ids=s.rogue.offers[kind], chosen=ids.includes(id)?id:ids[0];
        await buy('learn:'+chosen);
        if(chosen!==id){
          await tab('album');await buy('equip:'+id);await tab('talents');
        }
      }
      await tab('weapons');
      if(n===1)await buy('smg');
      if(n>1&&(await state()).player.reserve<110)await buy('ammo');
      if(n>=3&&s.player.armor<27)await buy('armor');
      if(n===2||n===3||n===4){
        await tab('workshop');
        if(n===2)for(let i=0;i<3;i++)await tool('gunKit');
        if(n===3){
          await tool('orbiter');await tab('growth');await buy('engineering');
          assert.equal((await state()).levels.engineering,1);
          await tab('workshop');
          await tab('workshop-gunKit');await shot('workshop');
        }
        if(n===4){
          await tool('medicKit');
          await tab('bounty');await buy('bounty:rush');await shot('contract');
        }
      }
      assert.deepEqual((await state()).rogue.equipped,{skill:'triple',round:'fuse'});
      await click('.shopFoot [data-cmd=back]');
    }
    const proof=await p.evaluate(()=>({...drive,seen:[...drive.seen],towers:run.eng.blueprints.gun,paid:run.bounty.result.gold}));
    assert.deepEqual(proof.seen,['fuse']);assert(proof.shots>10&&proof.activations>0&&proof.captured);
    console.log(proof);assert.deepEqual(proof.towers,[0,1,0]);assert(proof.bossTime<=20);assert.deepEqual(errors,[]);
  }catch(err){
    console.error(errors);await shot('error');throw err;
  }finally{await b.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
