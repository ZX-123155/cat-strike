// 独立 HTML 离线验收。浏览器上下文内设固定波次和测试资金，页面没有测试开关。
// 单独运行 node tests/roguelite14.cjs [HTML 路径]，默认使用 dist/cat-strike.html。
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'), out=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(root,'dist','cat-strike.html'))).href;
const errors=[],layouts=[],views=[[844,390],[568,320],[390,844],[320,568],[360,800],[768,1024],[1280,720]];
const snap=(p,id)=>p.screenshot({path:path.join(out,'run14-'+id+'.png')});
const read=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
const click=(p,sel)=>p.locator(sel).first().click();
const select=(p,id)=>click(p,'[data-shelf="'+id+'"]');
const buy=(p,id)=>click(p,'[data-good="'+id+'"]');
const back=p=>click(p,'.shopFoot [data-cmd="back"]');
const waitShop=p=>p.locator('[data-good="refresh"]').waitFor();
function fixture() {
  const create=Sim.create,step=Sim.step;
  window.simulate14=step;
  Sim.create=(...args)=>{args[4]=741;return window.s14=create(...args);};
  Sim.step=(s,...args)=>{
    if(window.hold14)return;
    const phase=s.phase;
    step(s,...args);
    if(phase==='countdown'&&s.phase==='fight')window.hold14=true;
  };
}
async function open(b,desktop=false){
  const p=await b.newPage({viewport:desktop?{width:1280,height:720}:{width:844,height:390},
    isMobile:!desktop,hasTouch:!desktop,offline:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(8000);
  p.on('pageerror',err=>errors.push(err.message));
  p.on('request',r=>{if(r.url()!==entry&&!r.url().startsWith('data:'))errors.push(r.url().slice(0,120));});
  await p.goto(entry);
  await p.waitForFunction(()=>typeof render_game_to_text==='function'&&Achievements.ready());
  await require('./fixture20.cjs').mount(p);
  await p.evaluate(fixture);
  await click(p,'[data-mode=survival]');
  await click(p,'[data-value=normal]');
  await click(p,'[data-cmd=start]');
  await p.waitForFunction(()=>window.s14&&s14.phase==='fight');
  await p.evaluate(()=>{s14.player.money=40000;for(const a of s14.actors){a.dead=true;a.hp=0;}});
  await waitShop(p);
  return p;
}
async function fit(p,name) {
  const issues=await p.evaluate(()=>{
    const panel=document.querySelector('#panel'),problems=[];
    const parent=panel.getBoundingClientRect(),bench=panel.querySelector('.shopBench'),end=panel.querySelector('.shopFoot');
    if(bench&&end){
      // 竖握时整个界面旋转 90°，碰撞需同时检查宽和高方向的相交区。
      const b=end.getBoundingClientRect();
      for(const child of bench.children){
        const a=child.getBoundingClientRect();
        const dx=Math.min(a.right,b.right)-Math.max(a.left,b.left);
        const dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
        if(dx>0&&dy>0)problems.push(['说明区域覆盖关店按钮',child.className,dx,dy]);
      }
    }
    for(const el of panel.querySelectorAll('button:not(.square),.tier0,.tier1,.tier2,.toolPane,.jobCard span,.slotNote,.loadCell,#shopInfo,.stockName,.stockCard,.stockCard small,.recipe,.trackLine,.assembly,.guideTop,.perk,.perk small')) {
      if(!el.offsetWidth)continue;
      const box=el.getBoundingClientRect(),dx=el.scrollWidth-el.clientWidth,dy=el.scrollHeight-el.clientHeight;
      if(dx>2||dy>3||box.left<parent.left-1||box.right>parent.right+1||box.top<parent.top-1||box.bottom>parent.bottom+1) {
        problems.push([el.className,el.innerText.replaceAll('\n',' ').slice(0,30),dx,dy]);
      }
    }
    if(panel.scrollWidth>panel.clientWidth+1||panel.scrollHeight>panel.clientHeight+2)
      problems.push(['panel',panel.scrollWidth-panel.clientWidth,panel.scrollHeight-panel.clientHeight]);
    return problems;
  });
  if(issues.length)layouts.push([name,p.viewportSize(),issues]);
}
async function sizes(p,name,all=views){
  for(const [width,height] of all) {
    await p.setViewportSize({width,height});
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    await fit(p,name);
  }
  await p.setViewportSize({width:844,height:390});
}
// 在状态副本上遍历 700 个条目、每个进化和全部满级值，不向游戏注入测试入口。
async function catalog(p){
  const saved=await read(p);
  for(const [width,height] of [[568,320],[320,568],[768,1024],[1300,1333]]){
    await p.setViewportSize({width,height});
    const failed=await p.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const copy={...s14,rogue:structuredClone(s14.rogue),growth:structuredClone(s14.growth),
        treasures:structuredClone(s14.treasures),gadgets:structuredClone(s14.gadgets),eng:structuredClone(s14.eng)};
      const results=[],owned=Object.keys(copy.eng.levels).concat(Gadgets.ids);
      for(const key of ['skill','round'])for(const id of Object.keys(Rogue[key]))copy.rogue.levels[id]=3;
      for(const id of Bosses.ids)copy.treasures.levels[id]=3;
      for(const id of Object.keys(copy.growth.levels))copy.growth.levels[id]=10;
      for(const id of Object.keys(copy.eng.levels))copy.eng.levels[id]=10;
      for(const id of Gadgets.ids)copy.gadgets.levels[id]=1;
      function check(page){
        Screens.shop(copy,'',page);
        const panel=document.querySelector('#panel');
        const measure=tag=>{
          for(const el of [panel,...panel.querySelectorAll('.shopBench,.toolGrid,.toolCard,.toolPane,.toolButtons button,.material,.trackLine span,.entry small,.entry b,.entry p,.guideTop,.guideTop button,.stockName,.readItem,.readLevels')]){
            if(el.offsetWidth&&(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+3)){
              results.push([page,tag,el.className,el.innerText.slice(0,14),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
            }
          }
        };
        measure('常规');
        const zoom=panel.querySelector('[data-read]');
        if(zoom){
          zoom.click();
          if(zoom.getAttribute('aria-expanded')!=='true')throw Error('无法放大 '+page);
          measure('放大');
        }
      }
      for(const k of ['skill','round','special']){
        const ids=k==='special'?owned:Object.keys(Rogue[k]);
        ids.forEach((id,i)=>check('album-'+k+'-all-'+(1+Math.floor(i/9))+'-'+id));
      }
      for(const [id,rows] of Object.entries(Evolution.paths))for(const r of rows)check('evo-'+id+'-'+r.route);
      check('album-special-all-1--groups');
      check('build');check('treasures');
      const expected=owned.length+Object.keys(Evolution.recipes).length+Bosses.ids.length;
      copy.player={...copy.player,owned:Object.keys(Evolution.paths)};
      copy.evolution=structuredClone(copy.evolution);
      Evolution.sync(copy);
      let shown=0;
      for(let i=0;i<Math.ceil(expected/16);i++){
        Screens.build(copy,true,i);
        const el=document.getElementById('panel');
        shown+=el.querySelectorAll('.loadCell').length;
        if(el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+1)results.push(['装备分页',i]);
      }
      if(shown!==expected)results.push(['装备缺项',shown,expected]);
      return results;
    });
    if(failed.length)layouts.push(['图鉴全量',p.viewportSize(),failed]);
  }
  await p.setViewportSize({width:844,height:390});
  await p.evaluate(()=>Screens.shop(s14,'','growth'));
  const restored=await read(p);
  for(const k of ['time','levels','rogue','treasures','player','market','gadgets'])assert.deepEqual(restored[k],saved[k]);
}
async function choices(p){
  const initial=await read(p);
  assert.equal(initial.wave,1);
  assert.equal(initial.market.free,undefined);
  assert(initial.market.offers.every(o=>o.price>0));
  assert.doesNotMatch(await p.locator('#panel').innerText(),/免费|赠送/);
  assert.equal(await p.locator('.stockCard').count(),6);
  assert.equal(await p.locator('#goods [data-good]').count(),6);
  await snap(p,'market');await sizes(p,'market');
  const focus=initial.market.tracked;
  await select(p,'evo');await snap(p,'evolution');await sizes(p,'evolution');
  assert.equal(await p.locator('.arsenalBook .toolCard').count(),11);
  await select(p,'evo-rifle');await buy(p,'track:rifle');
  assert.equal((await read(p)).market.tracked,'rifle');
  assert.deepEqual((await read(p)).market.offers,initial.market.offers);
  await buy(p,'track:off');
  await select(p,'growth');
  const highlights=()=>p.locator('#goods footer>span').filter({hasText:'配方'}).count();
  assert.equal(await highlights(),0,'取消追踪后不应继续标注旧配方');
  await select(p,'evo');
  await select(p,'evo-'+focus);
  await buy(p,'track:'+focus);
  await select(p,'growth');
  assert.equal(await highlights(),2);
  for(const kind of ['skill','round']){
    const o=initial.market.offers.find(o=>o.kind===kind);
    assert.equal(o.price,260);assert(o.focus);
    await select(p,'item-'+o.id);await sizes(p,'detail '+kind);
    assert.equal(await p.locator('.inspection .toolCard').count(),6);
    await buy(p,o.id);
    const s=await read(p);
    assert.equal(s.rogue.equipped[kind],o.id);
    assert.equal(s.player.money,initial.player.money-(kind==='skill'?260:520));
    await select(p,'growth');
    assert(await p.locator('[data-good="'+o.id+'"]').isDisabled());
    await fit(p,'chosen '+kind);
  }
  await select(p,'album');await sizes(p,'album');await snap(p,'talents');
  const before=await read(p);
  await click(p,'.readItem');assert.equal(await p.locator('.reading .readLevels>span').count(),3);
  assert.equal(await p.locator('.reading .readItem').getAttribute('aria-expanded'),'true');
  await snap(p,'large');await sizes(p,'large');
  await click(p,'.readItem');assert.equal(await p.locator('.reading').count(),0);
  assert.deepEqual((await read(p)).market,before.market);
  const titles=()=>p.locator('.guideShelf .toolCard b').allTextContents();
  const first=await titles();
  await select(p,'album-skill-all-2');await sizes(p,'album-next');
  assert.equal(new Set(first.concat(await titles())).size,18);
  await select(p,'album-skill-owned');assert.equal(await p.locator('.toolCard').count(),1);
  await select(p,'album-round-owned');await sizes(p,'owned bullets');
  await select(p,'album-special-owned');assert.equal(await p.locator('.emptyStock').count(),1);
  assert.equal((await read(p)).time,initial.time);
  assert.deepEqual((await read(p)).rogue,before.rogue);
  assert.deepEqual((await read(p)).market,before.market);
}
// 此靶场资助刷新成本，仍走正式随机库存和购买按钮。自然经济路径见 natural14.cjs。
async function showStock(p,id){
  await p.evaluate(id=>{
    for(let i=0;i<6000;i++){
      if(Market.items(s14).some(o=>o.id===id&&!o.disabled)){
        Screens.shop(s14,'','growth');return;
      }
      s14.player.money+=Growth.refreshCost(s14);
      Sim.buy(s14,'refresh');
    }
    throw Error('没有抽到 '+id);
  },id);
}
async function forge(p){
  await showStock(p,'engineering');
  const wallet=(await read(p)).player.money;
  await buy(p,'engineering');
  assert.equal((await read(p)).levels.engineering,1);
  assert.equal((await read(p)).player.money,wallet-460);
  await select(p,'build');await sizes(p,'17 perks');await snap(p,'growth');
  await select(p,'album');await select(p,'album-special-all');
  assert.equal(await p.locator('.toolCard').count(),9);
  assert.equal(await p.locator('.guidePage [data-good]').count(),0);
  for(const id of ['gunKit','medicKit','flameKit','gasKit','orbiter','pulse','battery','mine','aegis','serum','repair','harpoon','gdBoot']){
    const n=id==='gunKit'?9:id==='flameKit'?3:id==='orbiter'?2:1;
    for(let i=0;i<n;i++){
      await showStock(p,id);
      await select(p,'item-'+id);
      await buy(p,id);
    }
    await fit(p,id);
    if(id==='orbiter'||id==='gunKit'||id==='gdBoot')await sizes(p,id+' upgraded');
  }
  const snapState=await read(p),plans=snapState.eng;
  assert.deepEqual(snapState.gadgets,['gdBoot']);
  assert.deepEqual(plans.blueprints.gun,[0,0,1]);
  assert.deepEqual(plans.blueprints.flame,[0,1,0]);
  assert.equal(plans.levels.orbiter,2);assert.equal(plans.levels.engineering,undefined);
  await select(p,'album');await select(p,'album-special-all');
  await select(p,'album-special-all-1-flameKit');
  await buy(p,'lead:flameKit');await sizes(p,'first');
  assert.equal((await read(p)).eng.lead,'flame');
  await snap(p,'workshop');
  await select(p,'bounty');await sizes(p,'intro');
  await select(p,'vault');await sizes(p,'vault');
  await select(p,'treasures');await sizes(p,'treasures');await snap(p,'treasures');
  assert.equal(await p.locator('.archive [data-relic] canvas').count(),6);
  const snapshot=await read(p);
  for(const a of snapshot.treasures.items){
    await click(p,'[data-detail="relic:'+a.id+'"]');
    assert((await p.locator('#shopInfo').innerText()).includes(a.detail));
    await fit(p,'遗物详情 '+a.id);
  }
  assert.deepEqual((await read(p)).treasures,snapshot.treasures);
}
async function startWave(p,n){
  await back(p);
  const ready=await read(p);
  assert.equal(ready.phase,'countdown');assert(!ready.eng.active);
  await p.evaluate(()=>{s14.timer=.04;});
  await p.waitForFunction(()=>window.hold14&&s14.phase==='fight');
  assert.equal((await read(p)).wave,n);
}
async function nextOffers(p){
  await startWave(p,2);
  const s=await read(p);
  assert.equal(s.eng.towers.length,1);assert.equal(s.eng.towers[0].kind,'flame');
  assert.equal(s.eng.orbiter.level,2);assert.equal(s.eng.mines.length,1);
  assert.equal(s.eng.queue.length,3);
  await p.evaluate(()=>{s14.freeze=6;for(let i=0;i<300;i++)simulate14(s14,{},1/60);});
  const deployed=await read(p);
  assert.equal(deployed.eng.towers.length,2);assert.equal(deployed.eng.towers[1].tier,3);
  await snap(p,'support');
  await click(p,'#pause');await click(p,'[data-cmd=build]');
  await click(p,'[data-log=special]');await snap(p,'summary');await sizes(p,'summary');
  await click(p,'[data-log=base]');await click(p,'header [data-cmd=back]');
  await click(p,'.row [data-cmd=back]');
  // 固定为第四波清场，保留第一波学习的装备，检查旧天赋能否自由换回。
  await p.evaluate(()=>{
    s14.wave=4;window.hold14=false;
    for(const a of s14.actors){a.dead=true;a.hp=0;}
  });
  await waitShop(p);
  const again=await read(p);
  assert.equal(again.eng.towers.length,0);assert.equal(again.eng.mines.length,0);assert.equal(again.eng.orbiter,null);
  assert.equal(again.bounty.nextWave,5);assert.equal(again.bounty.contracts.length,3);
  const old=again.rogue.equipped.skill;
  let swap=again.market.offers.find(o=>o.kind==='skill').id;
  if(swap===old){await buy(p,'refresh');swap=(await read(p)).market.offers.find(o=>o.kind==='skill').id;}
  const wallet=(await read(p)).player.money;
  const cost=(await read(p)).market.offers.find(o=>o.id===swap).price;
  assert(cost>0);assert.notEqual(old,swap);await buy(p,swap);
  await select(p,'album');await select(p,'album-skill-all-1-'+old);
  assert((await read(p)).rogue.slots.skill.includes(old));
  await buy(p,'equip:'+old);
  assert(!(await read(p)).rogue.slots.skill.includes(old));
  await buy(p,'equip:'+old);
  assert.equal((await read(p)).rogue.equipped.skill,old);
  assert.equal((await read(p)).player.money,wallet-cost);
}
async function contract(p){
  await select(p,'bounty');await sizes(p,'orders');
  const offer=(await read(p)).bounty.contracts[1];
  await buy(p,'bounty:'+offer.id);
  assert.equal((await read(p)).bounty.selected,offer.id);
  await snap(p,'bounty');
  await startWave(p,5);
  const hud=await p.locator('#contractHud').innerText();
  assert(hud.includes(offer.name),hud);
  await snap(p,'boss');
  // 清图降为普通奖励，仍能且只能领一件遗物。
  await p.evaluate(()=>{
    const p=s14.player;
    s14.drops.push({kind:'nuke',life:10,x:p.x,y:p.y});window.hold14=false;
  });
  await waitShop(p);
  const won=await read(p);
  assert.equal(won.bounty.result.reason,'nuke');
  assert.equal(won.bounty.result.gold,298);
  assert.equal(won.bounty.free,1);
  assert.equal(won.bounty.offers.length,3);
  await select(p,'bounty');await sizes(p,'prizes');await snap(p,'relic');
  const {id}=won.bounty.offers[0];
  await buy(p,'bounty:'+id);
  const after=await read(p);
  assert.equal(after.bounty.free,0);
  assert.equal(after.bounty.relics.find(i=>i.id===id).level,1);
  assert.equal(after.player.money,won.player.money);
  await select(p,'vault');await fit(p,'owned relic');
  await select(p,'album');await select(p,'album-special-all');assert.deepEqual(after.eng.blueprints,won.eng.blueprints);
}
// 在浏览器真实战场中差分画面，检查炮塔、弹头、工程特效和墙体遮挡。
function artCheck() {
  const s=s14, p=s.player, e=s.eng;
  const ensure=(ok,desc)=>{if(!ok)throw Error(desc);};
  const unique=new Set();
  const ids=Object.keys(Rogue.skill).concat(Object.keys(Rogue.round),Object.keys(e.levels),Gadgets.ids,Object.keys(Evolution.recipes).map(id=>"evo:"+id),
    Bounty.view(s).relics.map(r=>r.id),['base','rush','guard','duel','last','engineering']);
  for(const id of ids){
    const art=RogueArt.icon(id);
    ensure(art&&art===Art.icon(id)&&art===RogueArt.icon(id),id+' 缓存错误');
    const pixels=new Uint32Array(art.getContext('2d').getImageData(0,0,art.width,art.height).data.buffer);
    ensure(pixels.some(x=>!x)&&pixels.filter(x=>x).length>120,id+' 透明或空白');
    unique.add(art.toDataURL());
  }
  ensure(unique.size===ids.length,'重复图标 '+unique.size+'/'+ids.length);
  const towers=new Set();
  for(const type of ['gun','medic','gas','flame'])for(let tier=1;tier<=3;tier++){
    const pics=new Set();
    for(let dir=0;dir<8;dir++){
      const art=RogueArt.turret(type,tier,dir,false);
      ensure(art.width===48&&art.height===48,type+' 尺寸');
      ensure(art.toDataURL()!==RogueArt.turret(type,tier,dir,true).toDataURL(),type+' 无射击反馈');
      pics.add(art.toDataURL());
    }
    if(type!=='medic')ensure(pics.size>=6,type+' 缺朝向');
    towers.add(RogueArt.turret(type,tier,0).toDataURL());
  }
  ensure(towers.size===12,'四系炮塔进阶造型重复');
  const canvas=document.getElementById('world');
  const pixel=()=>{
    View.draw(s,844,390,false,false,270);
    return new Uint32Array(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.buffer);
  };
  function delta(a,b){
    let diff=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])diff++;
    return diff;
  }
  const actors=s.actors, map=s.map, effects=s.effects;
  const front=(d,y=0)=>({x:p.x+d,y:p.y+y});
  const tower={...front(1.8,-.65),hp:130,maxHp:150,tier:2,kind:'gun',a:0,shot:0};
  p.pitch=p.a=0;
  s.map=Object.assign({},map,{grid:map.grid.map(row=>Array.from(row))});
  const row=Math.floor(p.y),col=Math.floor(p.x)+1;
  s.actors=[];s.effects=[];e.active=true;e.towers=[];e.mines=[];e.orbiter=null;
  const base=pixel();
  const different=(name,n)=>{const d=delta(base,pixel());ensure(d>n,name+' 仅 '+d+' 像素');return d;};
  e.towers=[tower];const visible=different('炮塔',160);
  const world=pixel();tower.a=Math.PI;
  ensure(delta(world,pixel())>30,'朝向未更新');
  e.towers=[];
  e.mines=[{...front(2.4,-.55),arm:0}];different('感应地雷',20);e.mines=[];
  e.orbiter={...front(.74,-.2),a:0,phase:-.26,kind:'orbiter',shot:.1};different('浮游炮',80);
  e.orbiter=null;
  s.drops=[{...front(2,-.5),kind:'fish',life:7}];different('小鱼干',80);s.drops=[];
  const rays=['bounce','pierce','scatter','mend'];
  for(const type of ['gun','orbiter','medic','flame','gas','pulse','battery','place','block','break',
    'repair','harpoon','aegis','serum','regen','cleanse','shatter',...rays]){
    const a=type==='pulse'||type==='battery'?p:front(1.8,-.6);
    const b=type==='medic'?p:front(3.8,.3);
    s.effects=[{kind:rays.includes(type)?type:'eng',type,x:a.x,y:a.y,z:.34,tx:b.x,ty:b.y,tz:.4,
      radius:type==='pulse'?4.5:.65,a:0,duration:.5,max:.5,life:.26}];
    different(type,2);
  }
  const volleys=[];
  for(const [form,kind] of Object.entries({pistol:'bounce',mg:'bounce',frenzy:'chain',sheriff:'thorns',
    rifle:'pierce',sniper:'pierce',knife:'pierce'})){
    const a=front(1.8,-.6),b=front(3.8,.3);
    const shot={kind,x:a.x,y:a.y,z:.34,tx:b.x,ty:b.y,tz:.42,max:.22,life:.143};
    s.effects=[shot];
    const plain=pixel();
    shot.form=form;shot.lane=-1;
    const first=pixel();
    ensure(delta(plain,first)>24,form+' 未变更轨迹');
    if(form==='pistol'||form==='mg'){
      shot.lane=1;
      ensure(delta(first,pixel())>30,form+' 分轨重合');
    }
    volleys.push(shot);
  }
  s.effects=[];
  // 人为架设整面遮挡，验证遮挡后连炮塔血条、矿灯、鱼和光效一起消失。
  for(let i=row-2;i<=row+2;i++)s.map.grid[i][col]=1;
  const wall=pixel();
  e.towers=[tower];e.mines=[{...front(2.4,-.55),arm:0}];
  s.drops=[{...front(2.6),kind:'fish',life:7}];
  s.effects=[{kind:'eng',type:'block',x:tower.x,y:tower.y,radius:.32,life:.2,duration:.32}];
  s.effects.push(...volleys);
  const throughWall=delta(wall,pixel());ensure(!throughWall,'穿墙 '+throughWall);
  s.drops=[];s.effects=effects;s.map=map;s.actors=actors;
  e.towers=[];e.mines=[];e.active=false;
  return {icons:unique.size,towers:towers.size,visible,volleys:volleys.length,throughWall};
}
async function main() {
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try {
    const p=await open(b);
    try {
      await catalog(p);await choices(p);await forge(p);await nextOffers(p);await contract(p);
      console.log('像素检查',await p.evaluate(artCheck));
      await p.close();
    }catch(err){if(!p.isClosed())await snap(p,'failure');throw err;}
  }finally{
    await b.close();
    if(layouts.length||errors.length)fs.writeFileSync(path.join(out,'run14-failures.json'),JSON.stringify({layouts,errors},null,2));
    if(layouts.length||errors.length)console.error({layouts:layouts.length,first:JSON.stringify(layouts[0]),errors:errors.slice(0,4)});
  }
  assert(!layouts.length&&!errors.length,'检查测试日志与 artifacts/run14-failures.json');
  console.log('2.0 单文件断网验证通过，7 种视口，天赋翻页与换装、全部进化配方、工程学与特殊道具、炮塔合成与首发、波间重建、悬赏与专属遗物。');
}
main().catch(err=>{console.error(err);process.exitCode=1;});
