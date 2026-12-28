// Exercise the exact release ZIP through the MiniTool SDK. All hosting stays on loopback.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const {scanAndFire}=require('./play-keys.cjs');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'artifacts');
const sdk = path.join(root, 'node_modules', '@skillbuilder', 'miniapp-simulator');
const files = {
  '/jszip.js': path.join(root, 'node_modules', 'jszip', 'dist', 'jszip.min.js'),
  '/sw.js': path.join(sdk, 'dist', 'sw', 'miniapp-simulator-service-worker.js'),
};
for(const f of fs.readdirSync(path.join(sdk,'lib'))) {
  if (/^index\.js$|^(index|options)-[\w-]+\.mjs$/.test(f)) files['/'+f]=path.join(sdk,'lib',f);
}
function serve(req,res) {
  if (req.url === '/') {
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.end('<!doctype html><meta charset="utf-8"><div id="mount" style="width:500px;height:960px"></div><script src="/jszip.js"></script>');
  }
  const file=files[req.url];
  if (!file || typeof file!=='string') {res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',file.endsWith('.zip')?'application/zip':'application/javascript');
  res.end(fs.readFileSync(file));
}
async function main() {
  fs.mkdirSync(out,{recursive:true});
  const server=http.createServer(serve);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
    const page=await browser.newPage({viewport:{width:520,height:980},hasTouch:true});
    const errors=[], blocked=new Set();
    page.setDefaultTimeout(9000);
    await page.context().route('**/*',route=>{
      const url=route.request().url();
      if(url.startsWith(origin+'/')) return route.continue();
      blocked.add(new URL(url).hostname);
      return route.abort();
    });
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error' && !m.text().includes('Failed to load resource')) errors.push(m.text().slice(0,220));});
    await page.goto(origin);
    const zip=path.join(out,'xhs-cat-strike-'+require('../package.json').version+'.zip');
    // 直接交给模拟器原包，避免 Service Worker 接管测试站的 ZIP 请求。
    await page.evaluate(async encoded=>{
      const {createMiniAppSimulator}=await import('/index.js');
      const sim=createMiniAppSimulator({
        mount:'#mount',renderer:'iframe-service-worker',serviceWorker:{scriptUrl:'/sw.js'},
        device:'iphone-15-pro',contentMode:'fullscreen',tracker:false
      });
      window.sim=sim;
      const release=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
      await sim.loadZip(release.buffer);
    },fs.readFileSync(zip,'base64'));
    await page.waitForTimeout(850);
    const frame=page.frames().find(f=>f.url().includes('/index.html'));
    assert(frame, 'Missing game frame: '+page.frames().map(f=>f.url()).join(', '));
    const state=()=>frame.evaluate(()=>JSON.parse(window.render_game_to_text()));
    await frame.waitForFunction(()=>typeof window.render_game_to_text==='function');
    assert.equal((await state()).screen,'home');
    const landscape=async label=>{
      const layout=await frame.evaluate(()=>{
        const root=document.getElementById('root'),visible=document.querySelector('#overlay[hidden]')?'#modes .mode':'#panel';
        const el=document.querySelector(visible),r=el.getBoundingClientRect();
        return {horizontal:root.offsetWidth>=root.offsetHeight,turn:root.classList.contains('rotated'),
          expected:innerHeight>innerWidth,wide:el.offsetWidth>el.offsetHeight,
          inside:r.left>=-1&&r.top>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1};
      });
      assert(layout.horizontal&&layout.turn===layout.expected&&layout.wide&&layout.inside,label+' '+JSON.stringify(layout));
      await page.screenshot({path:path.join(out,'host-'+label+'.png')});
    };
    await landscape('home');
    await frame.locator('#rewards').tap();
    await frame.locator('[data-charm="8"]').tap();
    assert.equal(await frame.locator('.charmTile canvas').count(),8);
    assert.match(await frame.locator('.caseHeader b').innerText(),/赋能/);
    await page.screenshot({path:path.join(out,'host-achievements.png')});
    await frame.locator('header [data-cmd=back]').tap();
    await frame.locator('#settings').tap();
    assert.equal((await state()).screen,'settings');
    assert.equal(await frame.locator('[data-move]').count(),9);
    await frame.locator('[data-setting=flip]').tap();
    await page.screenshot({path:path.join(out,'host-controls.png')});
    await frame.locator('[data-setting=cancel]').tap();
    assert.equal((await state()).screen,'home');
    await frame.locator('[data-mode="survival"]').tap();
    assert.equal(await frame.locator('.mapSet .map').count(),8);
    await landscape('survival-setup');
    await frame.locator('[data-cmd="intel"]').tap();
    assert.equal(await frame.locator('button[data-enemy]').count(),12);
    await frame.locator('[data-enemy="frost"]').tap();
    assert.match(await frame.locator('#intelTip').innerText(),/25%/);
    await page.screenshot({path:path.join(out,'host-intel.png')});
    await frame.locator('header [data-cmd=back]').tap();
    await frame.locator('[data-value=reef]').tap();
    await frame.locator('[data-value=easy]').tap();
    await frame.locator('[data-cmd="start"]').tap();
    await frame.waitForFunction(()=>JSON.parse(window.render_game_to_text()).steps>5);
    await page.screenshot({path:path.join(out,'host-fight.png')});
    assert.equal((await state()).map,'泡泡水族馆');
    // 用 ZIP 中的实际战斗收入交易，确认原生容器触摸、锁定与金币结算一致。
    await scanAndFire(frame);
    await frame.locator('[data-good=refresh]').waitFor({timeout:45000});
    const store=await state(),cards=store.market.offers;
    assert.equal(store.player.kills,5);
    assert.equal(store.player.money,1300+store.headGold);
    assert.equal(cards.length,6);
    assert(cards.every(c=>c.price>0));
    const i=cards.findIndex(c=>c.kind==='round'),round=cards[i];
    assert(round&&round.price===260);
    await frame.locator('[data-pin="'+round.id+'"]').tap();
    await frame.locator('[data-good=refresh]').tap();
    const fresh=await state();
    assert.equal(fresh.player.money,store.player.money-100);
    assert(fresh.market.offers[i].locked&&fresh.market.offers[i].id===round.id);
    assert(fresh.market.offers.every(c=>c.locked||!cards.some(o=>o.id===c.id)));
    await page.screenshot({path:path.join(out,'host-locked20.png')});
    await frame.locator('[data-good="'+round.id+'"]').tap();
    const paid=await state();
    assert.equal(paid.player.money,fresh.player.money-round.price);
    assert(paid.market.offers[i].sold&&!paid.market.offers[i].locked);
    assert.equal(paid.rogue.levels[round.id],1);
    console.log('SDK 生存首波实测',round.name,store.player.money,'刷新后',fresh.player.money,'购买后',paid.player.money);
    await frame.locator('.shopFoot [data-cmd=back]').tap();
    await frame.waitForFunction(()=>JSON.parse(render_game_to_text()).wave===2);
    const next=await state();
    assert.equal(next.wave,2);
    await frame.locator('#pause').tap();
    assert.equal((await state()).screen,'pause');
    await frame.locator('[data-cmd=home]').tap();
    assert.equal((await state()).screen,'home');
    for (const mode of ['bomb','bio']) {
      await frame.locator('[data-mode='+mode+']').tap();
      await landscape(mode+'-setup');
      if (mode==='bomb') {
        await frame.locator('[data-value="20"]').tap();
        await frame.locator('[data-value="rail"]').tap();
      } else await frame.locator('[data-value="park"]').tap();
      await frame.locator('[data-cmd="start"]').tap();
      await frame.waitForFunction(()=>JSON.parse(window.render_game_to_text()).steps>5);
      const started=await state();
      assert.equal(started.phase,'buy');assert.equal(started.mode,mode);
      assert.equal(started.map,mode==='bomb'?'云端车站':'橘子球场');
      assert.deepEqual(started.alive,mode==='bomb'?[20,20]:[12,0]);
      assert.equal(Boolean(started.barriers),mode==='bomb');
      await page.screenshot({path:path.join(out,'host-'+mode+'.png')});
      await frame.locator('#special').tap();
      assert.equal((await state()).screen,'shop');
      if(mode==='bomb'){
        assert.equal(started.pack.owner,0);
        await frame.locator('[data-carry=list]').tap();
        assert.equal(await frame.locator('.packList button').count(),20);
        await frame.locator('[data-carry="18"]').tap();
        assert.equal((await state()).pack.owner,18);
      }
      await frame.locator('[data-good=armor]').tap();
      assert.equal((await state()).player.armor,50);
      await frame.locator('.shopFoot [data-cmd=back]').tap();
      await frame.locator('#pause').tap();
      await frame.locator('[data-cmd=home]').tap();
      assert.equal((await state()).screen,'home');
    }
    assert.deepEqual(errors,[]);
    if(blocked.size) console.log('External simulator requests blocked:',[...blocked]);
    console.log('SDK ZIP load, controls, field guide, all three modes, 20v20, barrier, shopping, pause and lobby passed.');
  } finally {
    if(browser) await browser.close();
    server.closeAllConnections();server.close();
  }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
