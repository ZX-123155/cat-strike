// 直接用游戏的相机、地形遮挡与离线纹理画图。输出仅在 artifacts/world20*。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'artifacts');

// [场景, 说明, 世界 x, 世界 y, 朝向角度, 俯仰斜率, 跳跃高度]。省略坐标即出生视角。
const gallery = {
  starts: [
    ['school','教室'], ['tower','中庭'], ['dock','吊机'], ['town','花街'],
    ['pine','林务塔'], ['market','夜市'], ['reef','主缸'], ['park','计分塔']
  ],
  bomb: [
    ['mill','齿轮塔'], ['ruins','神庙'], ['rail','候车厅'],
    ['isle','海景台'], ['sugar','搅糖罐'], ['orbit','反应堆']
  ],
  details: [
    ['school','粉笔画与讲台',9.5,16.5,0,.13],
    ['school','课桌与窗户',5.5,15.5,-39,-.11,.34],
    ['school','走廊与楼梯',17.5,17.5,-90,.13],
    ['school','观景天桥',32.5,8.5,90,-.1],
    ['tower','一楼大厅',4.5,19.5,-11,.12],
    ['tower','回廊梯口',13.5,18.5,0,.20],
    ['tower','二楼悬廊',12.5,16.5,44,-.09],
    ['tower','三楼眺望',18.5,33.5,-90,-.19]
  ],
  school: [
    ['school','1F · 教室与双门',6.5,16.5,0,.08],
    ['school','1F · 楼梯间',17.5,16.5,-90,.16],
    ['school','2F · 北楼教室',9.5,4.5,0,.08],
    ['school','2F · 图书角',6.5,4.5,-143,.11],
    ['school','2F · 科学活动室',31.5,5.5,8,.08],
    ['school','2F · 观景天桥',32.5,14.5,108,-.17]
  ]
};

async function run() {
  fs.mkdirSync(out,{ recursive:true });
  const browser=await chromium.launch({ channel:process.env.BROWSER_CHANNEL || 'chrome', headless:true });
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror', e => errors.push(e.message));
    await page.context().setOffline(true);
    await page.setContent('<canvas id="world" hidden></canvas><canvas id="radar" hidden></canvas><canvas id="atlas"></canvas>');
    const entry=fs.readFileSync(path.join(root,'game/index.html'),'utf8');
    for(const match of entry.matchAll(/<script defer src="\.\/(.+?\.js)"/g)) {
      await page.addScriptTag({ path:path.join(root,'game',match[1]) });
      if(match[1]==='render.js')break;
    }
    const textures=await page.evaluate(checkArt);
    for(const name of Object.keys(gallery)) {
      const {url,counts}=await page.evaluate(render,{name,rows:gallery[name]});
      assert.ok(counts.every(n => n>100), name+' 色彩异常 '+counts);
      fs.writeFileSync(path.join(out,'world20-'+name+'.png'),Buffer.from(url.split(',')[1],'base64'));
      console.log(name,counts.join(' / '));
    }
    assert.deepEqual(errors,[]);
    console.log('离线贴图已检查',textures);
  } finally {
    await browser.close();
  }
}
function checkArt() {
  let count=0;
  function opaque(cv) {
    const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
    for(let i=3;i<d.length;i+=4) if(d[i]!==255)throw new Error('纹理存在透明缺口');
    count++;
  }
  for(const m of Object.values(Maps)) {
    opaque(Textures.sky(m.id));
    opaque(Textures.floor(m.id));
    const upper=Textures.upperFloor(m.id);
    if(upper)opaque(upper);
    for(const k of new Set(m.grid.flat())) {
      if(!k)continue;
      opaque(Textures.get(m.id,k));
      const top=Textures.cap(m.id,k);
      if(top)opaque(top);
    }
  }
  return count;
}
function render({name,rows}) {
  const screen=document.getElementById('world'),atlas=document.getElementById('atlas');
  atlas.width=996;
  atlas.height=12+Math.ceil(rows.length/2)*318;
  const g=atlas.getContext('2d'),counts=[];
  g.imageSmoothingEnabled=false;
  g.fillStyle='#152440';g.fillRect(0,0,atlas.width,atlas.height);
  for (const [i,[id,title,x,y,a,pitch,jump=0]] of rows.entries()) {
    const s=Sim.create(name==='bomb'?'bomb':'survival',id,5,'attack',2026,'normal');
    const m=s.map,p=s.player;
    if(x!=null)Object.assign(p,{x,y,a:a*Math.PI/180,pitch,jump});
    if(m.grid[Math.floor(p.y)][Math.floor(p.x)])throw new Error(id+' 取景点在墙内 '+title);
    // 清除特效和角色，仅保留与实机同一套第一视角几何。
    s.actors=[]; s.arrivals=[]; s.phase='fight'; p.dead=true;
    View.draw(s,480,270,false,false,270);
    const data=screen.getContext('2d').getImageData(0,0,480,270).data;
    counts.push(new Set(new Uint32Array(data.buffer)).size);
    const left=12+i%2*492,top=12+Math.floor(i/2)*318;
    g.drawImage(screen,left,top);
    g.textAlign='left'; g.font='bold 17px "Microsoft YaHei",sans-serif';g.fillStyle='#fff3ce';
    g.fillText(m.name,left+2,top+296);
    g.textAlign='right';g.font='15px "Microsoft YaHei",sans-serif';g.fillStyle='#74d9df';
    g.fillText(title,left+478,top+295);
  }
  return {url:atlas.toDataURL(),counts};
}
run().catch(e=>{ console.error(e); process.exitCode=1; });
