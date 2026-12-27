// 在断网 Chrome 的正式画布上读像素。只在测试页摆放角色，不给运行时代码增加调试接口。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(root,'game/index.html'))).href;

function inspect(reduced) {
  const world=document.getElementById('world'),map=document.getElementById('radar');
  const ok=(pass,why)=>{if(!pass)throw Error(why);};
  const read=c=>new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer);
  world.getContext('2d',{alpha:false,willReadFrequently:true});
  map.getContext('2d',{willReadFrequently:true});
  function draw(s,h=270,aim=false,w=480){
    View.draw(s,w,270,aim,false,h);View.map(s);
    return read(world);
  }
  function fixture(mode='survival'){
    const s=Sim.create(mode,'dock',5,'attack',43,'normal');
    const a=s.actors.find(a=>a.team!==s.player.team)||s.actors[0];
    Object.assign(s,{phase:'fight',countdown:0,barriers:null,actors:[a],units:[s.player,a]});
    Object.assign(s.player,{x:4.5,y:10.5,a:0});
    Object.assign(a,{x:7.5,y:10.5,a:Math.PI,team:mode==='bio'?2:1,kind:mode==='bio'?'zombie':a.kind});
    return s;
  }
  // 金色像素相对屏幕中心的向量；无需读取渲染器中的角度或扇区状态。
  function marks(pixels,w,h){
    let n=0,x=0,y=0,light=0;
    for(let i=0;i<pixels.length;i++) {
      if(pixels[i]===0xffadf4ff)light++;
      if(pixels[i]!==0xff39d2ff)continue;
      n++;x+=i%w-w*.5;y+=h*.5-Math.floor(i/w);
    }
    return {n,light,dir:n>=5?Math.round(Math.atan2(x,y)*4/Math.PI)&7:-1};
  }
  let checks=0;
  function expect(s,dir,label,h=270,aim=false,w=480){
    const row=marks(draw(s,h,aim,w),world.width,world.height),rim=marks(read(map),160,160);
    ok(row.dir===dir&&rim.dir===dir,label+' 期望 '+dir+'，画面 '+JSON.stringify(row)+'，雷达 '+JSON.stringify(rim));
    checks++;
    return Object.assign(row,{rim:rim.n});
  }
  const s=fixture(),p=s.player,a=s.actors[0],gold=0xff39d2ff;
  for(const h of [180,225,270]){
    for(let i=0;i<8;i++){
      p.a=-i*Math.PI/4;
      expect(s,i,'八方向',h);
    }
    p.a=0;
    for(const [ads,pitch] of [[false,0],[false,.085],[false,-.07],[true,0],[true,.085]]){
      p.pitch=pitch;
      const data=draw(s,h,ads),w=world.width,f=w*.555*(ads?1.43:1);
      const y=Math.round(h*.494)+Math.round(pitch*f)+Math.round(.275*f/3)-Math.round(.89*f/3)-5;
      ok(data[y*w+w/2]===0xff4549ff&&data[y*w+w/2-3]===0xff4549ff,'提示遮住正中血条 '+[h,ads,pitch,y]);
    }
    p.pitch=0;
  }
  // 跨过 0°，每 5° 一帧，整圈只能相邻切区八次。边界处来回摆动不应闪烁。
  let turns=0,prior=0;
  for(let deg=0;deg<=360;deg+=5) {
    p.a=deg*Math.PI/180;
    const row=marks(draw(s,180),world.width,world.height),rim=marks(read(map),160,160);
    ok(row.dir===rim.dir&&row.dir>=0,'转向时两个画布不同步');
    ok(Math.abs((row.dir*45+deg+180)%360-180)<=26,'方向延迟过大 '+deg);
    if(row.dir!==prior){ok(row.dir===((prior+7)&7),'跳过相邻方向');turns++;prior=row.dir;}
  }
  ok(turns===8,'整圈切换了 '+turns+' 次');
  for(const d of [21,23,22,24,21]){p.a=d*Math.PI/180;expect(s,0,'边缘抖动');}
  p.a=0;
  for(const mode of ['survival','bio','bomb']){
    const v=fixture(mode),e=v.actors[0];
    expect(v,0,mode+' 近敌');
    v.player.team=e.team;expect(v,-1,mode+' 同阵营');
    v.player.team=0;
    if(mode==='bio'){e.team=0;v.player.team=2;expect(v,0,'感染后人类成为敌方');}
    e.dead=true;expect(v,-1,'阵亡');e.dead=false;
    v.player.dead=true;expect(v,-1,'旁观');v.player.dead=false;
    for(const phase of ['buy','countdown','between','end']){v.phase=phase;expect(v,-1,mode+phase);}
  }
  s.freeze=1;expect(s,-1,'时停');s.freeze=0;
  s.xp.choices=[{}];expect(s,-1,'升级暂停');s.xp.choices=[];
  a.x=p.x+5;expect(s,0,'静止射手');
  a.x+=.1;expect(s,-1,'静止过远');
  const open=s.map;
  s.map=Object.assign({},open,{grid:open.grid.map(r=>{const row=r.slice();row[6]=2;return row;})});
  a.x=p.x+4;expect(s,-1,'隔墙静止');
  a.moving=1;expect(s,0,'隔墙脚步');
  const hidden=draw(s);a.y+=.33;const drawHidden=draw(s);
  ok(hidden.every((v,i)=>v===drawHidden[i]),'同扇区墙后位置变化泄露到画面');
  a.y=p.y;a.x=p.x+4.6;expect(s,-1,'超距脚步');
  a.shot=.09;a.x=p.x+8;expect(s,0,'隔墙射击');
  a.x+=.1;expect(s,-1,'射击过远');
  a.moving=0;a.shot=0;a.x=p.x+4;a.firedAt=0;
  s.aiTime=.27;expect(s,0,'点射间隔');s.aiTime=.29;expect(s,-1,'枪声消退');
  a.charge=.5;expect(s,-1,'隔墙原地蓄力');
  s.map=open;a.charge=0;
  a.x=p.x+2.6;p.a=Math.PI;
  const far=expect(s,4,'后方单箭头');
  a.x=p.x+2.4;
  const close=expect(s,4,'后方双箭头');
  ok(close.light>far.light+12&&close.rim>=far.rim*1.9,'近距离没有强化');
  const before=draw(s);
  s.actors.push(Object.assign({},a,{id:85,x:a.x+1,y:a.y+.2}));
  const after=draw(s);
  ok(before.every((v,i)=>v===after[i]),'同一方向重复标记');
  s.actors.pop();
  s.time=.31;
  const pulse=draw(s);
  const changes=before.reduce((n,v,i)=>n+(v===gold&&pulse[i]!==gold),0);
  ok(reduced?changes===0:changes>10,'减少动态效果开关错误 '+changes);
  s.time=0;
  p.stock.sniper={ammo:5,reserve:10};p.weapon='sniper';
  for(const w of [193,480,584])expect(s,4,'开镜与窄屏',180,true,w);
  const walk=fixture();
  walk.player.x=9.5;
  Object.assign(walk.actors[0],{x:3.5,a:0,cd:99});
  expect(walk,-1,'实战起步');
  let steps=0;
  while(walk.player.x-walk.actors[0].x>4.9&&steps++<180)Sim.step(walk,{},1/60);
  ok(steps<180&&walk.actors[0].moving,'人机没有主动接近');
  expect(walk,4,'实际人机从后方接近');

  // 八方向同时攻击。只改变提示的开关条件，逐像素核对中心、弹着和红色受击弧。
  const crowd=fixture(),hero=crowd.player;
  crowd.actors=Array.from({length:8},(_,i)=>Object.assign({},a,{id:i+1,moving:1,shot:.075,
    x:hero.x+2.1*Math.cos(i*Math.PI/4),y:hero.y+2.1*Math.sin(i*Math.PI/4)}));
  crowd.units=[hero].concat(crowd.actors);
  Object.assign(hero,{flash:.3,hurtAngle:Math.PI,lastShot:{weapon:'pistol',time:0,x:0,y:0,zone:'body'}});
  for(const h of [270,180]) {
    crowd.countdown=1;
    const base=draw(crowd,h,false,584),w=world.width,cy=Math.round(h*.494);
    crowd.countdown=0;
    const stamp=JSON.stringify([hero,crowd.actors,crowd.seed,crowd.shotSeed]);
    const battle=draw(crowd,h,false,584),dirs=new Set();
    for(let i=0;i<base.length;i++){
      const x=i%w-w/2,y=Math.floor(i/w)-cy;
      if(Math.max(Math.abs(x),Math.abs(y))<=16||base[i]===0xff3952ff)
        ok(base[i]===battle[i],'遮挡准星、命中叉或受击弧 '+[x,y]);
      if(battle[i]===gold)dirs.add(Math.round(Math.atan2(x,-y)*4/Math.PI)&7);
    }
    ok(dirs.size===8,'多方向提示缺失 '+dirs.size);
    ok(JSON.stringify([hero,crowd.actors,crowd.seed,crowd.shotSeed])===stamp,'绘制修改了模拟状态');
  }

  const loot=fixture();loot.actors=[];loot.units=[loot.player];
  const diameters=[];
  for(const [amount,rim] of [[10,0xff465408],[19,0xff814617],[48,0xff194785]]){
    loot.xpOrbs=[{x:loot.player.x+3.15,y:loot.player.y-.8,age:.73,amount}];
    const data=draw(loot);
    let x1=480,x2=0;
    for(let i=0;i<data.length;i++)if(data[i]===rim){x1=Math.min(x1,i%480);x2=Math.max(x2,i%480);}
    const old=2*Math.round(480*.555/3.15*(.086+Math.min(.04,amount*.0012)))+1;
    const width=x2-x1+1;
    ok(width/old>.61&&width/old<.8,'经验球尺寸或描边错误 '+[amount,width,old]);
    diameters.push([old,width]);
  }
  const gain=fixture(),x=gain.player.x;
  gain.xpOrbs=[2.34,2.36].map(d=>({x:x+d,y:gain.player.y,age:.5,amount:10}));
  Sim.step(gain,{},.6);
  ok(gain.xp.points===10&&gain.xpOrbs.length===1&&gain.xpOrbs[0].x===x+2.36,'拾取距离或收益改变');
  return {checks,turns,steps,changes,diameters};
}

