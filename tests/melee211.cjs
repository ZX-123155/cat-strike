// 断网打开真实 HTML。校验绘制出来的同心弧、握姿衔接、进化刀视野和实际输入。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');
const html=path.resolve(process.argv[2]||path.join(root,'dist','cat-strike.html'));

function inspect(){
  const ok=(v,msg)=>{if(!v)throw Error(msg);};
  const frame=(id,i,pose)=>Art.weapon(id,0,1-i/(id==='blade'?22:18),0,0,0,pose);
  const read=(cv,x=0,y=0,w=cv.width,h=cv.height)=>new Uint32Array(cv.getContext('2d').getImageData(x,y,w,h).data.buffer);
  const rgb=([r,g,b])=>(0xff000000|(b<<16)|(g<<8)|r)>>>0;
  const shell=new Set([[17,60,78],[20,112,102],[25,173,121],[85,227,156]].map(rgb));
  const soles=new Set([[87,71,128],[178,135,220]].map(rgb));
  const sample=img=>({scales:img.filter(v=>shell.has(v)).length,pad:img.filter(v=>soles.has(v)).length,
    crack:img.filter(v=>v===rgb([162,240,90])).length,tips:img.filter(v=>v===rgb([239,255,242])).length});
  const rest=frame('claw',18);
  const left=sample(read(rest,0,0,120,135)),right=sample(read(rest,120,0,120,135));
  for(const hand of [left,right]){
    ok(hand.scales>550&&hand.crack>30&&hand.tips>=30,'左右掌的甲片、裂纹或短爪缺失 '+JSON.stringify(hand));
    ok(hand.pad>200&&hand.pad<hand.scales*.68,'肉垫比例不合适 '+JSON.stringify(hand));
  }
  ok(!read(rest,96,42,48,68).some(Boolean),'待机遮住准星');
  const first=read(frame('claw',4)),mirror=read(frame('claw',4,{left:true}));
  ok(first.every((v,i)=>v===mirror[i-i%240+239-i%240]),'左手出击没有镜像');
  const arcs={};
  // 按弧长约一个像素建立采样点。在整张实际输出上找刀光，拒绝有缺口的折线。
  function arc(label,cv,cx,cy,r,a,b,colors){
    const pixels=read(cv);
    // 半透明底图在显存读回时有预乘量化误差。限制颜色误差及残光不透明度。
    const evolved=label.startsWith('进化');
    const ink=v=>{
      const alpha=v>>>24;
      if(!alpha||!evolved&&alpha>158)return false;
      const tol=evolved?0:Math.ceil(260/alpha);
      return colors.some(c=>c.every((n,k)=>Math.abs(n-((v>>>(k*8))&255))<=tol));
    };
    const n=Math.ceil(Math.abs(b-a)*r);
    let hits=0,miss=0,gap=0;
    for(let i=0;i<=n;i++){
      const theta=a+(b-a)*i/n;
      let lit=false;
      for(let dr=-2;dr<=1.6;dr+=.35){
        const x=Math.round(cx+(r+dr)*Math.cos(theta));
        const y=Math.round(cy+(r+dr)*Math.sin(theta));
        if(ink(pixels[y*240+x])){lit=true;break;}
      }
      if(lit){hits++;miss=0;}else gap=Math.max(gap,++miss);
    }
    arcs[label]=[hits,n+1,gap];
    ok(hits/(n+1)>.94&&gap<5,label+' 弧线偏离或断裂 '+arcs[label]);
  }
  const violet=[[116,64,207],[198,148,255],[255,250,255]];
  for(const r of [110,101,92]){
    arc('猫爪'+r,frame('claw',6),171,184,r,-1.63,-2.03,[[50,186,166],[151,255,191],[232,255,215]]);
  }
  arc('小刀',frame('knife',6),131,147,111,-1.77,-2.78,[[24,124,192],[102,237,255],[247,255,255]]);
  const center=88.5+(127*127-9)/310;
  arc('轻斩',frame('blade',7),center,153,Math.hypot(center-11,3),-1.69,-2.74,violet);
  arc('重斩',frame('blade',9,{heavy:true}),169,159,150,-1.61,-2.65,violet);
  // 整段检查刀尖到支点的距离恒定。进化刀手柄会挡住一部分尾光，像素另取刃后无遮挡的一段。
  for(const [evolved,x,y,r] of [[false,131,147,111],[true,52,-13,132]]){
    let length;
    for(let i=0;i<=18;i++){
      const [,gx,gy,tx,ty]=Art.knifePose({p(){},r(){}},i,evolved);
      const len=Math.hypot(gx-tx,gy-ty);
      if(!i)length=len;
      if(i<=7)ok(Math.abs(Math.hypot(tx-x,ty-y)-r)<.01,'刀尖没有走圆弧 '+i);
      ok(Math.abs(len-length)<.01,'收刀时刀身伸缩 '+i);
    }
  }
  let evolved=0;
  for(let route=0;route<3;route++)for(let level=1;level<=3;level++){
    for(let i=0;i<=18;i++){
      const cv=EvoArt.weapon('knife',0,1-i/18,0,0,0,route,level);
      ok(!read(cv,115,62,11,13).some(Boolean),'进化刀挡住准星 '+[route,level,i]);
      ok(read(cv).filter(Boolean).length>780,'进化刀消失 '+[route,level,i]);
      if(i===7)arc('进化刀'+route+level,cv,52,-13,132,.88,1.19,[[255,252,235],
        [85,237,248],[47,118,208],[255,202,56],[129,55,61],[193,147,255],[82,48,126]]);
      evolved++;
    }
  }
  // 先蓄力再出手。用实际轮廓重叠度检查松手时有没有跳回待机位。
  let overlap=1;
  for(const charge of [.04,.24,.5,.85,1]){
    const prep=read(frame('blade',0,{charge}));
    const attack=read(frame('blade',0,charge===1?{heavy:true}:{wind:charge}));
    const shared=prep.filter((v,i)=>v&&attack[i]).length/prep.filter(Boolean).length;
    overlap=Math.min(shared,overlap);
    ok(shared>.9,'蓄力出手不连贯 '+charge+' '+shared);
  }
  let peak=0;
  for(const id of ['claw','knife','blade','heavy']){
    const sword=id==='blade'||id==='heavy';
    for(let i=0;i<=(sword?22:18);i++){
      const img=frame(sword?'blade':id,i,id==='heavy'?{heavy:true}:null);
      for(const v of read(img,114,63,12,12))peak=Math.max(peak,v>>>24);
    }
  }
  ok(peak<70,'武器经过瞄准区时未淡出 '+peak);
  return {arcs,evolved,left,right,overlap,peak};
}

