// 直接以游戏预览相机绘制，不引入外部图像。
'use strict';
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const out=path.join(root,'artifacts');
async function run(){
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{
    const p=await b.newPage({viewport:{width:1200,height:630}});
    await p.setContent('<canvas id="world" hidden></canvas><canvas id="radar" hidden></canvas><canvas id="scenes" width="1200" height="630"></canvas>');
    for(const id of ['maps','art','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim','render'])await p.addScriptTag({path:path.join(root,'game',id+'.js')});
    await p.addStyleTag({content:'body { background:#102240;margin:0 }'});
    const colors=await p.evaluate(()=>{
      const ctx=document.getElementById('scenes').getContext('2d');
      ctx.imageSmoothingEnabled=false;
      ctx.fillStyle='#102240';ctx.fillRect(0,0,1200,630);
      return ['reef','park','sugar','rail'].map((id,i)=>{
        const m=Maps[id], cv=document.createElement('canvas');
        View.preview(cv,id,i<2?'survival':'bomb');
        const x=15+i%2*600,y=15+Math.floor(i/2)*315;
        ctx.drawImage(cv,x,y,570,240);
        ctx.fillStyle='#fff6d9';ctx.font='bold 26px "Microsoft YaHei",sans-serif';
        ctx.fillText(m.name,x+8,y+279);
        ctx.fillStyle='#87dce1';ctx.font='21px "Microsoft YaHei",sans-serif';
        ctx.textAlign='right';ctx.fillText(i<2?'生存 / 生化':'爆破 · A / B',x+562,y+278);ctx.textAlign='left';
        const pixels=cv.getContext('2d').getImageData(0,0,216,91);
        return new Set(new Uint32Array(pixels.data.buffer)).size;
      });
    });
    assert(colors.every(n=>n>160));
    await p.screenshot({path:path.join(out,'new-maps.png')});
    console.log('四张地图渲染通过',colors);
  }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
