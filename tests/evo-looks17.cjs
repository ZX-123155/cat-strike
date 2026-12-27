// 断网加载本机绘制脚本，检查完整 11 × 3 × 3 图谱与动作，不依赖离线成品。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'artifacts');
async function check() {
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    const failures=[];
    const page=await browser.newPage({offline:true});
    page.on('pageerror',e=>failures.push(String(e)));
    await page.route(/^https?:/,route=>{failures.push(route.request().url());return route.abort();});
    await page.setContent('<body></body>');
    for(const name of ['art','rogue-art','evolution','evo-art']){
      await page.addScriptTag({path:path.join(root,'game',name+'.js')});
    }
    const {report,images,errors}=await page.evaluate(inspect);
    fs.mkdirSync(output,{recursive:true});
    for(const [name,data] of Object.entries(images)){
      fs.writeFileSync(path.join(output,'evo-looks17-'+name+'.png'),Buffer.from(data.split(',')[1],'base64'));
    }
    console.log('1.7 进化武器检查',report);
    assert.deepEqual(failures.concat(errors),[]);
  }finally{await browser.close();}
}

function inspect(){
  const ids=Object.keys(Evolution.paths),errors=[],images={};
  const report={icons:0,models:0,legacy:0,aim:0,swings:0,shots:0,refills:0,ammo:0,
    minBody:Infinity,minShape:Infinity,minIconShape:Infinity,minCoverage:Infinity,minIcon:Infinity};
  function ok(value,msg){if(!value&&errors.length<100)errors.push(msg);}
  function pixels(c){
    return new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer);
  }
  function diff(a,b,shape=false){
    let n=0;
    for(let i=0;i<a.length;i++)if(shape?!!a[i]!==!!b[i]:a[i]!==b[i])n++;
    return n;
  }
  function digest(c,sum=0x811c9dc5){
    const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    for(let i=0;i<a.length;i++)sum=Math.imul(sum^a[i],16777619);
    return sum>>>0;
  }
  // 1.6 枪械和 2.1.1 圆弧挥刀的图标及六张动作图取样。变更基准前要检查连续动作与准星遮挡。
  const old={pistol:'d596506f',sheriff:'3b2c6a9c',shorty:'d1e1a2fc',frenzy:'ecc715ae',smg:'ecec9066',
    knife:'62b8cb5f',rifle:'c165640e',mg:'98aff7e6',hmg:'5a41bd0e',sniper:'2c0dcd5e'};
  function legacy(id){
    let sum=digest(EvoArt.icon(id));
    for(const f of [[0,0,0],[0,1,0],[0,.7,1],[.45,0,0],[.82,.25,0],[0,.33,0]])
      sum=digest(EvoArt.weapon(id,...f,1,2),sum);
    ok(sum.toString(16)===old[id],id+' 旧终阶画面变动 '+sum.toString(16));report.legacy++;
  }
  function clear(c){
    const a=c.getContext('2d').getImageData(115,62,11,13).data;
    return !new Uint32Array(a.buffer).some(Boolean);
  }
  function board(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;
    g.fillStyle='#14203a';g.fillRect(0,0,w,h);g.fillStyle='#ffdc70';
    g.font='bold 16px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle';
    return g;
  }
  function panel(g,x,y,w,h,i){
    g.fillStyle=i%2?'#9fd2ee':'#d0ebff';g.fillRect(x,y,w,h);
  }
  function stamp(g,c,x,y,i,k){
    panel(g,x,y,286,174,i);
    g.drawImage(c,k?88:97,48,143,87,x,y,286,174);
  }
  const icons=new Set(),models=new Set(),sights=new Set();
  const grid=board(1302,1367);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)grid.fillText('路线'+(i+1)+' · '+(j+1)+'阶',208+i*387+j*128,21);
  const shots=board(1405,44+33*127);
  for(let j=0;j<5;j++)shots.fillText(['腰射','开镜','射击','开镜射击','装填'][j],270+j*252,20);
  const unique=(set,c,key)=>{
    const s=digest(c);
    ok(!set.has(s),key+' 与另一组外观一致');set.add(s);
  };
  for(const [i,id] of ids.entries()){
    if(old[id])legacy(id);
    const rows=Evolution.paths[id].slice(0,3),knife=id==='knife',rocket=id==='rocket';
    const cap={sheriff:6,shorty:2,rocket:5,knife:0}[id]||(!knife?16:0);
    const origin=pixels(Art.weapon(id,0,0,0,cap)),basic=Art.icon(id),iy=42+i*120;
    ok(EvoArt.icon(id)===EvoArt.icon(id,0,3)&&Art.icon('evo:'+id)===EvoArt.icon(id),id+' 默认路线');
    ok(EvoArt.icon(id,1,0)===basic&&!diff(origin,pixels(EvoArt.weapon(id,0,0,0,cap,0,2,0))),id+' 零阶');
    panel(grid,0,iy,135,116,i);grid.drawImage(basic,18,iy+10,96,96);
    const cards=board(1444,24+3*197);
    const seen=[[],[],[]];
    for(const [route,row] of rows.entries()){
      let last=origin,lastIcon=pixels(basic);
      const y=24+route*197,sy=44+(i*3+route)*127;
      cards.fillStyle=row.color;cards.fillText(row.name,74,y+17);
      shots.fillStyle=row.color;shots.fillText(row.name,75,sy+17);
      cards.drawImage(basic,42,y+36,64,64);
      for(let stage=1;stage<=3;stage++){
        const key=id+'/'+route+'/'+stage;
        const frame=(phase=0,kick=0,aim=0,n=cap,reserve=cap)=>EvoArt.weapon(id,phase,kick,aim,n,reserve,route,stage);
        const icon=EvoArt.icon(id,route,stage),a=pixels(icon);
        ok(icon===EvoArt.icon(id,route,stage)&&icon===Art.icon('evo:'+id+':'+route+':'+stage),key+' 图标引用');
        const count=a.filter(Boolean).length;
        report.minIcon=Math.min(report.minIcon,count);
        ok(icon.width===32&&icon.height===32&&count>160&&count<900&&a.every(v=>!v||v>>>24===255),key+' 图标透明度 '+count);
        unique(icons,icon,key+' 图标');
        const x=143+route*387+(stage-1)*128;
        panel(grid,x,iy,122,116,i);grid.drawImage(icon,x+11,iy+10,96,96);
        grid.drawImage(icon,x+95,iy+87,20,20);
        const body=frame(),b=pixels(body),coverage=b.filter(Boolean).length;
        report.minCoverage=Math.min(report.minCoverage,coverage);
        ok(body.width===240&&body.height===135&&coverage>735&&b.every(z=>!z||z>>>24===255),key+' 枪身透明度 '+coverage);
        unique(models,body,key+' 枪身');
        const bodyDiff=diff(b,last),shape=diff(b,last,true),iconShape=diff(a,lastIcon,true);
        report.minBody=Math.min(report.minBody,bodyDiff);report.minShape=Math.min(report.minShape,shape);
        report.minIconShape=Math.min(report.minIconShape,iconShape);
        ok(bodyDiff>125&&shape>40&&iconShape>19,key+' 缺少阶段变化 '+[bodyDiff,shape,iconShape]);
        for(const prev of seen[stage-1]){
          const delta=diff(b,prev.b,true),glyph=diff(a,prev.a,true);
          ok(delta>=16&&glyph>=8,key+' 路线轮廓过近 '+[delta,glyph]);
        }
        seen[stage-1].push({a,b});last=b;lastIcon=a;
        const cx=146+(stage-1)*430;
        cards.fillStyle='#ffdb5b';cards.fillText(stage+' 阶',cx+61,y+18);
        cards.drawImage(icon,cx+10,y+38,96,96);cards.drawImage(icon,cx+14,y+146,32,32);
        cards.drawImage(icon,cx+66,y+152,20,20);
        stamp(cards,body,cx+126,y+3,i,knife);
        if(stage===3){
          shots.drawImage(icon,31,sy+30,83,83);
          const poses=knife?[[0,0],[0,.25],[0,.5],[0,.75],[0,1]]:[[0,0],[0,0,1],[0,1,0,cap-1],[0,1,1,cap-1],[rocket?0:.48,0,0,rocket?1:0]];
          for(const [k,args] of poses.entries()){
            const sx=145+k*252;
            panel(shots,sx,sy,248,123,i);
            shots.drawImage(frame(...args),knife?73-10*k:80,53,160,82,sx,sy,248,123);
          }
        }
        if(knife){
          const swings=new Set();
          for(let j=0;j<=12;j++){
            const c=frame(0,j/12);
            ok(clear(c),key+' 挥刀挡准星 '+j);
            swings.add(digest(c));report.swings++;
          }
          ok(swings.size===13,key+' 挥刀帧不足');continue;
        }
        unique(sights,frame(0,0,1),key+' 瞄具');
        let blocked='';
        for(const n of id==='shorty'?[0,1]:[cap-1])for(let j=0;j<=8;j++)for(let k=0;k<=12;k++){
          const c=frame(0,k/12,j/8,n);
          if(!clear(c)&&!blocked)blocked=[n,j,k].join('/');
          report.aim++;
        }
        ok(!blocked,key+' 开镜挡准星 '+blocked);
        for(const aim of [0,1]){
          const rest=pixels(frame(0,0,aim,cap-1)),fired=pixels(frame(0,1,aim,cap-1));
          let extra=0;
          // 统计枪身包围盒以外的亮点，排除仅将枪身整体平移的情况。
          for(let y=36;y<=98;y++)for(let x=70;x<196;x++){
            if(!fired[y*240+x])continue;
            let inside=false;
            for(let up=0;up<=10&&!inside;up++)for(let dx=0;dx<=4;dx++){
              if(rest[(y+up)*240+x-dx]){inside=true;break;}
            }
            if(!inside)extra++;
          }
          ok(extra>=8,key+' 枪焰不足 '+[aim,extra]);report.shots++;
        }
        if(!rocket){
          const reloads=new Set();
          for(const phase of [.1,.28,.5,.72,.9]){
            const cv=frame(phase,0,0,0);
            ok(clear(cv),key+' 换弹挡准星 '+phase);reloads.add(digest(cv));report.refills++;
          }
          ok(reloads.size===5,key+' 换弹帧不足');
          if(id==='shorty'||id==='sheriff'){
            const low=pixels(frame(.81,0,0,0,1)),full=pixels(frame(.81,0,0,0,cap));
            ok(diff(low,full)>20,key+' 装填未读取备弹');
          }
        }else ok(!diff(b,pixels(frame(.5))),key+' 火箭筒不能装填');
        if(rocket||id==='shorty'||id==='sheriff'){
          const counts=new Set();
          for(let k=0;k<=cap;k++){counts.add(digest(frame(0,0,0,k)));report.ammo++;}
          ok(counts.size===cap+1,key+' 弹位不足 '+counts.size);
        }
        ok(!diff(b,pixels(frame())),key+' 动作残影');
      }
    }
    images[id]=cards.canvas.toDataURL();
  }
  // 全部样本已热身。再轮换一次所有武器、路线与阶段，检查画布复用和战斗随机数隔离。
  const create=document.createElement,random=Math.random;
  report.extraCanvases=0;report.randomCalls=0;report.revisited=0;
  document.createElement=function(tag,...args){
    if(tag==='canvas')report.extraCanvases++;
    return create.call(this,tag,...args);
  };
  Math.random=()=>{report.randomCalls++;return random();};
  try{
    for(const id of ids)for(const row of Evolution.paths[id].slice(0,3))for(let stage=1;stage<=3;stage++){
      const key=[id,row.route,stage].join('/');
      const cv=EvoArt.icon(id,row.route,stage);
      ok(icons.has(digest(cv)),key+' 图标缓存内容变化');
      const frame=(phase,aim)=>EvoArt.weapon(id,phase,0,aim,16,16,row.route,stage);
      ok(models.has(digest(frame(0,0))),key+' 枪身复用内容变化');
      if(id!=='knife'){
        ok(sights.has(digest(frame(0,1))),key+' 瞄具复用内容变化');
        if(id!=='rocket')frame(.5,0);
      }
      report.revisited++;
    }
    for(const id of Object.keys(old))legacy(id);
  }finally{
    document.createElement=create;Math.random=random;
  }
  ok(!report.extraCanvases&&!report.randomCalls,'复用时额外分配画布或消耗随机序列');
  for(const id of ['blade','claw','launcher']){
    ok(EvoArt.icon(id,2,2)===Art.icon(id),id+' 非进化图标回退');
    const custom=pixels(EvoArt.weapon(id,0,.75,0,3,0,1,1));
    ok(!diff(custom,pixels(Art.weapon(id,0,.75,0,3,0))),id+' 非进化枪模回退');
  }
  report.icons=icons.size;report.models=models.size;
  ok(ids.length===11&&icons.size===99&&models.size===99&&sights.size===90,'造型总数错误 '+[icons.size,models.size,sights.size]);
  images.icons=grid.canvas.toDataURL();images.shots=shots.canvas.toDataURL();
  return {report,images,errors};
}
check().catch(err=>{console.error(err);process.exitCode=1;});