function scenes(){
  const ok=(v,msg)=>{if(!v)throw Error(msg);};
  const cv=document.createElement('canvas'),screen=document.getElementById('world');
  cv.width=984;cv.height=926;
  const c=cv.getContext('2d');c.imageSmoothingEnabled=false;
  c.fillStyle='#111f39';c.fillRect(0,0,cv.width,cv.height);
  function draw(s,index,label){
    View.draw(s,480,270,false,false,270);
    const x=8+488*(index%2),y=8+306*(index>>1);
    c.drawImage(screen,x,y);
    c.fillStyle='#dceaff';c.font='16px Fusion, sans-serif';c.fillText(label,x+2,y+292);
  }
  function setup(id) {
    const s=Sim.create('bio','dock',id==='claw'?7:12,'attack',17,'normal');
    Sim.step(s,{},10);
    const p=s.player;
    const target=s.actors.find(a=>id==='claw'?a.kind==='human':a.kind==='mother');
    for(const a of s.actors){a.dead=a!==target;a.cd=90;}
    Object.assign(target,{x:10,y:11.5,a:Math.PI,protectedUntil:0,flash:0,mutation:null});
    Object.assign(p,{x:2.5,y:11.5,a:0,flash:0,protectedUntil:0});
    if(id==='claw')ok(Sim.chooseMutation(s,'guard'),'无法选择母体技能');
    Sim.step(s,id==='knife'?{switchTo:'knife'}:{},1/60);
    if(id==='blade')ok(Sim.awaken(s,'blade'),'不能觉醒');
    if(p.cd>0)Sim.step(s,{},p.cd+1/60);
    ok(p.weapon===id,'武器错误 '+p.weapon+' '+id);
    return s;
  }
  const claws=setup('claw'),a=claws.player;
  draw(claws,0,'变异猫爪  ·  待机');
  Sim.step(claws,{fire:true},.12);
  const left=a.lastShot.left;
  ok(a.lastShot.swingAt!=null&&a.lastShot.duration>0,'未记录猫爪出手');
  draw(claws,1,'变异猫爪  ·  左右交替扑击');
  Sim.step(claws,{},.52);
  Sim.step(claws,{fire:true},.10);
  ok(a.lastShot.left!==left,'连击必须交替左右爪');
  const knife=setup('knife');
  draw(knife,2,'小刀  ·  待机');
  Sim.step(knife,{fire:true},.10);
  ok(knife.player.lastShot.weapon==='knife','未挥刀');
  draw(knife,3,'小刀  ·  冰蓝弧光');
  const light=setup('blade'),heavy=setup('blade');
  Sim.step(light,{fire:true},.28);Sim.step(light,{},.128);
  ok(light.player.lastShot.wind>.5&&!light.player.lastShot.heavy,'蓄力中途松手误判');
  draw(light,4,'星辉重剑  ·  轻斩');
  Sim.step(heavy,{fire:true},.5);Sim.step(heavy,{},.17);
  ok(heavy.projectiles.some(a=>a.heavy&&a.kind==='wave'),'重击缺少剑气');
  draw(heavy,5,'星辉重剑  ·  蓄力重击');
  // 同一时刻各画一次有动作和待机的场景。固定 480 × 270 输出，检验准星附近显著变色的比例。
  function center() {
    return screen.getContext('2d').getImageData(213,106,55,55).data;
  }
  function difference(s){
    const p=s.player,pose={lastShot:p.lastShot,shot:p.shot,bladeCharge:p.bladeCharge};
    const effects=s.effects,shots=s.projectiles;
    View.draw(s,480,270,false,false,270);
    const attack=center();
    let idle;
    try {
      s.projectiles=[];s.effects=[];
      Object.assign(p,{lastShot:null,shot:0,bladeCharge:0});
      View.draw(s,480,270,false,false,270);idle=center();
    }finally{
      s.effects=effects;s.projectiles=shots;Object.assign(p,pose);
    }
    let hits=0,n=0;
    for(let x=-27;x<=27;x++)for(let y=-27;y<=27;y++){
      if(x*x+y*y>27*27)continue;
      const i=((y+27)*55+x+27)*4;
      n++;
      if([0,1,2].some(k=>Math.abs(attack[i+k]-idle[i+k])>48))hits++;
    }
    return 100*hits/n;
  }
  const visibility={};
  for(const [id,limit] of [['claw',2],['knife',4],['light',7],['heavy',12]]){
    const sword=id==='light'||id==='heavy',s=setup(sword?'blade':id);
    if(sword)Sim.step(s,{fire:true},id==='heavy'?.5:.28);
    let sum=0,peak=0;
    for(let i=0;i<22;i++){
      Sim.step(s,{fire:!sword&&i===0},1/60);
      const ratio=difference(s);
      peak=Math.max(peak,ratio);sum+=ratio;
    }
    visibility[id]=[+(sum/22).toFixed(2),+peak.toFixed(2)];
    ok(sum/22<limit&&peak<42,id+' 准星附近遮挡较多 '+visibility[id]);
  }
  return {png:cv.toDataURL(),visibility};
}

async function main(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    const errors=[];
    const p=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort();});
    await p.goto(pathToFileURL(html).href);
    await p.waitForFunction(()=>document.getElementById('loading').hidden);
    await p.evaluate(()=>document.fonts.ready);
    const report=await p.evaluate(inspect);
    const {png:data,visibility}=await p.evaluate(scenes);
    report.aimAreaPercent=visibility;
    assert.deepEqual(errors,[]);
    fs.mkdirSync(out,{recursive:true});
    fs.writeFileSync(path.join(out,'melee211.png'),Buffer.from(data.split(',')[1],'base64'));
    console.log('圆弧、握姿和实战输入通过',JSON.stringify(report));
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
