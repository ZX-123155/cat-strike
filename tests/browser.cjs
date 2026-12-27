// Browser acceptance tests use real keyboard, mouse and multitouch dispatch. No gameplay state is injected.
'use strict';
const {scanAndFire}=require('./play-keys.cjs');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const entry=pathToFileURL(path.join(root,'game','index.html')).href;
const output=path.join(root,'artifacts');
const failures=[];
const state=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
const snap=(p,id)=>p.screenshot({path:path.join(output,id+'.png')});
const center=async (p,selector)=>{
  const b=await p.locator(selector).boundingBox();
  assert(b && b.width>0 && b.height>0,selector+' must be visible');
  return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};
};
async function open(browser,width,height,mobile,host,mockRanks=false) {
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>failures.push(String(e)));
  await p.route(/^https?:/,r=>{failures.push('network request '+r.request().url());return r.abort();});
  if(host) await p.addInitScript(()=>{
    window.xhs={launchOptions:{miniToolEnv:{}},miniTool:{
      async getLaunchOptions(){return {miniToolEnv:{buildVersion:9550000}};},
      async getWindowInfo(){return {safeArea:{top:22},menuButtons:{capsule:{bottom:47,width:110,height:36}}};}
    }};
  });
  if(mockRanks) await p.addInitScript(()=>{
    const records=Array.from({length:9},(_,i)=>({
      wave:2+i,kills:5+6*i,map:i%2?'dock':'town',difficulty:'normal',score:150+160*i
    }));
    const calls=window.mockBoard={reads:0,cache:'',scores:[],writes:0};
    window.xhs={launchOptions:{miniToolEnv:{buildVersion:9510000}},miniTool:{
      async getStorage({key}) {return {errMsg:'getStorage:ok',data:key==='cat_strike.survival.v1'?JSON.stringify(records):''};},
      async setStorage({key,data}) {
        if(key==='cat_strike.survival.v1'){calls.writes++;calls.cache=data;}
        if(key==='cat_strike.achievements.v1')calls.achievements=JSON.parse(data);
        return {errMsg:'setStorage:ok'};
      },
      async getRankList({board}){
        calls.reads++;
        if(board===1) throw {errCode:1005};
        return {data:Array.from({length:12},(_,i)=>({rank:i+1,score:200-i*10,
          nickname:i===0?'<b>用文本显示</b>':i===1?null:'测试队员'+(i+1)}))};
      },
      async getMyRank(){return calls.scores.length?{status:'EXACT',rank:13,score:calls.scores[0].score}:{status:'NO_SCORE'};},
      async submitScore({board,score}) {calls.scores.push({board,score});return {score};}
    }};
  });
  await p.goto(entry);
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForFunction(()=>document.getElementById('loading').hidden);
  assert.equal((await state(p)).screen,'home');
  return p;
}
async function assertFit(p) {
  const dims=await p.evaluate(()=>{
    const el=document.getElementById('panel');
    return [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight];
  });
  assert(dims[0]<=1 && dims[1]<=2,'panel overflow '+dims.join('x')+' in '+JSON.stringify(p.viewportSize()));
}
async function desktop(browser) {
  const p=await open(browser,1280,720,false,false);
  await snap(p,'lobby');
  await p.locator('#trophy').click();
  assert.match(await p.locator('.rankFoot').innerText(),/仅本次打开/);
  assert.equal(await p.locator('[data-rank=online]').count(),0);
  await p.keyboard.press('Escape');
  await p.locator('.sound').click();
  assert.equal(await p.locator('.sound').getAttribute('data-ui'),'mute');
  await p.locator('.sound').click();
  await p.locator('#help').click();
  await p.keyboard.press('Escape');
  await p.locator('[data-mode=survival]').click();
  await assertFit(p);
  await p.locator('[data-cmd=intel]').click();
  assert.equal(await p.locator('[data-enemy]').count(),12);
  assert.equal(await p.locator('[data-enemy] canvas').count(),12);
  await snap(p,'enemies');await assertFit(p);
  await p.locator('[data-enemy=medic]').click();
  assert.match(await p.locator('#intelTip').innerText(),/绿色十字/);
  await p.keyboard.press('Escape');
  assert.equal((await state(p)).config.difficulty,'normal');
  await p.locator('[data-value=easy]').click();
  await p.locator('[data-cmd=start]').click();
  const before=await state(p);
  assert.equal(before.difficulty,'easy');
  await snap(p,'survival');
  await p.mouse.move(610,340);await p.mouse.down();
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.kills>0);
  await p.mouse.up();
  const kill=await state(p);
  // 刷怪预警期间已能射击，首杀可能发生在自动换弹后的第一发。用总弹量验证消耗。
  const spent=before.player.ammo+before.player.reserve-kill.player.ammo-kill.player.reserve;
  assert(spent>=2 && kill.player.money-before.player.money>=200,
    JSON.stringify({spent,ammo:kill.player.ammo,reserve:kill.player.reserve,money:kill.player.money}));
  assert(kill.player.ammo<12,'手动换弹前需要未满的弹匣');
  await p.keyboard.press('r');
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.ammo===12);
  await p.keyboard.press('b');
  assert.equal((await state(p)).screen,'battle');
  assert(await p.locator('#buy').isDisabled());
  await p.keyboard.press('3');await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.weapon==='knife');
  await p.keyboard.press('2');await p.keyboard.press('Space');
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.jump>0);
  const start=await state(p);
  await p.keyboard.down('w');await p.keyboard.down('ArrowRight');await p.waitForTimeout(210);
  await p.keyboard.up('ArrowRight');await p.keyboard.up('w');
  const moved=await state(p);
  assert(moved.player.x>start.player.x && moved.player.a>start.player.a);
  await p.keyboard.press('Escape');
  const paused=await state(p);await p.waitForTimeout(150);assert.equal((await state(p)).time,paused.time);
  await p.locator('[data-cmd=help]').click();await p.keyboard.press('Escape');
  assert.equal((await state(p)).screen,'pause');
  await p.locator('[data-cmd=home]').click();
  await p.close();
  console.log('Desktop — aim, fire, credit, reload, shop lock, movement, switch, jump, pause and help passed.');
}
async function touchBattle(browser,width,height,host) {
  const p=await open(browser,width,height,true,host);
  const cdp=await p.context().newCDPSession(p);
  const event=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const tap=q=>p.locator(q).tap();
  await tap('[data-mode=survival]');await tap('[data-value=town]');await assertFit(p);await tap('[data-cmd=start]');
  const v=width<height;
  if (host&&!v) assert((await p.locator('#pause').boundingBox()).y>=47);
  const stick=Object.assign(await center(p,'#stick'),{id:1});
  const fire=Object.assign(await center(p,'[data-act=fire]'),{id:2});
  const advance=Object.assign({},stick,v?{x:stick.x+34}:{y:stick.y-34});
  const turn=Object.assign({},fire,v?{y:fire.y+82}:{x:fire.x+82});
  await event('touchStart',[stick]);await event('touchMove',[advance]);
  await event('touchStart',[advance,fire]);await p.waitForTimeout(370);
  await event('touchMove',[advance,turn]);await p.waitForTimeout(100);
  await event('touchEnd',[]);
  const s=await state(p);
  assert(s.player.x>4 && s.player.a>.22 && s.player.ammo<12,'simultaneous movement, drag & fire '+JSON.stringify(s.player));
  await tap('[data-act=jump]'); await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.jump>0);
  await tap('[data-act=aim]');await p.waitForSelector('[data-act=aim].on');
  await tap('[data-act=reload]');await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.reload>0);
  await tap('[data-act=melee]');await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.weapon==='knife');
  await p.setViewportSize({width:height,height:width});
  await p.waitForTimeout(100);await tap('#pause');
  assert.equal((await state(p)).screen,'pause');
  await tap('[data-cmd=home]');await p.close();
  console.log('Touch —',width,height,'dual pointers, drag, jump, zoom, reload, switch, rotation and pause passed.');
}
async function shopping(browser) {
  const p=await open(browser,844,390,true,true);
  const tap=q=>p.locator(q).tap();
  await tap('[data-mode=survival]');await tap('[data-value=easy]');await tap('[data-cmd=start]');
  await scanAndFire(p);
  await p.waitForSelector('[data-good=refresh]',{timeout:42000});
  await p.waitForTimeout(280);
  const arrival=await state(p);
  assert.equal(arrival.phase,'buy');assert.equal(arrival.player.kills,5);
  assert.equal(arrival.headGold%100,0);assert(arrival.headGold<=500);
  assert.equal(arrival.player.money,1300+arrival.headGold);assert.equal(arrival.timer,0);
  assert.equal(await p.locator('#shopTimer').count(),0);
  assert(await p.locator('.frozen').isVisible());
  await assertFit(p);await snap(p,'store');
  const offers=()=>p.locator('#goods [data-good]').evaluateAll(list=>list.map(b=>b.dataset.good));
  const first=await offers();assert.equal(new Set(first).size,6);
  await p.keyboard.down('w');
  await p.waitForTimeout(10500);
  await p.keyboard.up('w');
  const still=await state(p);
  assert.equal(still.screen,'shop');assert.equal(still.steps,arrival.steps);
  assert.equal(still.time,arrival.time);assert.deepEqual(still.player,arrival.player);
  await tap('[data-good=refresh]');
  assert.equal((await state(p)).player.money,arrival.player.money-100);
  const changed=await offers();assert.notDeepEqual(first.slice().sort(),changed.slice().sort());
  await tap('[data-good='+changed[0]+']');
  const paid=await state(p);
  assert.equal(paid.levels[changed[0]],1);
  assert(await p.locator('[data-good='+changed[0]+']').isDisabled());
  await tap('[data-shelf=build]');await assertFit(p);
  assert.equal(await p.locator('.perk.active').count(),1);
  await snap(p,'inventory');
  await tap('[data-shelf=weapons]');await assertFit(p);await snap(p,'gear');
  await tap('[data-good=armor]');
  assert.equal((await state(p)).player.armor,50);
  await tap('[data-shelf=growth]');
  assert.deepEqual(await offers(),changed);
  assert.equal((await state(p)).steps,arrival.steps);
  await tap('.shopFoot [data-cmd=back]');
  await p.keyboard.press('b');
  assert.equal((await state(p)).phase,'countdown');
  for(const n of [3,2,1]) {
    await p.waitForFunction(n=>document.getElementById('waveSeconds').textContent===String(n),n);
    const wait=await state(p);
    assert.equal(wait.screen,'battle');assert.equal(wait.alive[1],0);
    assert(await p.locator('#waveLaunch').isVisible());
    if(n===3) await snap(p,'countdown');
  }
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).wave===2);
  const next=await state(p);
  assert.equal(next.screen,'battle');assert.equal(next.phase,'fight');
  assert(next.time-arrival.time>=2.999 && next.time-arrival.time<3.4);
  assert(await p.locator('#waveLaunch').isHidden());
  assert.equal(next.levels[changed[0]],1);assert.equal(next.player.money,paid.player.money-500);
  await p.keyboard.press('b');assert.equal((await state(p)).screen,'battle');
  await tap('#pause');await tap('[data-cmd=build]');await assertFit(p);await snap(p,'growth');
  assert.equal(await p.locator('.perk.active').count(),1);
  await tap('header [data-cmd=back]');await tap('[data-cmd=home]');
  await tap('[data-mode=survival]');await tap('[data-cmd=start]');
  assert.equal((await state(p)).levels[changed[0]],0);
  await p.close();
  console.log('Survival — cleared five enemies, 10.5s frozen shop, six cards, refresh, buy, manual close, 3-2-1 and reset passed.');
}
async function leaderboard(browser) {
  const p=await open(browser,390,844,true,false,true);
  const tap=q=>p.locator(q).tap();
  const calls=()=>p.evaluate(()=>window.mockBoard);
  const close=()=>tap('header [data-cmd=back]');
  await tap('#trophy');await assertFit(p);await snap(p,'ranks-portrait');
  assert.equal(await p.locator('.rankLine:not(.titles)').count(),5);
  await tap('[data-rank=next]');assert.equal(await p.locator('.rankLine:not(.titles)').count(),4);
  await tap('[data-rank=prev]');assert.equal((await calls()).reads,0);
  await tap('[data-rank=hard]');await p.waitForSelector('.noScores');
  await close();assert.equal((await state(p)).screen,'home');
  await tap('[data-mode=survival]');await tap('[data-value=hard]');
  await tap('#panel [data-cmd=ranks]');await close();
  assert.equal((await state(p)).screen,'setup');
  assert.equal((await state(p)).config.difficulty,'hard');
  await tap('[data-cmd=start]');
  // 敌人会绕开出生点的正向枪线。用真实转向和射击键取得首杀，再停手等待自然结算。
  await scanAndFire(p,1);
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.kills>0,null,{timeout:16000});
  await p.waitForSelector('.scoreStrip',{timeout:36000});
  await assertFit(p);await snap(p,'end');
  const points=Number(await p.locator('.scoreStrip b').textContent());
  assert(points>=10);
  await tap('#panel [data-cmd=ranks]');assert.equal(await p.locator('.recent').count(),1);
  assert.equal((await calls()).writes,1);assert.equal((await calls()).scores.length,0);
  assert.equal((await calls()).achievements.progress.first,1);
  await tap('[data-rank=online]');await p.waitForSelector('[data-rank=submit]');
  await assertFit(p);await snap(p,'ranks-public-test');
  assert.equal(await p.locator('.global b').count(),0);
  assert.match(await p.locator('.global').innerText(),/匿名玩家/);
  await tap('[data-rank=normal]');assert.equal(await p.locator('[data-rank=submit]').count(),0);
  await tap('[data-rank=hard]');await p.waitForSelector('[data-rank=submit]');
  assert.equal((await calls()).scores.length,0);
  await tap('[data-rank=submit]');await p.getByText(/提交成功/).waitFor();
  assert.deepEqual((await calls()).scores,[{board:3,score:points}]);
  assert.match(await p.locator('.rankFoot').innerText(),/13/);
  await close();await tap('#panel [data-cmd=ranks]');await tap('[data-rank=online]');
  await p.getByText(/提交成功/).waitFor();
  assert.equal(await p.locator('[data-rank=submit]').count(),0);
  assert.equal((await calls()).writes,1);
  await tap('[data-rank=easy]');await p.waitForSelector('[data-rank=online]',{state:'detached'});
  assert.match(await p.locator('.rankFoot').innerText(),/未授权/);
  assert.doesNotMatch((await calls()).cache,/昵称|测试队员|用文本显示/);
  await close();await tap('[data-cmd=home]');
  await p.setViewportSize({width:844,height:390});await tap('#trophy');
  await tap('[data-rank=normal]');await assertFit(p);await snap(p,'ranks');
  await p.close();
  console.log('Ranking — natural end, persistence, pagination, opt-in, exactly once and denied host fallback passed using local mocks.');
}
async function matrix(browser) {
  const p=await open(browser,844,390,true,true);
  const tap=q=>p.locator(q).tap();
  for(const [level,size,side,id] of [['easy',5,'attack','mill'],['normal',10,'defend','isle'],['hard',20,'defend','mill']]) {
    await tap('[data-mode=bomb]');
    for(const n of [level,size,side,id]) await tap('[data-value="'+n+'"]');
    await assertFit(p);await snap(p,'config-'+size);
    await tap('[data-cmd=start]');
    const init=await state(p);
    assert.equal(init.difficulty,level);assert.deepEqual(init.alive,[size,size]);assert.equal(init.phase,'buy');
    assert.equal(init.screen,'battle');
    assert(init.timer>8 && init.timer<=10);
    assert.equal(init.barriers[0],8);
    await snap(p,'gate-'+size);
    if(size===5) {
      await p.keyboard.down('w');await p.keyboard.press('Enter');await p.keyboard.press('Space');
      await p.waitForFunction(()=>JSON.parse(render_game_to_text()).time>2);
      await p.keyboard.up('w');
      const held=await state(p);
      assert.equal(held.phase,'buy');
      assert(held.player.x>7.7 && held.player.x<8);
    }
    await tap('#special');await assertFit(p);
    await tap('[data-good=armor]');await snap(p,'buy-'+size);
    await tap('.shopFoot [data-cmd=back]');
    assert.equal((await state(p)).phase,'buy');
    await tap('#buy');
    await p.waitForFunction(()=>JSON.parse(render_game_to_text()).phase==='fight',null,{timeout:18000});
    const fight=await state(p);
    assert.equal(fight.screen,'battle');assert.equal(fight.player.armor,50);assert.equal(fight.player.money,300);
    assert.equal(fight.barriers,null);assert(fight.timer>175 && fight.timer<=180);
    assert(await p.locator('#buy').isDisabled());
    await snap(p,'bomb-'+size);
    await tap('#pause');await tap('[data-cmd=home]');
  }
  await tap('[data-mode=bio]');await tap('[data-value=town]');await tap('[data-value=normal]');await tap('[data-cmd=start]');
  assert.deepEqual((await state(p)).alive,[12,0]);
  assert.equal((await state(p)).barriers,null);
  await p.keyboard.down('w');
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).player.x>8.1);
  await p.keyboard.up('w');
  await tap('#buy');await tap('[data-good=mg]');await tap('[data-good=armor]');await assertFit(p);
  assert.equal((await state(p)).player.weapon,'mg');
  await snap(p,'bio-shop');
  await p.waitForFunction(()=>JSON.parse(render_game_to_text()).alive[1]>0,null,{timeout:18000});
  const bio=await state(p);assert(bio.timer>175 && bio.timer<=180);
  assert.equal(bio.alive[1],2);
  assert.equal(bio.screen,bio.player.kind==='mother'?'mutation':'battle');
  if (bio.screen==='mutation') await tap('[data-mutation=guard]');
  await snap(p,'bio');await tap('#pause');await tap('[data-cmd=home]');
  await p.close();
  console.log('Teams — 5v5/10v10/20v20, barriers, 10s buying, free bio movement, 180s clocks and two random mothers passed.');
}
async function checkMaps(p,mode) {
  const maps=p.locator('.mapSet .map');
  const shown=await maps.evaluateAll(nodes=>nodes.map(b=>b.dataset.value).sort());
  const expected=mode==='bomb'?['mill','isle','ruins','orbit','sugar','rail']:
    ['dock','town','pine','market','reef','park','school','tower'];
  assert.deepEqual(shown,expected.sort(),mode+' 地图列表');
  if (mode==='bomb') return;
  const id=mode==='bio'?'school':'tower';
  await p.locator('[data-choice=map][data-value='+id+']').tap();
  assert.equal((await state(p)).config.map,id);
  assert.equal(await p.locator('.mapSet [aria-pressed=true]').getAttribute('data-value'),id);
}
async function geometry(browser) {
  const p=await open(browser,390,844,true,true);
  for(const dims of [[390,844],[844,390],[568,320],[320,568],[768,1024],[1366,768]]) {
    await p.setViewportSize({width:dims[0],height:dims[1]});
    await p.locator('[data-mode=bomb]').tap();
    await p.waitForTimeout(50);
    await snap(p,'size-'+dims[0]);
    await assertFit(p);
    await checkMaps(p,'bomb');
    await p.locator('header [data-cmd=back]').tap();
    await p.locator('[data-mode=bio]').tap();
    await assertFit(p);
    await checkMaps(p,'bio');
    await p.locator('header [data-cmd=back]').tap();
    await p.locator('#help').tap();await assertFit(p);
    await p.locator('header [data-cmd=back]').tap();
    await p.locator('[data-mode=survival]').tap();
    await assertFit(p);
    await checkMaps(p,'survival');
    const heights=await p.locator('.setup .row:last-child .big').evaluateAll(buttons=>buttons.map(b=>b.offsetHeight));
    assert(Math.max(...heights)-Math.min(...heights)<3,'unwanted label wrap at '+dims);
    if(dims[0]===390) await snap(p,'portrait-setup');
    await p.locator('[data-cmd=intel]').tap();await assertFit(p);
    await p.locator('[data-enemy=toxic]').tap();
    assert.match(await p.locator('#intelTip').innerText(),/中毒 4 秒/);
    await p.locator('header [data-cmd=back]').tap();
    await p.locator('header [data-cmd=back]').tap();
  }
  await p.locator('[data-mode=survival]').tap();await p.locator('[data-cmd=start]').tap();
  const active=await state(p);
  await p.evaluate(()=>{
    window.restoreHeight=Object.getOwnPropertyDescriptor(window,'innerHeight');
    Object.defineProperty(window,'innerHeight',{configurable:true,value:0});window.dispatchEvent(new Event('resize'));
  });
  await p.waitForTimeout(160);
  await p.evaluate(()=>{Object.defineProperty(window,'innerHeight',window.restoreHeight);window.dispatchEvent(new Event('resize'));});
  await p.waitForFunction(t=>JSON.parse(render_game_to_text()).time>t,active.time);
  await p.close();
  console.log('Layout — six viewports, 8/8/6 maps, delayed native safe areas and zero-height recovery passed.');
}
async function run() {
  fs.mkdirSync(output,{recursive:true});
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    await desktop(b);await touchBattle(b,844,390,true);await touchBattle(b,390,844,false);
    await shopping(b);await leaderboard(b);await matrix(b);await geometry(b);
    assert.deepEqual(failures,[]);
  } finally {await b.close();}
}
run().catch(err=>{console.error(err);console.error(failures);process.exitCode=1;});
