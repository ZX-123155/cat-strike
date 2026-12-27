// 只固定自然抽签的随机种子。使用包内入口、真实时钟、触屏和只读快照，不写入对局状态。
// node tests/natural-hero.cjs [game/index.html、dist/cat-strike.html 或历史 ZIP 路径]
'use strict';
const {chromium}=require('playwright-core');
const {unzipSync}=require('fflate');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const {pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2] || path.join(root,'dist','cat-strike.html'));
const standalone=path.extname(file).toLowerCase()==='.html';
const source=file===path.join(root,'game','index.html')?pathToFileURL(path.dirname(file)+path.sep).href:'';
const files=standalone?null:unzipSync(fs.readFileSync(file));
const artifacts=path.join(root,'artifacts');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.woff2':'font/woff2','.webp':'image/webp','.json':'application/json'};
async function scenario(browser,map,weapon,seed) {
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,offline:standalone});
  const read=()=>p.evaluate(()=>JSON.parse(render_game_to_text()));
  const tap=selector=>p.locator(selector).tap();
  const errors=[];
  const origin='https://offline.test';
  p.on('pageerror',e=>errors.push(e.message));
  if(standalone) p.on('request',r=>{
    if(source && r.url().startsWith(source))return;
    if(r.url()!==pathToFileURL(file).href && !r.url().startsWith('data:'))errors.push(r.url().slice(0,100));
  });
  else await p.route('**/*',async route=>{
    const url=new URL(route.request().url()), id=url.pathname.slice(1);
    if(url.origin!==origin || !files[id]){
      if(id!=='favicon.ico')errors.push('包外请求 '+url.pathname);
      return route.abort();
    }
    await route.fulfill({status:200,body:Buffer.from(files[id]),contentType:types[path.extname(id)]});
  });
  try{
    await p.goto(standalone?pathToFileURL(file).href:origin+'/index.html');
    await p.evaluate(()=>document.fonts.ready);
    await tap('[data-mode=bio]');
    await tap('[data-value='+map+']');
    await tap('[data-value=hard]');
    // 2.0 的十二人房有两名母体，原种子可能让玩家在觉醒前被感染。
    // 按版本选择可自然觉醒的开局，历史单文件和 ZIP 保留原种子。
    const rooms=await p.evaluate(()=>!!Sim.bioRooms);
    if(rooms)seed=0;
    // 音效使用独立的随机噪声，只固定下一次开局所用的种子。
    await p.evaluate(value=>{window.originalRandom=Math.random;Math.random=()=>value/4294967296;},seed);
    await tap('[data-cmd=start]');
    await p.evaluate(()=>{Math.random=window.originalRandom;delete window.originalRandom;});
    const initial=await read();
    assert.deepEqual(initial.alive,[12,0]);
    if(rooms)assert.equal(initial.motherCount,2);
    assert.equal(initial.phase,'buy');
    await p.waitForFunction(()=>JSON.parse(render_game_to_text()).canHero,null,{timeout:60000});
    const order=await read();
    assert.equal(order.phase,'fight');
    assert.ok(order.alive[0]<=3 && order.alive[1]>0);
    await tap('#special');
    await p.locator('#panel.awakening').waitFor({timeout:2500});
    const frozen=await read();
    await p.waitForTimeout(350);
    assert.equal((await read()).time,frozen.time);
    await tap('[data-awaken='+weapon+']');
    const active=await read();
    assert.equal(active.player.weapon,weapon);
    assert.equal(active.player.hp,200);
    await tap('[data-act=fire]');
    await p.waitForFunction(id=>JSON.parse(render_game_to_text()).player.lastShot?.weapon===id,weapon,{timeout:2500});
    const fired=await read();
    assert.equal(fired.player.kind,'hero');
    assert.ok(fired.player.shot>0 || fired.projectiles.length>0 || fired.player.lastShot.hits>0);
    await p.screenshot({path:path.join(artifacts,'natural-'+weapon+'.png')});
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({map,weapon,seed,opened:order.time,human:order.alive[0],infected:order.alive[1],attack:fired.player.lastShot.weapon}));
  }finally{await p.close();}
}
async function run(){
  fs.mkdirSync(artifacts,{recursive:true});
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    await Promise.all([scenario(b,'reef','launcher',standalone?1:2206186229),scenario(b,'park','blade',standalone?24:1602925022)]);
  }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
