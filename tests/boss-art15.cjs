// 离线加载首领定义和画笔，测试不依赖游戏入口，也不写入进度。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'artifacts','boss-art15.png');

function inspect(){
  const {sprite,relic}=window.BossArt,{ids,defs}=window.Bosses;
  const atlas=document.createElement('canvas');
  atlas.width=1296;atlas.height=44+184*ids.length;
  const g=atlas.getContext('2d');
  g.imageSmoothingEnabled=false;
  function fill(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function title(str,x,y,c='#ffde65'){
    g.font='bold 17px "Microsoft Yahei",sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;
    g.fillText(str,x,y);
  }
  function draw(canvas,x,y,m){
    g.drawImage(canvas,x,y,canvas.width*m,canvas.height*m);
  }
  fill('#15243e',0,0,atlas.width,atlas.height);
  title('专属遗物',60,22);
  title('一阶',194,22);title('二阶',358,22);
  for(let i=0;i<8;i++)title('DIR '+i,482+80*i,22);
  title('蓄力',1130,22);title('释放',1220,22);
  const report={ids,frames:0,relics:0},errors=[],cache=new Set(),icons=new Set();
  function check(ok,label){if(!ok)errors.push(label);}
  function pixels(cv,n,label){
    check(cv.width===n&&cv.height===n,label+' 尺寸不符');
    const a=new Uint32Array(cv.getContext('2d').getImageData(0,0,n,n).data.buffer);
    check(a.some(v=>v===0)&&a.some(v=>v!==0),label+' 背景或主体异常');
    check(!a.some(v=>v>>>24!==255&&v!==0),label+' 半透明像素');
    if(n===40){
      check(a.slice(-40).some(v=>v),label+' 脚底悬空');
      check(a[20*40+20]!==0,label+' 中心空洞');
    }
    check(!cache.has(cv),label+' 与其他视图缓存重叠');
    cache.add(cv);return a;
  }
  for(const [i,id] of ids.entries()){
    const y=44+184*i,col=defs[id].color;
    fill(i%2?'#28445f':'#305375',0,y,atlas.width,182);
    fill(col,0,y,5,182);title(defs[id].name,60,y+27,col);
    const icon=relic(id);
    check(relic(id)===icon,id+' 遗物未缓存');
    icons.add(pixels(icon,32,id+' 遗物').join());
    draw(icon,12,y+41,3);draw(icon,44,y+141,1);
    report.relics++;
    for(const stage of [1,2]){
      const label=id+' / '+stage;
      const views=[];
      for(let f=0;f<6;f++){
        const row=[];
        for(let dir=0;dir<8;dir++){
          const pose=label+' / '+f+' / '+dir,cv=sprite(id,stage,f,dir);
          check(sprite(id,stage,f,dir)===cv,pose+' 未缓存');
          const a=pixels(cv,40,pose);
          if(dir>4){
            const b=row[8-dir];
            check(a.every((v,j)=>b[40*Math.floor(j/40)+39-j%40]===v),pose+' 非镜像');
          }
          if(stage===2){
            const old=sprite(id,1,f,dir).getContext('2d').getImageData(0,0,40,40);
            const diff=new Uint32Array(old.data.buffer);
            check(a.some((v,j)=>(!v)!==(!diff[j])),pose+' 二阶轮廓未变');
          }
          report.frames++;row.push(a);
          if(!f)draw(cv,442+80*dir,y+7+(stage-1)*87,2);
          if(!dir&&f>=4)draw(cv,1090+90*(f-4),y+7+(stage-1)*87,2);
          if(!dir&&!f)draw(cv,114+(stage-1)*164,y+10,4);
        }
        views.push(row);
        check(new Set(row.map(a=>a.join())).size===8,label+' / '+f+' 朝向重复');
      }
      for(let dir=0;dir<8;dir++){
        const states=views.map(row=>row[dir].join());
        check(new Set(states.slice(0,4)).size>=3,label+' / '+dir+' 步态不足');
        check(new Set(states).size===new Set(states.slice(0,4)).size+2,label+' / '+dir+' 动作重复');
      }
    }
  }
  check(icons.size===ids.length,'遗物重复');
  return {report,errors,png:atlas.toDataURL()};
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    const page=await browser.newPage({offline:true});
    const failures=[];
    page.on('pageerror',err=>failures.push(String(err)));
    await page.setContent('<!doctype html><meta charset="utf-8">');
    for(const js of ['bosses.js','boss-art.js'])await page.addScriptTag({path:path.join(root,'game',js)});
    const {report,errors,png}=await page.evaluate(inspect);
    fs.mkdirSync(path.dirname(output),{recursive:true});
    fs.writeFileSync(output,Buffer.from(png.split(',')[1],'base64'));
    assert.deepEqual(failures,[]);assert.deepEqual(errors,[]);
    assert.equal(report.frames,576);assert.equal(report.relics,6);
    console.log(JSON.stringify({...report,output}));
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
