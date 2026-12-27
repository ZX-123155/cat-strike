'use strict';
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(root,'game','index.html'))).href;
const snap=(p,name)=>p.screenshot({path:path.join(out,'evo20-'+name+'.png')});
async function launch(browser,touch,errors){
  const p=await browser.newPage({offline:true,isMobile:touch,hasTouch:touch,reducedMotion:'reduce',
    viewport:touch?{width:844,height:390}:{width:1280,height:720}});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
  p.setDefaultTimeout(12000);
  await p.goto(entry);
  await p.waitForFunction(()=>typeof render_game_to_text==='function'&&Achievements.ready());
  await p.evaluate(()=>{
    const create=Sim.create;
    Sim.create=(...args)=>{args[4]=741;return window.s20=create(...args);};
  });
  const press=sel=>touch?p.tap(sel):p.click(sel);
  await press('[data-mode=survival]');await press('[data-value=normal]');await press('[data-cmd=start]');
  await p.waitForFunction(()=>window.s20&&s20.phase==='fight');
  await p.evaluate(()=>{
    s20.player.money=40000;
    for(const a of s20.actors){a.hp=0;a.dead=true;}
    s20.arrivals.length=0;
  });
  await p.waitForSelector('[data-good=refresh]');
  return {p,press};
}
async function journey(p,press,label){
  const tab=n=>press('[data-shelf="'+n+'"]');
  const state=()=>p.evaluate(()=>JSON.parse(render_game_to_text()));
  const current=await state();
  await tab('evo');await tab('evo-rifle');
  assert.equal(await p.locator('.pathTabs button').count(),3);
  await press('.prevSet');
  const slots=await p.locator('.pathTabs button').evaluateAll(nodes=>nodes.map(el=>el.dataset.shelf));
  assert.deepEqual(slots,['evo-rifle-48','evo-rifle-49','evo-rifle-50','evo-rifle-51','evo-rifle-52']);
  await tab('evo-rifle-52');await snap(p,'recipe-'+label);
  await press('.pickSet');await snap(p,'directory-'+label);
  assert.equal(await p.locator('.evoGenre').count(),12);
  await press('.evoGenres [data-shelf="evo-rifle-38"]');
  await press('.pathTabs [data-shelf="evo-rifle-42"]');
  await press('.viewSet');await snap(p,'preview-'+label);
  assert.equal(await p.locator('[data-evo-model] canvas').count(),3);
  await press('.viewSet');await press('.bestSet');
  assert.equal(await p.locator('.pathTabs button').count(),5);
  const after=await state();
  for(const key of ['market','routes','player','rogue','time','treasures'])assert.deepEqual(after[key],current[key]);
  await press('.activeSet');await press('.prevSet');await tab('evo-rifle-52');
  await press('[data-good="path:rifle:52"]');
  const selected=await state();
  assert.equal(selected.routes.rifle.route,52);
  assert.equal(selected.market.tracked,'rifle');
  assert.deepEqual(selected.market.offers,current.market.offers);
  await press('[data-good="track:off"]');
  await press('[data-good="track:rifle"]');
  await press('.material[data-shelf=weapons]');await press('[data-good=rifle]');
  await tab('growth');
  const recipe=await p.evaluate(()=>Evolution.recipe(s20,'rifle'));
  const both=[recipe.skill,recipe.round];
  const hits=selected.market.offers.filter(o=>both.includes(o.id));
  if(hits.length<2){
    for(const hit of hits)await press('[data-pin="'+hit.id+'"]');
    await press('[data-good=refresh]');
  }
  for(const material of both)await press('[data-good="'+material+'"]');
  await tab('evo');await tab('evo-rifle');await press('.bestSet');
  const ranked=await p.locator('.pathTabs button').first().getAttribute('data-shelf');
  assert.equal(ranked,'evo-rifle-52-best');
  await snap(p,'recommended-'+label);
  assert.equal((await state()).routes.rifle.stage,2);
  await press('.nextSet');await press('.pathTabs [data-shelf="evo-rifle-1"]');
  await press('[data-good="path:rifle:1"]');
  assert.equal((await state()).routes.rifle.stage,0);
  await press('.bestSet');await press('[data-good="path:rifle:52"]');
  assert.equal((await state()).routes.rifle.stage,2);
  await tab('evo-knife');assert.equal(await p.locator('.pathTabs button').count(),3);
  await tab('evo-rocket');assert.equal(await p.locator('.pathTabs button').count(),3);
  await tab('album');assert.equal(await p.locator('.gearStrip').innerText().then(s=>s.includes('天赋无上限')),true);
  await press('.toRecipe');assert(await p.locator('.pathBook').isVisible());
}
function audit({full,width,height}){
  const s=s20,errors=[],nodes='#panel,.pathBook,.recipe,.evoBar,.evoFigures,.evoFigure,.evoGenre,.toolCard,.material,.trackLine,.assembly,.stageLine,.recipe p,.entry small,.loadCell,.slotNote,#shopInfo,#panel button:not(.square)';
  let checks=0;
  function measure(page){
    checks++;
    for(const el of document.querySelectorAll(nodes)){
      if(!el.offsetWidth)continue;
      const dx=el.scrollWidth-el.clientWidth,dy=el.scrollHeight-el.clientHeight;
      if(dx>2||dy>3){
        if(errors.length<10)errors.push([width,height,page,el.className,dx,dy,el.innerText.slice(0,32)]);
      }
    }
    const foot=document.querySelector('.shopFoot'),bench=document.querySelector('.pathBook');
    if(!foot||!bench)return;
    const b=foot.getBoundingClientRect();
    for(const el of bench.children){
      const a=el.getBoundingClientRect();
      if(Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top))
        if(errors.length<10)errors.push([page,'关店按钮被覆盖']);
    }
  }
  const backup=JSON.stringify([s.market,s.rogue,s.evolution,s.seed,s.player.money,s.time]);
  for(const [id,rows] of Object.entries(Evolution.paths)){
    for(const r of rows){
      if(!full&&![0,1,2,5,14,26,42,50,52].includes(r.route))continue;
      const page='evo-'+id+'-'+r.route;
      Screens.shop(s,'',page);
      if(!document.querySelector('.pathTabs .chosen').textContent.includes(r.name))throw Error('未选中 '+page);
      measure(page);
      if(!full||r.route===52){
        Screens.shop(s,'',page+'-show');
        if(document.querySelectorAll('[data-evo-model] canvas').length!==3)throw Error('缺立绘 '+page);
        measure(page+'-show');
      }
    }
    if(rows.length>3){
      Screens.shop(s,'','evo-'+id+'-0-jump');
      measure(id+' 分组');
    }
  }
  if(JSON.stringify([s.market,s.rogue,s.evolution,s.seed,s.player.money,s.time])!==backup)throw Error('浏览改变了游戏');
  const copy={...s,rogue:structuredClone(s.rogue),treasures:structuredClone(s.treasures),player:{...s.player,owned:Object.keys(Evolution.paths)}};
  for(const kind of ['skill','round']){
    const ids=Object.keys(Rogue[kind]);
    copy.rogue.slots[kind]=ids;
    for(const id of ids)copy.rogue.levels[id]=3;
    Screens.shop(copy,'','album-'+kind+'-owned');
    measure(kind+' 满图鉴');
    if(!document.querySelector('.gearStrip').textContent.includes('100'))throw Error('装备数字不符 '+kind);
  }
  for(const id of Bosses.ids)copy.treasures.levels[id]=3;
  const found=new Set();
  for(let i=0;i<14;i++){
    Screens.build(copy,true,i);measure('持有 '+i);
    for(const el of document.querySelectorAll('.loadCell [data-art]'))found.add(el.dataset.art);
  }
  for(const kind of ['skill','round'])for(const id of Object.keys(Rogue[kind]))if(!found.has(id))throw Error('缺材料 '+id);
  for(const page of ['evo-rifle-52','evo-rifle-52-best','evo-sheriff-26','evo-sniper-45-show']){
    Screens.shop(copy,'',page);measure('全材料 '+page);
  }
  Screens.shop(s,'','evo-rifle-52');
  return {checks,errors};
}
async function run(){
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true}),errors=[];
  let checks=0;
  try{
    for(const touch of [true,false]){
      const {p,press}=await launch(browser,touch,errors);
      try{
        await journey(p,press,touch?'touch':'desktop');
        for(const [width,height] of touch?[[844,390],[320,568],[568,320],[390,844],[768,1024]]:[[1280,720],[900,700],[1300,1333]]){
          await p.setViewportSize({width,height});await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
          const result=await p.evaluate(audit,{width,height,full:width===568||width===1280});
          console.log(width,height,result.checks,result.errors.slice(0,2));
          checks+=result.checks;errors.push(...result.errors);
          if(result.errors.length||width===320)await snap(p,width+'x'+height);
        }
      }catch(err){await snap(p,'failure');throw err;}finally{await p.close();}
    }
  }finally{await browser.close();}
  fs.writeFileSync(path.join(out,'evo20-ui-report.json'),JSON.stringify({checks,errors},null,2));
  assert.deepEqual(errors,[]);console.log('进化工坊视口检查完成',checks);
}
run().catch(err=>{console.error(err);process.exitCode=1;});
