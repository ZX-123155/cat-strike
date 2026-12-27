// 断网单文件，复用正式射击、感染与界面代码。此处的定帧与靶位不写入发行包。
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'), out=path.join(root,'artifacts');
const entry=pathToFileURL(path.join(root,'dist','cat-strike.html')).href;
const issues=[];
function configure(){
  const create=Sim.create, step=Sim.step;
  Sim.step=()=>{};
  Sim.create=(mode,map,size,side)=>{
    const s=window.match17=create(mode,map,mode==='bomb'?20:5,side,17,'normal'),p=s.player;
    const fire=(input={},dt=1/60)=>step(s,input,dt);
    const requireState=(condition,name)=>{if(!condition)throw Error(mode+' '+name);};
    if(mode!=='survival'){
      p.money=9000;
      Sim.buy(s,'rifle');
      fire({},10);
    }else{
      s.phase='buy';
      for(const id of ['ambush','pawFresh','rescue','bell','acid','fuse'])requireState(Rogue.acquire(s,id),id);
      s.phase='fight';
      Rogue.begin(s);
      s.freeze=2;
    }
    s.map={...s.map,elev:null,terrain:null,grid:s.map.grid.map((row,y)=>row.map((v,x)=>y===5&&x>0&&x<10?0:v))};
    s.fields.clear();
    const seats=[];
    for(let y=10;y<s.map.h-1;y++)for(let x=1;x<s.map.w-1;x++)if(!s.map.grid[y][x])seats.push({x:x+.5,y:y+.5});
    s.actors.forEach((a,i)=>Object.assign(a,seats[i],{cd:35}));
    Object.assign(p,{x:2.5,y:5.5,a:0,pitch:0});
    const rivals=s.actors.filter(t=>t.team!==p.team),friends=s.actors.filter(t=>t.team===p.team);
    const target=(a,x,hp=1)=>Object.assign(a,{x,y:5.5,a:Math.PI,hp,armor:0});
    if(mode==='bomb'){
      const a=target(rivals[2],6.1,100);
      Object.assign(friends[0],{x:5.1,y:5.5,hp:1,armor:0});
      a.cd=0;
      // 允许绕开横向枪线再反击，先用真实交火产生一条敌方播报。
      for(let i=0;i<180&&!s.feed.length;i++)fire();
      requireState(s.feed.length===1&&!s.feed[0].ally,'敌方反击');
      a.cd=35;Object.assign(a,seats[8]);
      for(let i=0;i<2;i++){
        const t=target(rivals[i],6.5);
        p.pitch=Sim.aimAt(s,t,i?'head':'body');p.cd=0;p.bloom=0;p.a=0;
        fire({fire:true});
      }
      target(rivals[3],7.5,100);
      requireState(s.feed.length===3&&s.feed[0].head&&s.feed[0].personal,'播报条数');
    }else if(mode==='bio'){
      const mother=target(rivals[0],6.5,2000);
      for(let i=0;i<3;i++){
        Object.assign(friends[i],{x:5.8,y:5.5,armor:0,cd:12});
        mother.cd=0;
        fire();
      }
      requireState(s.feed.length===3&&s.feed[0].infected,'感染');
    }else{
      const a=target(rivals[0],5.15,5000);
      p.pitch=Sim.aimAt(s,a,'body');
      fire({fire:true});
      requireState(s.rogue.lit&&s.rogue.lit.length===6,'六格联动');
    }
    fire({},.18);
    return s;
  };
}
function check(mode){
  const s=window.match17,$=id=>document.getElementById(id),hud=mode==='survival'?'talentHud':'killFeed';
  const box=$(hud),bad=[],need=(ok,item)=>{if(!ok)bad.push(item);};
  const rect=el=>el.getBoundingClientRect();
  const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  const area=rect(box);
  need(area.width&&area.height&&area.left>=0&&area.top>=0&&area.right<=innerWidth+1&&area.bottom<=innerHeight+1,'越界');
  for(const node of document.querySelectorAll('#pause,#buy,#mission,#touch button,#objective,#notice,#keys,#special,#rewardToast')){
    if(!node.offsetWidth||getComputedStyle(node).visibility==='hidden')continue;
    need(!overlaps(area,rect(node)),node.id||node.dataset.act);
  }
  if(mode==='survival'){
    need($('killFeed').hidden,'生存应隐藏');
    need(box.querySelectorAll('.proc canvas').length===6,'联动数量');
    need($('talentStatus').innerText==='联动×6','天赋状态');
  }else{
    need(box.children.length===3,'上限');
    for(const [i,row] of Array.from(box.children).entries()){
      const f=s.feed[i],art=row.querySelector('span[data-art]'),text=row.innerText;
      need(text.includes(f.from)&&text.includes(f.to)&&art&&art.dataset.art===f.weapon,'姓名、武器');
      need(row.classList.contains(f.ally?'blue':'red')&&row.classList.contains('personal')===f.personal,'阵营');
      need(f.head||f.infected||text.includes('击杀'),'普通击杀');
      need(!f.head||text.includes('爆头'),'爆头');need(!f.infected||text.includes('感染'),'感染');
      const c=art&&art.querySelector('canvas');
      need(c&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,j)=>j%4===3&&v>128),'图标透明');
    }
  }
  return bad;
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    for(const touch of [false,true])for(const mode of ['bomb','bio','survival']){
      const p=await browser.newPage({viewport:{width:1280,height:720},hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'});
      p.setDefaultTimeout(8000);
      p.on('pageerror',e=>issues.push(e.message));
      p.on('request',r=>{if(r.url()!==entry&&!r.url().startsWith('data:'))issues.push(r.url().slice(0,100));});
      await p.goto(entry);
      await p.waitForFunction(()=>typeof render_game_to_text==='function'&&Achievements.ready());
      await require('./fixture20.cjs').mount(p);
      await p.evaluate(configure);
      await p.click('[data-mode="'+mode+'"]');await p.click('[data-cmd=start]');
      if(issues.some(x=>typeof x==='string'))throw Error(JSON.stringify(issues));
      await p.waitForSelector('#battle:not([hidden])');
      for(const [width,height] of touch?[[844,390],[390,844],[568,320],[320,568],[768,1024]]:[[1280,720],[1300,1333],[900,700]]){
        await p.setViewportSize({width,height});
        await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))));
        const bad=await p.evaluate(check,mode);
        if(bad.length)issues.push([mode,width,height,bad]);
        if(bad.length||width===844||width===1280)await p.screenshot({path:path.join(out,'radio17-'+mode+'-'+width+'.png')});
      }
      await p.close();
    }
    assert.deepEqual(issues,[]);
    console.log('三模式 × 八视口。20v20 枪击、阵营、感染、三天赋三弹头联动、图标及操作区均通过');
  }finally{await browser.close();}
})().catch(e=>{console.error(issues,e);process.exitCode=1;});
