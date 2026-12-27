'use strict';
// 完整 450 条新路线的三阶段、轮廓与动态姿态。可选传入打包后的 HTML，默认直接读开发目录。
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts');
async function run(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    const page=await browser.newPage({offline:true}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,req=>{errors.push(req.request().url());return req.abort();});
    if(process.argv[2])await page.goto(pathToFileURL(path.resolve(process.argv[2])).href);
    else{
      await page.setContent('<meta charset="utf-8"><body></body>');
      for(const file of ['art','rogue-art','evolution','evo-art'])await page.addScriptTag({path:path.join(root,'game',file+'.js')});
    }
    const result=await page.evaluate(audit);
    fs.mkdirSync(out,{recursive:true});
    for(const [id,url] of Object.entries(result.images))
      fs.writeFileSync(path.join(out,'evo20-'+id+'.png'),Buffer.from(url.split(',')[1],'base64'));
    const report={...result.report,errors:errors.concat(result.errors)};
    fs.writeFileSync(path.join(out,'evo20-art-report.json'),JSON.stringify(report,null,2));
    console.log(report);assert.deepEqual(report.errors,[]);
  }finally{await browser.close();}
}
function audit(){
  const errors=[],icons=new Set(),models=new Set(),aimed=new Set(),iconShape=new Set(),modelShape=new Set();
  const report={count:0,poses:0,loads:0,minBody:Infinity,minIcon:Infinity,minModelShape:Infinity,minIconShape:Infinity,
    minStageShape:Infinity,minStageIcon:Infinity,minBodyDelta:Infinity,minFlash:Infinity,lowest:{},blocked:0};
  function check(ok,msg){if(!ok&&errors.length<40)errors.push(msg);}
  function pixels(cv){return new Uint32Array(cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.buffer);}
  function clear(cv){
    const data=cv.getContext('2d').getImageData(115,62,11,13).data;
    return !new Uint32Array(data.buffer).some(Boolean);
  }
  function metric(k,n,key){if(n<report[k]){report[k]=n;report.lowest[k]=key;}}
  function digest(a){
    let n=0x811c9dc5,m=137;
    for(const i of a){n=Math.imul(n^i,16777619);m=(Math.imul(m,31)+i)|0;}
    return n+','+m;
  }
  function record(set,values,key,desc){
    const v=digest(values);
    check(!set.has(v),key+' 重复'+desc);set.add(v);
  }
  function mask(a,key,kind){
    const out=new Uint32Array(Math.ceil(a.length/32));
    let n=0;
    for(let i=0;i<a.length;i++)if(a[i]){
      if(a[i]>>>24!==255)check(false,key+' 透明边缘');
      out[i>>>5]|=1<<(i%32);n++;
    }
    metric(kind,n,key);return out;
  }
  function difference(a,b){
    let n=0;
    for(let i=0;i<a.length;i++){
      let x=a[i]^b[i];
      if(!x)continue;
      x-=(x>>>1)&0x55555555;
      x=(x&0x33333333)+((x>>>2)&0x33333333);
      n+=((x+(x>>>4)&0x0f0f0f0f)*0x01010101)>>>24;
    }
    return n;
  }
  function board(w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const g=cv.getContext('2d');g.imageSmoothingEnabled=false;
    g.fillStyle='#10233f';g.fillRect(0,0,w,h);g.font='bold 18px "Microsoft YaHei",sans-serif';
    return g;
  }
  const sample=board(1442,9*171+56),catalog=board(1472,10*196+65);
  function title(g,s,x,y,color='#ffe183'){g.fillStyle=color;g.fillText(s,x,y);}
  function draw(g,cv,x,y,w,h,i){
    g.fillStyle=i%2?'#a1cde7':'#c5e6f1';g.fillRect(x,y,w,h);g.drawImage(cv,x,y,w,h);
  }
  const guns=Object.keys(Evolution.paths).filter(id=>Evolution.paths[id].length>3);
  title(sample,'生存进化',42,33);
  ['初阶装配','进阶改造','终阶形态','开镜射击','装填'].forEach((t,i)=>title(sample,t,190+254*i+(i?72:35),33,'#9ff5ff'));
  title(catalog,'猫猫突击队     /     步枪 · 新增五十式',22,39);
  for(let i=0;i<guns.length;i++){
    const id=guns[i],seen=[[],[],[]],cap=id==='shorty'?2:id==='sheriff'?6:18;
    for(const row of Evolution.paths[id].slice(3)){
      const {route,form,model}=row;
      let prev;
      for(let stage=1;stage<=3;stage++){
        const key=id+'/'+route+'/'+stage;
        const frame=(phase=0,kick=0,aim=0,ammo=cap,reserve=cap)=>EvoArt.weapon(id,phase,kick,aim,ammo,reserve,route,stage);
        const icon=EvoArt.icon(id,route,stage),a=pixels(icon),b=pixels(frame());
        check(icon===Art.icon('evo:'+id+':'+route+':'+stage),key+' 图标缓存');
        check(a.length===1024&&b.length===32400,key+' 尺寸');
        const glyph=mask(a,key,'minIcon'),body=mask(b,key,'minBody');
        record(icons,a,key,'侧视图');record(models,b,key,'第一人称');
        record(iconShape,glyph,key,'图标轮廓');record(modelShape,body,key,'持枪轮廓');
        record(aimed,pixels(frame(0,0,1)),key,'瞄准姿态');
        if(prev){
          metric('minStageShape',difference(prev.body,body),key);
          metric('minStageIcon',difference(prev.glyph,glyph),key);
          let delta=0;
          for(let b0=0;b0<b.length;b0++)delta+=b[b0]!==prev.b[b0]?1:0;
          metric('minBodyDelta',delta,key);
        }
        prev={body,glyph,b};
        for(const earlier of seen[stage-1]){
          metric('minModelShape',difference(body,earlier.body),key+'-'+earlier.route);
          metric('minIconShape',difference(glyph,earlier.glyph),key+'-'+earlier.route);
        }
        seen[stage-1].push({body,glyph,route});report.count++;
        for(let aim=0;aim<=8;aim++)for(const k of [0,.48,1]){
          if(!clear(frame(0,k,aim/8,cap-1))){report.blocked++;check(false,key+' 遮挡 '+aim+'/'+k);}
          report.poses++;
        }
        for(const aim of [0,1]){
          const rest=pixels(frame(0,0,aim,cap-1)),fired=pixels(frame(0,1,aim,cap-1));
          let n=0;
          for(let y=32;y<96;y++)for(let x=70;x<196;x++){
            if(!fired[y*240+x])continue;
            let inside=false;
            for(let dy=0;dy<=10&&!inside;dy++)for(let dx=0;dx<=4;dx++)if(rest[(y+dy)*240+x-dx]){inside=true;break;}
            if(!inside)n++;
          }
          metric('minFlash',n,key+'-'+aim);
        }
        const reload=new Set();
        for(const t of [.12,.31,.5,.72,.88]){
          const cv=frame(t,0,0,0);
          check(clear(cv),key+' 换弹遮挡');reload.add(digest(pixels(cv)));report.loads++;
        }
        check(reload.size===5,key+' 换弹帧重复');
        if(id==='shorty'||id==='sheriff'){
          const slots=new Set();
          for(let n=0;n<=cap;n++)slots.add(digest(pixels(frame(0,0,0,n))));
          check(slots.size===cap+1,key+' 余弹槽数');
          check(digest(pixels(frame(.81,0,0,0,1)))!==digest(pixels(frame(.81,0,0,0,cap))),key+' 备弹');
        }
        check(digest(pixels(frame()))===digest(b),key+' 残影');
        if(form===i&&model===(i+1)%5){
          const y=50+i*171;
          draw(sample,EvoArt.preview(id,route,stage),171+(stage-1)*254,y,250,149,i);
          if(stage===3){
            title(sample,row.name,41,y+125,row.color);sample.drawImage(icon,34,y+5,96,96);
            const crop=board(128,76);
            for(let j=0;j<=1;j++){
              const cv=j?frame(.5,0,0,0):frame(0,.92,1,cap-1);
              crop.clearRect(0,0,128,76);crop.drawImage(cv,j?70:56,59,128,76,0,0,128,76);
              draw(sample,crop.canvas,171+(j+3)*254,y,250,149,i);
            }
          }
        }
        if(stage===3&&id==='rifle'){
          const x=16+model*290,y=58+form*196;
          title(catalog,Evolution.families[form].name+'   /   '+row.name,x+8,y+20,row.color);
          draw(catalog,EvoArt.preview(id,route,3),x,y+28,276,164,form+model);
          catalog.drawImage(icon,x+5,y+34,60,60);
        }
      }
    }
  }
  Object.assign(report,{icons:icons.size,models:models.size,aimed:aimed.size,iconShape:iconShape.size,modelShape:modelShape.size});
  check(report.count===1350&&report.minBody>735&&report.minIcon>160,'数量或覆盖不足');
  check(report.minStageShape>40&&report.minStageIcon>=20&&report.minBodyDelta>125,'进阶形变不足');
  check(report.minModelShape>=16&&report.minIconShape>=8,'路线轮廓接近');
  check(report.minFlash>=8,'枪焰不足');
  return {report,errors,images:{armory:sample.canvas.toDataURL(),rifle:catalog.canvas.toDataURL()}};
}
run().catch(e=>{console.error(e);process.exitCode=1;});