// 由菜单进入三种战场，在取样时固定模拟时钟；视口、按键、画面、雷达沿用真实游戏布局。
function arrange(slot) {
  const create=Sim.create,step=Sim.step;
  Sim.create=(mode,map,size,side)=>{
    const s=create(mode,map,size,side,43,'normal'),p=s.player;
    if(slot===5){
      s.wave=4;s.bosses.next='owl';
      for(const a of s.actors){a.dead=true;a.hp=0;}
      step(s,{},1/60);Sim.closeShop(s);step(s,{},3);
      for(const a of s.actors){
        if(a.bossId)Object.assign(a,{x:8.3,y:10.5,cd:0,a:Math.PI});
        else a.dead=true;
      }
      for(let n=0;n<180&&!s.bosses.marks.length;n++)step(s,{},1/60);
      if(!s.bosses.marks.length)throw Error('缺少首领预警');
    }else{
      Object.assign(s,{phase:'fight',countdown:0,barriers:null,timer:72});
      Object.assign(p,{x:4.5,a:0});
      const positions=[
        [[4,0]], [[-1.8,0]], [[0,-3.3],[0,2.1]], [[-1.2,-1.2],[2.8,2.8]],
        [[-2.8,0],[0,1.6],[0,-2.1],[3.9,0]]
      ][slot];
      s.actors=s.actors.slice(0,positions.length);
      positions.forEach(([x,y],i)=>Object.assign(s.actors[i],{x:p.x+x,y:p.y+y,a:Math.atan2(-y,-x),
        team:mode==='bio'?2:1,moving:1,kind:mode==='bio'?'zombie':mode==='bomb'?'human':'grunt'}));
      s.units=[p].concat(s.actors);s.alive=[1,s.actors.length];
      if(slot===0)s.xpOrbs=[10,19,48].map((amount,i)=>({x:p.x+3.15,y:p.y-1.35+i*.61,age:.73,amount}));
      if(slot===1)Object.assign(p,{hp:19,flash:.24,hurtAngle:-Math.PI/2});
      if(slot===3)s.objective='抵御感染';
      if(slot===4){
        p.weapon=p.slots.primary='sniper';p.stock.sniper={ammo:5,reserve:15};
      }
    }
    Sim.step=()=>{};
    return s;
  };
}
async function photos(browser){
  const shots=[];
  const rows=[
    ['survival','正前方 · 单箭头与三色经验球'],['survival','身后贴近 · 左侧受击'],
    ['bomb','爆破 · 左侧较远，右侧逼近'],['bio','生化 · 左后与右前'],
    ['survival','开镜 · 四向同时示警'],['survival','首领 · 寒光束预警与近敌标记']
  ];
  for(const [i,[mode,title]] of rows.entries()){
    const p=await page(browser,true,true);
    try{
      if(i===3)await p.setViewportSize({width:390,height:844});
      await p.evaluate(arrange,i);
      await p.locator('[data-mode='+mode+']').tap();await p.locator('[data-cmd=start]').tap();
      await p.waitForFunction(()=>JSON.parse(render_game_to_text()).steps>=2);
      if(i===4){
        await p.locator('[data-act=aim]').tap();
        await p.waitForFunction(()=>document.querySelector('[data-act=aim]').classList.contains('on'));
      }
      const layout=()=>p.evaluate(()=>{
        const root=document.getElementById('root'),canvas=document.getElementById('world');
        const w=canvas.width,h=canvas.height,r=canvas.getBoundingClientRect();
        const pixels=new Uint32Array(canvas.getContext('2d').getImageData(0,0,w,h).data.buffer);
        const rotated=root.classList.contains('rotated');
        const controls=Array.from(document.querySelectorAll('#touch button,#stick,#special,#bossAlert,#stats,#notice'))
          .filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect());
        let count=0,covered=0;
        for(let j=0;j<pixels.length;j++){
          if(pixels[j]!==0xff39d2ff)continue;
          const u=(j%w+.5)/w,v=(Math.floor(j/w)+.5)/h;
          const x=r.left+r.width*(rotated?1-v:u),y=r.top+r.height*(rotated?u:v);
          if(controls.some(b=>x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom))covered++;
          count++;
        }
        return {rotated,count,covered};
      });
      const checkLayout=async rotated=>{
        const view=await layout();
        assert.equal(view.rotated,rotated);assert(view.count>10,title+' 未见提示');
        assert.equal(view.covered,0,title+' 被控件覆盖 '+JSON.stringify(view));
      };
      await checkLayout(i===3);
      shots.push({title,rotate:i===3,src:'data:image/png;base64,'+(await p.screenshot()).toString('base64')});
      if(i===4)for(const [width,height] of [[568,320],[320,568],[1024,768],[768,1024],[1300,1333]]){
        await p.setViewportSize({width,height});
        await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        await checkLayout(width<height*.85);
      }
    }finally{await p.close();}
  }
  const board=await browser.newPage({offline:true});
  const data=await board.evaluate(async shots=>{
    const canvas=document.createElement('canvas');canvas.width=1712;canvas.height=1306;
    const g=canvas.getContext('2d');
    g.fillStyle='#102541';g.fillRect(0,0,canvas.width,canvas.height);
    g.font='bold 19px "Microsoft YaHei",sans-serif';g.fillStyle='#ffe080';
    for(const [i,s] of shots.entries()){
      const image=new Image();image.src=s.src;await image.decode();
      g.save();g.translate(8+i%2*852,Math.floor(i/2)*432);
      g.fillText(s.title,7,28);g.translate(0,40);
      if(s.rotate){g.translate(0,390);g.rotate(-Math.PI/2);}
      g.drawImage(image,0,0);g.restore();
    }
    return canvas.toDataURL();
  },shots);
  await board.close();
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'alert19.png'),Buffer.from(data.split(',')[1],'base64'));
}

async function page(browser,reduced,touch=false){
  const p=await browser.newPage({viewport:{width:844,height:390},offline:true,hasTouch:touch,isMobile:touch,
    reducedMotion:reduced?'reduce':'no-preference'});
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>issues.push(String(e)));
  await p.route(/^https?:/,r=>{issues.push('意外网络请求 '+r.request().url());return r.abort();});
  await p.goto(entry);
  await p.waitForFunction(()=>document.getElementById('loading').hidden&&Achievements.ready());
  await require('./fixture20.cjs').mount(p);
  await p.evaluate(()=>document.fonts.ready);
  return p;
}
const issues=[];
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    for(const reduced of [false,true]){
      const p=await page(browser,reduced);
      console.log({reduced},await p.evaluate(inspect,reduced));
      await p.close();
    }
    await photos(browser);
    assert.deepEqual(issues,[]);
    console.log('近敌八方向、受击、开镜、经验球与三模式触屏布局通过。');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
