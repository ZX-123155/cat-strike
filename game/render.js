(function () {
  'use strict';
  const screen = document.getElementById('world');
  const radar = document.getElementById('radar');
  const pack = {}, tau = Math.PI * 2;
  let world,zbuf,land,skyline,groundDepth,groundFog;
  let frame, pixels, depth, cols, c, W, H, mid, sight, horizon, focal, eye, dx, dy, tx, ty;
  const marks = new Map();
  let lastId, lastRound, lastWave, lastTime = 0, particles = [];
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));

  function pixelsOf(surface) {
    const data = surface.getContext('2d').getImageData(0, 0, surface.width, surface.height);
    return new Uint32Array(data.data.buffer);
  }
  // 地势侧壁、桥梁、楼梯前缘与消防梯。每个主题只建立一次贴图。
  function structure(m,part) {
    const el=document.createElement('canvas');el.width=el.height=64;
    const g=el.getContext('2d');
    function box(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h);}
    const dark='#162e50',ink='#243c5a',bolt='#bad5ea',cream='#fff6d2',amber='#ffc64d';
    const pal={
      school:['#ffc6a0','#ce7061','#974156'],tower:['#88bdde','#4768a6','#303973'],
      market:['#ffae6d','#b84852','#652f50'],park:['#74ddaa','#218e86','#1f586f'],
      dock:['#e69258','#b4523a','#633540'],pine:['#b0dcf3','#5486af','#415282'],
      reef:['#63e8e2','#1198bd','#185e90'],sugar:['#ffc3df','#e26789','#823c73'],
      rail:['#a8cfee','#446d96','#2c4366'],ruins:['#ffd49c','#d17c50','#803d38'],
      mill:['#ceae92','#945967','#643f53'],town:['#ffcb89','#dd7653','#834454'],
      isle:['#7ce7ca','#2e9a95','#275175'],orbit:['#9bc0ef','#5f6da1','#343b6e']
    }[m.id]||['#b6ccd8','#698099','#3b4b62'];
    const [hi,main,shade]=pal;
    if(part==='step'){
      box(0,0,64,64,shade);
      box(0,0,64,4,cream);box(0,4,64,8,amber);box(0,12,64,7,ink);
      box(0,22,64,34,main);box(0,22,64,6,hi);
      box(0,56,64,8,dark);
      for(let x=4;x<64;x+=16){box(x,34,7,14,shade);box(x+2,35,3,6,bolt);}
      for(let i=0;i<3;i++)box(52+i*3,10-i*3,3,4,dark);
    } else if(part==='rail'){
      box(0,0,64,64,ink);
      for(let y=0;y<64;y+=16){box(0,y,64,14,shade);box(0,y,64,1,hi);}
      for(let y=4;y<64;y+=10) {
        box(14,y,36,6,dark);box(16,y,32,4,'#da7026');
        box(16,y,32,2,amber);box(18,y,28,1,cream);
      }
      for(let x of [10,45]){
        box(x-1,0,10,64,dark);box(x,0,7,64,'#e66e23');box(x+1,0,4,64,'#ffb529');box(x+1,0,2,64,cream);
        for(let y=5;y<64;y+=20){box(x+1,y,5,3,dark);box(x+2,y,3,2,bolt);}
      }
      for(let k=0;k<4;k++){box(3-k,42+k*2,k*2+2,2,amber);box(59-k,42+k*2,k*2+2,2,amber);}
    }else if(part==='beam'){
      box(0,0,64,64,ink);
      for(let y=4;y<64;y+=10){box(0,y,64,7,shade);box(0,y,64,2,main);}
      for(let i=0;i<29;i++){
        const x=i*2,y=52-i*1.55|0;
        box(x,y,9,10,dark);box(x,y,6,7,main);box(x,y,6,2,hi);
        box(x,58-y,8,8,ink);box(x,58-y,6,5,main);box(x,58-y,6,1,hi);
      }
      for(let y of [0,54]){box(0,y,64,10,dark);box(0,y+1,64,5,main);box(0,y+1,64,1,hi);}
      for(let x of [0,57]) {box(x,0,7,64,ink);box(x,0,5,64,main);box(x,0,1,64,hi);}
      box(0,0,64,3,amber);
      for(let x=1;x<64;x+=12)box(x,0,5,3,dark);
    } else {
      box(0,0,64,64,main);
      for(let y of [0,32]) {
        box(0,y,64,3,hi);box(0,y+3,64,4,shade);
        for(let x of [3,34]) {
          box(x,y+8,27,22,shade);box(x+1,y+7,25,21,dark);
          box(x+3,y+9,21,16,'#376b98');box(x+3,y+9,21,8,'#62accc');
          for(let i=0;i<5;i++)box(x+9-i*2,y+10+i*2,5,2,'#a5e5ee');
          box(x+12,y+8,3,19,ink);box(x+2,y+18,23,2,ink);box(x,y+27,27,2,hi);
        }
      }
      box(0,0,64,2,cream);box(0,3,64,1,shade);
    }
    return pixelsOf(el);
  }
  function assets(m) {
    if (pack[m.id]) return pack[m.id];
    const walls = [], heights = [], caps=[];
    // 预览、实战或同主题靶场可能按不同顺序首次打开，贴图表取完整主题。
    const source=window.Maps&&Maps[m.id]||m;
    for (const line of source.grid) for (const k of line) {
      if (!k || walls[k]) continue;
      walls[k] = pixelsOf(Textures.get(m.id, k));
      heights[k] = Textures.height(m.id, k);
      const surface=Textures.cap&&Textures.cap(m.id,k);
      if(surface)caps[k]=pixelsOf(surface);
    }
    const upper=Textures.upperFloor&&Textures.upperFloor(m.id);
    return (pack[m.id] = {walls,heights,caps,upper:upper&&pixelsOf(upper),
      base:structure(m,'base'),beam:structure(m,'beam'),step:structure(m,'step'),rail:structure(m,'rail'),
      floor: pixelsOf(Textures.floor(m.id)), sky: pixelsOf(Textures.sky(m.id))});
  }
  function surface(canvas, width, height) {
    c = canvas.getContext('2d', {alpha: false});
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width; canvas.height = height;
    }
    if (!frame || W !== width || H !== height) {
      W = width; H = height; mid = W / 2;
      frame = c.createImageData(W, H);
      pixels = new Uint32Array(frame.data.buffer);
      depth = new Float32Array(W);
      zbuf=new Float32Array(W*H);land=new Float32Array(W*H);
      cols = new Int16Array(W);skyline=new Int16Array(W);
      groundDepth=new Float64Array(H);groundFog=new Uint8Array(H);
    }
    c.imageSmoothingEnabled = false;
  }

  // Packed ABGR. Each pair of channels can be blended without floats or allocations.
  function tint(a, b, n) {
    return (0xff000000 | ((((a & 0xff00ff) * (256 - n) + (b & 0xff00ff) * n) >>> 8) & 0xff00ff) |
      ((((a & 0xff00) * (256 - n) + (b & 0xff00) * n) >>> 8) & 0xff00));
  }
  // 以每列的可见高度为界，从近到远同时填墙、台阶竖面、地板和墙顶。
  // 深度随屏幕 y 单调递减，可用二分法裁出被桌子、桥头等局部遮住的精灵。
  // 樱风学校按教室顶高铺设灯带。星环大楼的采光天井通到三层，楼梯上方保持净空。
  function overhead(m) {
    const school=m.id==='school';
    if(!school&&m.id!=='tower')return;
    const roof=school?3.14:4.85;
    const z0=school?1.64:roof;
    for(let y=0;y<Math.min(H,horizon);y++){
      const factor=focal/(horizon-y);
      const range=(roof-eye)*factor,lower=(z0-eye)*factor;
      const side=range/focal,sx=-dy*side,sy=dx*side;
      let ax=tx+range*dx+(.5-mid)*sx,ay=ty+range*dy+(.5-mid)*sy;
      for(let x=0,i=y*W;x<W;x++,i++,ax+=sx,ay+=sy) {
        if(y>=skyline[x])continue;
        let u=ax,v=ay,d=range;
        if(school){
          const low=lower>0&&tx+(u-tx)*lower/range>=0&&tx+(u-tx)*lower/range<14&&
            ty+(v-ty)*lower/range>=9&&ty+(v-ty)*lower/range<24;
          if(low){u=tx+(u-tx)*lower/range;v=ty+(v-ty)*lower/range;d=lower;}
          else if(!((u<22&&(v<9||v>=24))||(u>=29&&(v<10||v>=23))))continue;
        }
        if(d<.05||d>48||u<0||v<0||u>=m.w||v>=m.h)continue;
        const a=(u*32)&31,b=(v*32)&31;
        const ix=Math.floor(u),iy=Math.floor(v);
        if(!school&&v>11&&v<28&&u>3&&u<28){
          const rim=(ix%3===0&&a<5)||(iy%3===0&&b<5);
          const brace=a<2||b<2,glint=(a+b)%32<4;
          const glass=tint(pixels[i],0xffecc266,glint?150:69);
          pixels[i]=rim?(a===1||b===1?0xffdebd8f:0xff57341e):brace?0xff9f6e45:glass;
        }else{
          const long=ix%3===0,short=iy%4===0;
          const rail=long&&a<4||short&&b<3;
          let color=rail?(school?0xff9376ae:0xff5c3b23):
            a<1||b<1?(school?0xffb39ccb:0xff765342):
            school?((ix+iy)%2?0xffe1edfe:0xffd4e4fa):((ix+iy)%2?0xff966851:0xff885d46);
          if(ix%3===1&&iy%4===2&&a>=4&&a<=27&&b>=10&&b<=21){
            color=a<=5||a>=26||b<=11||b>=20?0xff664831:
              b===15||b===16?0xffdfb296:school?0xffddffff:0xfffffff4;
          }else if(rail&&(a===3||b===2)) color=school?0xffcbf7ff:0xfff6d287;
          pixels[i]=tint(color,0xffdddadc,Math.min(125,d*5|0));
        }
      }
    }
  }
  // 平地在同一屏幕行的深度、雾量相同。每帧只做一次除法，阴影仅需检查脚下格的三个相邻格。
  function groundStrip(floor,grid,u,v,x,rx,ry,start,top) {
    const north=grid[v-1],nw=north&&north[u-1],n=north&&north[u],west=grid[v][u-1];
    const shaded=nw||n||west;
    for(let y=start,i=y*W+x;y<top;y++,i+=W){
      const d=groundDepth[y],fx=tx+d*rx,fy=ty+d*ry;
      let color=floor[(((fy*64)&63)<<6)+((fx*64)&63)];
      if(shaded&&(fy-.33<v?(fx-.54<u?nw:n):(fx-.54<u&&west)))color=tint(color,0xff673318,80);
      pixels[i]=tint(color,0xffffe1bf,groundFog[y]);
      zbuf[i]=d;land[i]=0;
    }
  }
  // 护栏只标记确实走不过去的高差。按射线保存可见栏杆，天空铺完后从远到近上色。
  // 双横梁间透空，不改写地面深度，也不让栏杆变成子弹掩体。
  const railCuts=[];
  function drawRails() {
    for(let n=railCuts.length-5;n>=0;n-=5){
      const x=railCuts[n],d=railCuts[n+1],height=railCuts[n+2];
      const u=railCuts[n+3],v=railCuts[n+4];
      // 贴住护栏时保留上下两根横梁在视野边缘，避免镜头越过模型后又出现空气墙。
      const scale=focal/Math.max(.34*focal/H,d),floor=horizon+(eye-height)*scale;
      const post=u<.036 || u>.964, bolt=u<.015 || u>.985;
      const light=v?0xffc88643:0xff976334,shade=0xff523421;
      const fog=Math.min(165,Math.max(0,d-1)*5|0);
      const top=Math.round(floor-scale*.408),thick=Math.max(1,Math.round(scale*.047));
      const center=Math.round(floor-scale*.148),low=Math.round(floor-scale*.039);
      const first=Math.max(0,top-(post?Math.max(1,scale*.025|0):0));
      const end=Math.min(H,Math.ceil(floor));
      for(let y=first,i=y*W+x;y<end;y++,i+=W){
        if(zbuf[i]+.008<d)continue;
        let color;
        if(y<top)color=light;
        else if(y<top+thick){
          const f=(y-top)/thick;
          color=f<.2&&thick>2?0xffb4f5ff:f>.72?0xff2269b4:0xff40c1ff;
        }else if(y===top+thick)color=shade;
        else if(post)color=bolt&&y<top+thick*1.7?0xffe1fbff:
          u>.982||u<.013?light:shade;
        else if(y>=center && y<center+Math.max(1,thick*.62))
          color=y===center&&thick>1?0xffe7cf98:shade;
        else if(y>=low && thick>=2)
          color=y===low?light:shade;
        else continue;
        const mix=tint(color,0xffffe4c4,fog);
        pixels[i]=d<.24?tint(pixels[i],mix,Math.round(74+730*d)):mix;
        land[i]=-1;
      }
    }
  }
  function castWorld(m,p,set,mode) {
    const wide=Math.atan(mid/focal)*640/Math.PI;
    const center=(p.a/Math.PI+4)*640;
    const ratio=Math.min(160/Math.max(1,horizon),306/focal);
    const A=m.sites[0],B=m.sites[1],bomb=mode==='bomb';
    for(let x=0;x<W;x++)cols[x]=(Math.floor(center+(x-mid)*wide/mid)%640+640)%640;
    const flat=eye*focal;
    for(let y=Math.max(0,horizon+1);y<H;y++){
      const d=flat/(y-horizon);
      groundDepth[y]=d;groundFog[y]=Math.min(160,d*4|0);
    }
    zbuf.fill(120);land.fill(-1);railCuts.length=0;
    let maxSky=0;
    for(let x=0;x<W;x++){
      const lateral=(x-mid+.5)/focal,rx=dx-lateral*dy,ry=dy+lateral*dx;
      let u=Math.floor(p.x),v=Math.floor(p.y);
      const sx=rx>0?1:-1,sy=ry>0?1:-1;
      const ix=1/Math.abs(rx||1e-10),iy=1/Math.abs(ry||1e-10);
      let nx=(rx>0?u+1-p.x:p.x-u)*ix,ny=(ry>0?v+1-p.y:p.y-v)*iy;
      let top=H,near=0,face=false,priorZ=0,priorType=0,priorTile=1,middle=false;
      for(let n=0;n<2*(m.w+m.h);n++){
        if(!m.grid[v]||u<0||u>=m.w||!top)break;
        const tile=m.grid[v][u];
        let type=m.terrain?m.terrain[v][u]:0;
        const k=type===1&&m.steps&&m.elev?m.steps[v][u]:0;
        let ground=m.elev?m.elev[v][u]:0;
        const edge=nx<ny?nx:ny;
        let far=edge;
        if(k){
          const half=Math.abs(k)===1?(rx?nx-ix*.5:Infinity):(ry?ny-iy*.5:Infinity);
          if(half>near+1e-9&&half<edge-1e-9)far=half;
          const t=(near+far)*.5;
          ground=Sim.stairHeight(ground,k,p.x+t*rx-u,p.y+t*ry-v);
          if(ground%1.5===0)type=ground?4:0;
        }
        if(!middle && !tile && !priorTile && (Math.abs(ground-priorZ)>.36 || k || priorType===1) &&
           near>0 && near<32){
          const a=u-(face?sx:0),b=v-(face?0:sy);
          if(!Sim.canStep(m,u,v,a,b)){
            const hit=face?p.y+near*ry:p.x+near*rx;
            let high=Math.max(ground,priorZ);
            if((ground>priorZ?type:priorType)===1){
              const t=near+(ground>priorZ?1:-1)*.00001;
              high=Sim.foot(m,{x:p.x+t*rx,y:p.y+t*ry});
            }
            railCuts.push(x,near,high,hit-Math.floor(hit),face?1:0);
          }
        }
        const h=tile?ground+set.heights[tile]:ground;
        const fall=(eye-h)*focal;
        const sideStart=near>0?Math.max(0,Math.ceil(horizon+fall/near)):H;
        if(sideStart<top){
          const wallH=tile?set.heights[tile]:0;
          const baseY=horizon+(eye-ground)*focal/near;
          const scale=focal/near;
          const wallTop=horizon+fall/near;
          const span=ground-priorZ,ladder=priorType===2&&span>.36;
          const stair=span<=.36&&(type===1||priorType===1);
          const lower=ladder?set.rail:stair?set.step:type===3?set.beam:set.base;
          const wall=set.walls[tile],hit=face?p.y+near*ry:p.x+near*rx;
          let col=(hit*64)&63;
          if(face?rx<0:ry>0)col=63-col;
          const fog=Math.min(178,Math.max(0,near-1.5)*4.6|0);
          const shade=face?(sx>0?0:31):(sy>0?51:19);
          const sideRate=64/(scale*Math.max(.01,span)),rate=64/(scale*(wallH||1));
          for(let y=sideStart,i=y*W+x;y<top;y++,i+=W){
            const upper=tile&&y<baseY;
            const j=upper?(y-wallTop)*rate:(y-baseY)*sideRate;
            const tex=upper?wall:lower;
            const rgb=tex[(clamp(j|0,0,63)<<6)+col];
            pixels[i]=tint(shade?tint(rgb,0xff642111,shade):rgb,0xffffe4c4,fog);
            zbuf[i]=near;
          }
          top=sideStart;
        }
        if(!top)break;
        if(fall>0){
          const start=Math.max(0,Math.ceil(horizon+fall/far));
          const floor=tile&&set.caps[tile]||ground>=1.5&&set.upper||set.floor;
          if(!bomb&&!tile&&!type&&ground===0){
            if(start<top)groundStrip(floor,m.grid,u,v,x,rx,ry,start,top);
          }else for(let y=start,i=y*W+x;y<top;y++,i+=W){
            const d=fall/(y-horizon),fx=p.x+d*rx,fy=p.y+d*ry;
            const a=(fx*64)&63,b=(fy*64)&63;
            let rgb=floor[(b<<6)+a];
            if(tile) {
              if(!set.caps[tile])rgb=tint(rgb,0xff775038,85);
              if(a<2||b<2||a>61||b>61)rgb=tint(rgb,0xff442515,92);
            }else{
              if(type===3){
                const horizontal=(m.terrain[v][u-1]===3&&m.terrain[v][u+1]===3);
                const edge=horizontal?b:a,along=horizontal?a:b;
                rgb=tint(rgb,0xff8a5a38,73);
                if((along&15)<2)rgb=0xff684528;
                if((edge<4||edge>59)&&((along>>3)&1))rgb=0xff56d6ff;
                if((along&15)===5&&(edge===8||edge===55))rgb=0xffe2f8ff;
              }else if(type===1){
                rgb=tint(rgb,0xffbaa378,64);
                // 半格踏面按朝向描出迎面防滑条，侧边不画成横向台阶。
                const along=Math.abs(k)===1?a:b;
                const nose=k<0?31-(along&31):along&31;
                if(nose<3)rgb=0xff47beff;
                else if(nose<5)rgb=0xff5b341b;
              }else if(type===2){
                if(a<4||a>59||b<4||b>59)rgb=((a+b)&8)?0xff47d3ff:0xff503218;
              }else{
                const row=m.grid[Math.floor(fy-.33)];
                if(row&&row[Math.floor(fx-.54)])rgb=tint(rgb,0xff673318,80);
                if(ground>.3&&(a<2||b<2))rgb=tint(rgb,0xff543117,53);
              }
              if(ground>.36&&type!==1){
                const drop=(a<5&&m.elev[v][u-1]<ground-.36)||(a>58&&m.elev[v][u+1]<ground-.36)||
                  (b<5&&m.elev[v-1]&&m.elev[v-1][u]<ground-.36)||(b>58&&m.elev[v+1]&&m.elev[v+1][u]<ground-.36);
                if(drop)rgb=((a+b)&8)?0xff63cdff:0xff523020;
              }
              if(bomb){
                const da=Math.max(Math.abs(fx-A.x),Math.abs(fy-A.y));
                const db=Math.max(Math.abs(fx-B.x),Math.abs(fy-B.y));
                const r=Math.min(da,db);
                if(r<1.45)rgb=tint(rgb,da<db?0xff3369ff:0xff41ddff,r>1.36?232:46);
              }
              land[i]=ground;
            }
            pixels[i]=tint(rgb,0xffffe1bf,Math.min(160,d*4|0));
            zbuf[i]=d;
          }
          top=Math.min(top,start);
        }
        if(near>44)break;
        near=far;priorZ=ground;priorType=type;priorTile=tile;
        middle=far<edge;
        if(middle){face=Math.abs(k)===1;continue;}
        face=nx<ny;
        if(face){u+=sx;nx+=ix;}else{v+=sy;ny+=iy;}
      }
      depth[x]=zbuf[clamp(horizon,0,H-1)*W+x];
      skyline[x]=top;
      if(top>maxSky)maxSky=top;
    }
    // 只给实际露出的部分画天空、教室灯和采光顶。
    for(let y=0;y<maxSky;y++){
      const off=clamp(159-Math.floor((horizon-y)*ratio),0,159)*640;
      for(let x=0,i=y*W;x<W;x++,i++)if(y<skyline[x])pixels[i]=set.sky[off+cols[x]];
    }
    if(maxSky)overhead(m);
    if(railCuts.length)drawRails();
  }
  function depthAt(x,y) {
    return x<0||x>=W?0:zbuf[clamp(Math.round(y),0,H-1)*W+(x|0)];
  }
  function cutAt(x,d,prior) {
    // 相邻列大多落在同一格地面或墙面。边界相同时无需再做整列二分。
    if(prior>=0){
      const k=prior*W+x;
      if((!prior||zbuf[k-W]+.012>=d)&&(prior===H||zbuf[k]+.012<d))return prior;
    }
    let lo=0,hi=H;
    while(lo<hi){
      const y=(lo+hi)>>1;
      if(zbuf[y*W+x]+.012>=d)lo=y+1;
      else hi=y;
    }
    return lo;
  }
  // 合并相邻等高的可见列，角色头顶标记不会隔墙显示。
  function maskDepth(left,right,d,minimum) {
    if(minimum>=H||left>=right)return false;
    let begin=-1,last=-1,visible=false;
    for(let x=left;x<=right;x++) {
      const h=x===right?0:cutAt(x,d,last);
      if(h===last)continue;
      if(last>minimum){
        if(!visible){c.save();c.beginPath();visible=true;}
        c.rect(begin,0,x-begin,last);
      }
      begin=x;last=h;
    }
    if(visible)c.clip();
    return visible;
  }

  // 光幕一格高，低于或等于所有墙面。按与墙体相同的相机射线检查遮挡。
  const field = document.createElement('canvas'), fieldCtx = field.getContext('2d');
  const gateTile = new Uint32Array(64 * 64);
  let gateImage, gatePixels, gateStep = -1;
  function hasGates(s) {
    return s.mode === 'bomb' && s.phase === 'buy' && s.barriers && s.barriers.length === 2;
  }
  function updateGateTile(time) {
    const tick = Math.floor(time * 16);
    if (tick === gateStep) return;
    gateStep = tick;
    for (let y=0; y<64; y++) for (let x=0; x<64; x++) {
      const edge = Math.min(y,63-y), col = Math.abs(32-x);
      const line = (y + tick * 2) & 63;
      // 青色玻璃、细网、双箭头和向上扫描的光带，颜色使用 ABGR 排列。
      let rgb = 0x83cd7700;
      if (!(x%16) || !(y%16)) rgb = 0xb0ffde10;
      if (!(x%32) && !(y%16)) rgb = 0xcffffef1;
      if (line < 5) rgb = line < 2 ? 0xb9fff089 : 0x99ffe70f;
      const chevron = y - (col >> 1) + ((tick >> 1) & 3);
      if (col<=12 && ((chevron>=21 && chevron<=26) || (chevron>=31 && chevron<=36))) {
        rgb = (chevron%10) === 6 ? 0xe0ac6700 : 0xcafffec2;
      }
      if (edge < 8) rgb = ((199-edge*18)<<24) | 0xffdc21;
      if (edge < 2) rgb = 0xf3ffffcd;
      if (edge===3 && ((x+tick)%16)<10) rgb = 0xfbb36008;
      if (x===0 || x===63) rgb = 0xacfbe617;
      gateTile[y*64+x]=rgb;
    }
  }
  function gates(s) {
    if (!gateImage || field.width!==W || field.height!==H) {
      field.width=W; field.height=H;
      gateImage=fieldCtx.createImageData(W,H);
      gatePixels=new Uint32Array(gateImage.data.buffer);
    }
    updateGateTile(s.time);
    // 两道透光平面分别合成，透过第一道仍可看到另一道未被建筑挡住的区域。
    const [a,b]=s.barriers;
    const front=Math.abs(a-tx)<Math.abs(b-tx);
    drawGate(s.map,front?b:a);
    drawGate(s.map,front?a:b);
  }
  function drawGate(m,cut) {
    let visible=false,painted=false;
    for (let x=0; x<W; x++) {
      const lateral=(x-mid+.5)/focal;
      const rx=dx-lateral*dy;
      if (Math.abs(rx)<1e-6) continue;
      const d=(cut-tx)/rx;
      if (d<=.001) continue;
      const hit=ty+d*(dy+lateral*dx);
      // 跳过恰在实墙边缘或穿过箱子的幕段，防止斜视时出现亮边。
      const row=m.grid[Math.floor(hit)];
      if (!row || row[cut-1] || row[cut]) continue;
      if (!visible) {gatePixels.fill(0);visible=true;}
      const scale=focal/d, top=horizon-(1+Sim.groundAt(m,cut,hit)-eye)*scale;
      const start=Math.max(0,Math.floor(top)), stop=Math.min(H,Math.ceil(top+scale));
      const u=(Math.floor(hit*64)+24)&63, stride=64/scale;
      for (let y=start,j=y*W+x; y<stop; y++,j+=W) {
        const v=clamp(Math.floor((y-top)*stride),0,63);
        if(zbuf[j]>d){gatePixels[j]=gateTile[(v<<6)+u];painted=true;}
      }
    }
    if (painted) {
      fieldCtx.putImageData(gateImage,0,0);
      c.drawImage(field,0,0);
    }
  }
  function project(x,y,z) {
    return projectZ(x,y,z+Sim.groundAt(world,x,y));
  }
  function projectZ(x, y, z) {
    const a = x - tx, b = y - ty, d = a * dx + b * dy;
    if (d < .09) return null;
    const scale = focal / d;
    return {x: Math.round(mid + (b * dx - a * dy) * scale), y: Math.round(horizon + (eye - z) * scale), d: d, scale: scale};
  }
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.floor(x), Math.floor(y), Math.round(w), Math.round(h));
  }
  function star(x, y, size, draw=rect) {
    const n = Math.max(1, Math.round(size));
    draw(x - n, y - n, n * 2, n * 2,'#ff9a2b');
    draw(x - n * 1.6, y - n / 2, n * 3, n, '#ffdb46');
    draw(x - n / 2, y - n * 1.6, n, n * 3, '#ffed78');
    draw(x - n / 2, y - n / 2, n, n, '#fff');
  }
  // 三类状态分别占用左身、脚下和右肩。沿用角色被墙遮挡后的裁剪区。
  function paintStatus(a,left,top,side,time,rect) {
    const u=clamp(Math.floor(side/36),1,4), tick=Math.floor(time*14)+(a.id||0);
    if (a.burn>0) {
      for (let i=0;i<4;i++) {
        const f=(tick+i*5)%13, x=left+side*(.12+(i%3)*.078);
        const y=top+side*(.86-f*.034), n=f>7 ? u : u*2;
        rect(x-n-u,y-n,n*2+u,n*2,'#bb3821');
        rect(x-n,y-n*2,n*2,n*3,'#ff6726');
        rect(x-n/2,y-n,n,n*2,'#ffef60');
        if (f<7) rect(x,y-n*3,n,n,'#ff8433');
      }
    }
    if (a.slow>0) {
      for(let i=0;i<3;i++) {
        const x=left+side*(.36+i*.16), y=top+side*.91;
        const h=(4+(tick+i*4)%4)*u;
        rect(x-2*u,y-h,4*u,h+u,'#1252a1');
        rect(x-u,y-h-u,2*u,h+u,'#43e5ff');
        rect(x-u,y-h-2*u,u,h*.65,'#e0ffff');
        rect(x-2*u,y-u,4*u,u,'#2377eb');
      }
      rect(left+side*.32,top+side*.92,side*.42,u,'#65f8ff');
    }
    if (a.poison>0) {
      for(let i=0;i<3;i++) {
        const t=(tick+i*5)%16, x=left+side*(.8+(i%2)*.09), y=top+side*(.65-t*.037);
        const n=t>10 ? u : 2*u;
        rect(x-u,y-n-u,2*u,n*2+2*u,'#572392');
        rect(x-n-u,y-u,n*2+2*u,2*u,'#572392');
        rect(x-n,y-n,n*2,n*2,'#793fbc');
        rect(x-u,y-n,2*u,n*2,'#94e63c');
        rect(x-n,y-u,n*2,2*u,'#b3ff57');
        rect(x-u,y-u,u,u,'#ffffff');
      }
    }
  }
  // 多人同时中毒、着火、冰冻时，复用同一套像素帧，仍按每人的状态和计时分别显示。
  // 20 帧爆炸和 13 / 4 / 16 帧异常状态共用一张 768 × 480 图集，按需创建一次。
  let effectSheet=null,denseField=false;
  function bakeSheet(){
    const sheet=document.createElement('canvas');
    sheet.width=768;sheet.height=480;
    const brush=sheet.getContext('2d');
    function tile(x,y,w,h,color){
      brush.fillStyle=color;
      brush.fillRect(Math.floor(x),Math.floor(y),Math.round(w),Math.round(h));
    }
    for(let i=0;i<20;i++){
      const t=i/20;
      paintBlast({x:i%8*96+48,y:Math.floor(i/8)*96+48},t,40,Math.ceil(2.56*(1-t)),tile);
    }
    for(let i=0;i<33;i++){
      const a={id:i<13?i:i<17?i-13:i-17,burn:i<13,slow:i>=13&&i<17,poison:i>=17};
      paintStatus(a,i%12*64+8,296+Math.floor(i/12)*64,48,0,tile);
    }
    return sheet;
  }
  function statusFX(a,left,top,side,time) {
    if(!denseField||side<24||side>180)return paintStatus(a,left,top,side,time,rect);
    if(!effectSheet)effectSheet=bakeSheet();
    const t=Math.floor(time*14)+(a.id||0),pad=Math.round(side/6),w=side+2*pad;
    if(a.burn>0)statusFrame(t%13,left-pad,top-pad,w);
    if(a.slow>0)statusFrame(13+t%4,left-pad,top-pad,w);
    if(a.poison>0)statusFrame(17+t%16,left-pad,top-pad,w);
  }
  function statusFrame(i,x,y,w) {
    c.drawImage(effectSheet,i%12*64,288+Math.floor(i/12)*64,64,64,x,y,w,w);
  }
  function eliteBadge(ctx,x,y,r) {
    x=Math.round(x);y=Math.round(y);
    for(let i=-r;i<=r;i++) {
      const n=r-Math.abs(i);
      ctx.fillStyle='#291833';ctx.fillRect(x-n-1,y+i,2*n+3,1);
      if(n>0) {
        ctx.fillStyle=i>0?'#ff9a1b':'#ffe346';
        ctx.fillRect(x-n+1,y+i,2*n-1,1);
      }
    }
    ctx.fillStyle='#fffdec';ctx.fillRect(x-1,y-2,3,4);
    ctx.fillRect(x-2,y-1,5,2);
  }
  function healCross(x,y,u,color) {
    const h=2*u;
    rect(x-u-1,y-h-u-1,h+2,h*3+2,'#0b523e');
    rect(x-h-u-1,y-u-1,h*3+2,h+2,'#0b523e');
    rect(x-u,y-h-u,h,h*3,color);rect(x-h-u,y-u,h*3,h,color);
    rect(x-u,y-u,h,h,'#f7ffe7');
  }
  function healFX(a,v,top,side) {
    const t=clamp(1-a.healFx/.6,0,1), u=clamp(Math.round(side/35),1,3);
    const casting=a.healTarget!=null;
    const x=side*(.3-.1*t), y=top+side*(.46-.44*t);
    healCross(v.x-x,y,u,casting?'#00ffd0':'#78ff75');
    healCross(v.x+x,y-side*.19,Math.max(1,u-1),'#88ffb0');
    const offset=a.kind==='elite'||a.charge>0 ? .29*side : 0;
    healCross(v.x+offset,Math.max(5,top-10-side*.18*t),u,casting?'#00ffd0':'#78ff75');
  }
  const warning={
    flamer:['#ff710e','#ffe453'],toxic:['#a24cfa','#bdff32'],frost:['#218cfd','#7cffff']
  };
  function elementFX(a,v,y,top,side,time) {
    const [base,shine]=warning[a.kind];
    const x=v.x-side*.31, cy=top+side*.73;
    const power=clamp(1-a.charge/Sim.enemies[a.kind].windup,0,1);
    const u=clamp(Math.floor(side/33),1,4), n=u*(a.shot>0?4:1+1.4*power);
    // 蓄力时向枪口收拢，开火时散开。颜色与敌人及玩家状态栏相呼应。
    const radius=clamp(side*.18,5,22)*(a.shot>0?1.2:1-power*.68);
    for(let i=0;i<6;i++) {
      const angle=time*6+i*tau/6;
      rect(x+Math.cos(angle)*radius-u,cy+Math.sin(angle)*radius-u,u*2,u*2,i%2?base:shine);
    }
    rect(x-n*2,cy-n,n*4,n*2,base);rect(x-n,cy-n*2,n*2,n*4,base);
    rect(x-n,cy-n,n*2,n*2,shine);rect(x-u,cy-u,u*2,u*2,'#ffffff');
    if(a.charge<=0) return;
    const h=Math.max(2,Math.floor(y-17));
    rect(v.x-6,h,13,14,'#151c31');
    rect(v.x-5,h+1,11,12,power>.7 && Math.floor(time*15)%2?shine:base);
    rect(v.x-1,h+2,3,6,'#14182b');rect(v.x-1,h+9,3,2,'#14182b');
    rect(v.x-6,h+12,Math.round(13*power),2,shine);
  }
  // 疾行兵的近身挥击只画刀痕。与枪兵共用同一层墙体裁剪。
  function bladeRush(a,v,top,side,dir) {
    if(dir===4) return;
    const progress=clamp(1-a.shot/.16,0,1), sign=dir>4?-1:1;
    const r=clamp(side*.33,5,98), x=v.x+sign*(dir?r*.36:0);
    const y=top+side*.64+r*(progress-.5)*.66;
    const u=clamp(Math.round(side/60),1,5);
    for(let i=-20;i<=20;i++) {
      const f=i/20, w=u*(1-f*f);
      const px=x+sign*r*f,py=y+r*(.23*f*f-.47*f);
      rect(px,py-w,r*.061+1,w*4+1,'#128eaa');
      rect(px,py-w,r*.061+1,w*2+1,'#ecffff');
      if(i>-14 && i<16) rect(px,py+u*4,r*.061+1,w+1,'#38ffff');
    }
  }
  function fuseWarning(a,v,top,side) {
    const t=clamp(a.charge/Sim.enemies.bomber.windup,0,1);
    // 由蓄力进度驱动，时停时引信、亮度、警示条均停在原位。
    const pulse=Math.sin(t*5*Math.PI)>.28, color=t>.68?'#ff293b':'#ff6135';
    const light=pulse?'#fff5a2':'#ffb932';
    const x=v.x, r=clamp(Math.round(side*.115),6,11);
    const y=clamp(top-2*r-15,H*.16,H-2*r-8);
    const w=clamp(Math.round(side*.54),16,54);
    const midY=top+side*.74,range=clamp(side*(.44-.18*t),7,105);
    for(let i=0;i<12;i++) {
      const a=i*tau/12+t*2,u=clamp(Math.floor(side/42),1,4);
      const px=x+Math.cos(a)*range,py=midY+Math.sin(a)*range*.63;
      rect(px-u,py-u,2*u+1,2*u+1,color);rect(px,py,u+1,u+1,light);
    }
    // 深色轮廓的三角叹号与持续填充的条形双重提示，贴脸时也固定在可见区。
    for(let i=0;i<r*2;i++) {
      const n=Math.round(i*.55);
      rect(x-n-2,y+i-2,2*n+5,5,'#31142c');
    }
    for(let i=0;i<r*2;i++) {
      const n=Math.round(i*.55);
      rect(x-n,y+i,2*n+1,1,i+3<r*2?light:color);
    }
    rect(x-1,y+3,3,r-1,'#351636');rect(x-1,y+r+3,3,2,'#351636');
    rect(x-w/2-2,y+2*r+2,w+4,6,'#31142c');
    rect(x-w/2,y+2*r+3,w,3,'#6b2939');rect(x-w/2,y+2*r+3,w*t,3,color);
    rect(x-w/2,y+2*r+3,w*t,1,light);
    for(const k of [-1,1]) {
      const px=x+k*(w*.5+4);
      rect(px-1,y+r-3,3,8,color);rect(px-1,y+r-5,3,3,light);
    }
  }
  function direction(a, viewer) {
    const bearing = Math.atan2(viewer.y - a.y,viewer.x - a.x);
    return (Math.round((bearing - a.a) * 4 / Math.PI) + 8) & 7;
  }
  function pressure(a,v,top,side) {
    const u=clamp(Math.floor(side/42),1,2);
    const x=Math.round(v.x-side*.33);
    const y=Math.max(4,Math.round(top+side*.15+(1-a.suppression/.36)*4));
    for(let j=0;j<(a.stacks||1);j++) {
      const r=y+j*4*u;
      for(let i=-3;i<=3;i++) {
        const py=r-Math.abs(i)*u;
        rect(x+i*u-1,py-1,u+2,2*u+2,'#12213b');
      }
      for(let i=-3;i<=3;i++) rect(x+i*u,r-Math.abs(i)*u,u,2*u,j===2?'#ff7c37':'#ffe558');
    }
  }
  // 粒子相位完全来自模拟时钟，暂停、重绘和降低画质不改变抽签或命中序列。
  function glintLine(x,y,u,v,width,col) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))/width));
    for(let j=0;j<=n;j++)rect(x+(u-x)*j/n,y+(v-y)*j/n,width,width,col);
  }
  function guardBadge(x,y,u) {
    for(let j=0;j<8;j++){
      const half=j<1?3:j<5?4:8-j;
      rect(x-half*u,y+j*u,2*half*u,u,'#102554');
      if(j&&j<7)rect(x-(half-1)*u,y+j*u,2*(half-1)*u,u,j<3?'#edffff':'#3cddff');
    }
    rect(x-u,y+2*u,u,3*u,'#167dbe');
  }
  function mutationFX(a,v,top,side,time) {
    const guard=a.mutation.id==='guard',u=clamp(Math.round(side/38),1,5);
    const flat=still&&still.matches,t=flat?.4:time;
    const x=v.x,y=top+side*.52;
    if(guard) {
      // 透明棱面贴着身体。外圈独立于血条，受到伤害时亮起一层冰白反光。
      const radius=side*.475,dy=side*.31;
      for(const sign of [-1,1]){
        const edge=x+sign*radius;
        const a0=x+sign*radius*.32;
        for(const line of [0,1]){
          const ix=sign*(line?u:0),n=line?u:u*2;
          const c=line?'#dfffff':a.flash>0?'#b1ffff':'#139bfc';
          glintLine(a0-ix,y-radius,edge-ix,y-dy,n,c);
          rect(edge-ix,y-dy,n,dy*2,c);
          glintLine(edge-ix,y+dy,a0-ix,y+radius,n,c);
        }
        const center=x+sign*side*.32;
        glintLine(center,y-side*.15,edge,y-side*.26,u,'#71fbffce');
        glintLine(center,y+side*.15,edge,y+side*.26,u,'#71fbffce');
        rect(center,y-side*.15,u,side*.3,'#c2ffffce');
        rect(Math.min(edge,center),y-side*.14,side*.155,side*.28,'#23dfff51');
      }
      rect(x-radius*.32,y-radius,2*radius*.32,u*2,'#abffff');
      rect(x-radius*.32,y+radius,2*radius*.32,u*2,'#23caff');
      guardBadge(x+side*.285,top+side*.13,u);
    }else{
      // 两侧向上的金色尾迹在静止、迎面冲刺和背向奔跑时都可辨识。
      for(const sign of [-1,1]){
        for(let k=0;k<3;k++){
          const f=(t*2.1+k/3)%1,px=x+sign*side*(.23+.075*k);
          const py=top+side*(.42+.43*f);
          glintLine(px,py,px+sign*.085*side,py+.14*side,u*2,'#ff7126be');
          glintLine(px,py,px+sign*.065*side,py+.105*side,u,'#fff57d');
        }
        for(let k=0;k<2;k++){
          const px=x+side*.34*sign,py=top+side*(.19+.13*k);
          for(const d of [-1,1]){
            glintLine(px,py,px+side*.085*d,py+side*.09,u*2,'#d64a19');
            glintLine(px,py,px+side*.085*d,py+side*.09,u,'#fff684');
          }
        }
      }
    }
    for(let j=0;j<6;j++) {
      const f=(t*(guard?1:2.25)+a.id*.43+j*.161)%1;
      rect(x+(j%2?1:-1)*side*(.27+.14*f),top+side*(guard?.86-f*.63:.52+f*.46),
        u*2,u*2,guard?'#c7ffff':'#ffe14c');
    }
  }
  function mutationEdges(s) {
    const a=s.player,m=a.mutation;
    if(!m || m.until-s.time<=1e-8)return;
    const guard=m.id==='guard', flat=still&&still.matches;
    const u=Math.max(1,Math.round(H/155)),t=flat?.32:s.time;
    c.save();
    for(const sign of [-1,1]){
      const side=sign===1?0:W;
      const line=(x,y,x1,y1,n,col)=>glintLine(side+sign*x,y,side+sign*x1,y1,n,col);
      // 着色限于外围，中间留出视野，低血量红光仍在最上层。
      const glow=c.createLinearGradient(side,0,side+sign*W*.145,0);
      glow.addColorStop(0,guard?'#29c4ff96':'#ff8e2185');
      glow.addColorStop(1,guard?'#108fff00':'#ff650000');
      c.fillStyle=glow;c.fillRect(side,0,sign*W*.145,H);
      if(guard){
        const r=Math.max(10,Math.round(H/12)),h=Math.round(r*.8);
        for(let j=-3;j<=3;j++){
          const y=sight+2*j*h;
          const x=Math.round(.22*r);
          const bright=a.flash>0||j===Math.floor((t*4)%7)-3;
          const col=bright?'#f2ffff':'#75edffd9';
          line(x+r*.5,y-h,x+r,y,u,col);
          line(x+r,y,x+r*.5,y+h,u,col);
          line(0,y+h,x+r*.5,y+h,u,col);
          line(x+r,y,x+2*r,y,u,'#74fbff8f');
          line(x+2*r,y,x+2.5*r,y+h,u,'#65efff70');
          line(x+2*r,y,x+2.5*r,y-h,u,'#65efff70');
        }
        guardBadge(side+sign*r*.57,sight-4*u,u);
      }else{
        for(let i=0;i<12;i++){
          const f=(t*1.95+i*.37)%1,yy=(i-5.5)*H*.085;
          const x=W*(.018+.18*(1-f)),y=sight+yy*(.73+.27*f);
          const span=W*(.052+.056*f);
          line(x,y,x-span,y+yy*.16,u*2,'#ff822873');
          line(x,y,x-span*.82,y+yy*.13,u,i%3?'#fff584':'#ffbc30');
        }
        for(let j=0;j<3;j++)for(const d of [-1,1]){
          const x=(2+j*6)*u,y=sight+u*1.5;
          line(x,y,x+4*u,y+d*6*u,u*2,'#a2361e');
          line(x,y,x+4*u,y+d*6*u,u,'#fff48e');
        }
      }
    }
    c.restore();
  }
  const muzzleOffset=[-.29,.38,.44,.38,0,-.38,-.44,-.38];
  let tracerBudget,centerBar;
  function tracer(s,a,v,viewer,x,y) {
    const shot=a.tracer;
    // 跨波、跨局后实体编号仍然递增，与本轮单位数组的序号分开处理。
    const target=shot?s.units.find(u=>u.id===shot.id):a.target==null?null:s.units[a.target];
    const mx=Math.round(x);
    if (!tracerBudget || !target || target.dead || (!shot && a.heard) || target.team===a.team ||
        v.d<1.8 || y<0 || y>=H || !(depthAt(mx,y)>v.d)) return;
    if(shot) {
      // AI 命中与射偏都读开枪时的射线，横移后光迹不会追着新位置拐弯。
      const t=(s.aiTime-shot.time)/.1;
      if(t<0||t>=1) return;
      const z=target.kind==='drone'?.56:.32;
      const head=Math.min(.94,t*1.12+.18), tail=Math.max(0,head-.25);
      const friend=a.team===viewer.team;
      const warm=friend?'#29d8ff':shot.hit?'#ff5928':'#ffa23a';
      const glow=friend?'#33ceff64':'#ff842061';
      // 直接采样世界坐标。近身擦过的子弹自然掠向屏幕边缘，避免瞬时画满半屏。
      let previous=null;
      tracerBudget--;
      for(let j=0;j<=10;j++) {
        const f=tail+(head-tail)*j/10;
        const start=Sim.foot(s.map,a)+.38,end=Sim.groundAt(s.map,shot.x,shot.y)+z;
        const pt=projectZ(a.x+(shot.x-a.x)*f,a.y+(shot.y-a.y)*f,start+(end-start)*f);
        if(!pt)break;
        const parallax=(1-f)*pt.scale/v.scale;
        pt.x=Math.round(pt.x+(x-v.x)*parallax);
        pt.y=Math.round(pt.y+(y-v.y+.38*v.scale)*parallax);
        if(!previous){previous=pt;continue;}
        const u=pt.x-previous.x,w=pt.y-previous.y;
        const n=clamp(Math.max(Math.abs(u),Math.abs(w)),1,14);
        for(let i=0;i<n;i++) {
          const a=i/n, px=Math.round(previous.x+u*a),py=Math.round(previous.y+w*a);
          if(!(depthAt(px,py)>previous.d+(pt.d-previous.d)*a))continue;
          const r=pt.d<1.1?2:1;
          rect(px,py-r,1,2*r+1,glow);
          rect(px,py,1,r,j<8?warm:friend?'#e0ffff':'#fff7a6');
        }
        previous=pt;
      }
      return;
    }
    // 只画从可见枪口飞出的短段，不向玩家透露掩体后方的目标。
    const hit=target===viewer?{x:mid,y:sight+H*.17,d:0}:project(target.x,target.y,.33);
    if (!hit || !(depthAt(hit.x,hit.y)>hit.d)) return;
    const span=Math.hypot(hit.x-x,hit.y-y);
    if(span<12) return;
    const reach=Math.min(34,span*.76), n=Math.ceil(reach*.48);
    const start=clamp(1-a.shot/.11,0,1)*(reach-n);
    const team=a.team===viewer.team, warm=team?'#3cd7ff':'#ff9227';
    tracerBudget--;
    for(let j=0;j<n;j++) {
      const t=(j+start)/span, u=Math.round(x+(hit.x-x)*t), w=Math.round(y+(hit.y-y)*t);
      if(depthAt(u,w)<v.d+(hit.d-v.d)*t) break;
      rect(u,w,1,j<n*.6?1:2,j<n*.6?warm:team?'#ceffff':'#fff6a6');
    }
  }
  // 同一帧的受击精灵只合成一次，避免范围伤害时反复切换 Canvas 混合模式。
  const flashFrames=new Map();
  function flashFrame(sprite){
    let img=flashFrames.get(sprite);
    if(img)return img;
    img=document.createElement('canvas');img.width=sprite.width;img.height=sprite.height;
    const g=img.getContext('2d');
    g.drawImage(sprite,0,0);g.globalCompositeOperation='lighter';g.globalAlpha=.72;g.drawImage(sprite,0,0);
    if(flashFrames.size>=96)flashFrames.delete(flashFrames.keys().next().value);
    flashFrames.set(sprite,img);
    return img;
  }
  function drawActor(a, v, s, viewer) {
    const time=s.freeze>0 && Number.isFinite(s.freezeAt)?s.freezeAt:(Number.isFinite(s.aiTime)?s.aiTime:s.time);
    const melee=a.kind==='runner'||a.kind==='bomber';
    const side = Math.max(3, Math.round(v.scale * Sim.heightOf(a)));
    const left = v.x - Math.floor(side / 2), right = left + side;
    if (right < 0 || left >= W) return;
    const drone = a.kind === 'drone', elev = Sim.elevation(a,time);
    const bottom = v.y - Math.round(v.scale * elev), top = bottom - side;
    if (bottom < -side*.15 || top > H + 28) return;
    const dir = direction(a,viewer);
    const guards = a.shield && Math.cos(Math.atan2(viewer.y-a.y,viewer.x-a.x)-a.a)>.36;
    const kind = a.kind === 'shield' && !a.shield ? 'grunt' : a.kind;
    const cadence=kind==='runner'?12:7;
    const step=kind==='bomber'&&a.charge>0?0:Math.floor(time*cadence+a.id)%4;
    const big=a.bossId&&window.BossArt;
    const ally = viewer.team === a.team;
    const accent = ally ? '#60eaff' : a.team === 2 ? '#bcfa3d' : '#ff4945';
    const start = Math.max(0, left), end = Math.min(W, right);
    if(maskDepth(start,end,v.d,Math.max(0,top+Math.floor(side*.07)))) {
      const sprite=big ? BossArt.sprite(a.bossId,a.stage,a.charge>0?4:a.shot>0?5:step,dir)
        : Art.sprite(kind,step,a.team,dir,kind==='hero'&&a.bladeCharge>0?'power':a.weapon);
      const first=start,x=end;
      if (ally && v.d < 2) c.globalAlpha = clamp((v.d - .45) / 1.55, .14, 1);
      const shadow = drone ? .23 : .38;
      rect(v.x - side * shadow, v.y - side * .04, side * shadow * 2, Math.max(1, side * .08), '#09193869');
      rect(v.x - side * shadow * .69, v.y - side * .07, side * shadow * 1.38, side * .14, '#09193843');
      const lit=a.flash>0;
      c.drawImage(lit?flashFrame(sprite):sprite,left,top,side,side);
      if(lit)c.globalAlpha=1;
      if (side>=12 && (a.burn>0 || a.slow>0 || a.poison>0)) statusFX(a,left,top,side,time);
      const y = top + (drone ? Math.round(side * .14) : 0) - 5;
      if (a.healFx>0) healFX(a,v,top,side);
      if (a.suppression>0 && side>=15) pressure(a,v,top,side);
      if (a.mutation && a.mutation.until-s.time>1e-8 && side>=16) mutationFX(a,v,top,side,s.time);
      if(a.kind==='hero' && a.weapon==='blade'){
        if(a.bladeCharge>0 && side>=14){
          const f=Math.min(1,a.bladeCharge/Sim.weapons.blade.chargeTime);
          const m=clamp(Math.round(.72*side),12,68);
          rect(v.x-m*.5-1,top+1,m+2,4,'#1c1d3d');
          rect(v.x-m*.5,top+2,m*f,2,'#ffb331');
          const hand=v.x+(dir>4?-.3:.3)*side;
          star(hand,top+side*(.35-f*.19),clamp(side*f*.12,1,8));
        }
      }else if (warning[a.kind] && (a.charge>0 || a.shot>0)) elementFX(a,v,y,top,side,time);
      else if (a.kind==='runner' && a.shot>0) bladeRush(a,v,top,side,dir);
      else if (!big && !melee && a.shot > 0 && a.team !== 2 && dir!==4) {
        star(v.x+side*muzzleOffset[dir],top+side*(dir===3 || dir===5 ? .6 : .7),side*.11);
      }
      if (a.kind==='elite') {
        const r=clamp(Math.round(side*.12),5,9);
        eliteBadge(c,v.x,Math.max(r+1,y-r-3),r);
      }
      if (side >= 12) {
        const w = clamp(Math.round(side * .6), 10, 54);
        // 只记录实际可见且横跨中央的血条。按从远到近的顺序保留最前一条。
        if(first<=mid+9&&x>=mid-9&&Math.abs(v.x-mid)<=w*.5+9)centerBar=y;
        rect(v.x - w / 2 - 1, y - 1, w + 2, 4, '#122038');
        rect(v.x - w / 2, y, w * a.hp / a.maxHp, 2, accent);
        if (guards) rect(v.x - w / 2, y + 3, w * a.shield / 95, 1, '#75c7ff');
        if (a.kind==='mother' && time<a.protectedUntil) rect(v.x-w/2,y+3,w,1,'#c7ff97');
      }
      if(big && side>=12 && a.charge>0) {
        const u=clamp(Math.round(side*.043),2,6),tone=Bosses.defs[a.bossId].color;
        const x=left+u, base=top+side*.36;
        rect(x-u,base-4*u,u*2,5*u,'#152037');
        rect(x-u/2,base-3.6*u,u,2.2*u,tone);rect(x-u/2,base-u,u,u,'#fff');
      }
      if(big && side>=12) {
        const g=Bosses.guard(s,a);
        if(g&&g.active){
          const u=clamp(Math.round(side*.036),1,5),x=left+side*.83,base=top+side*.3;
          for(let i=0;i<5;i++){
            const w=i<3?3:6-i;
            rect(x-u*w,base+u*i,2*u*w,u,'#102d5c');
            if(i<4)rect(x-u*(w-1),base+u*i+.3*u,2*u*(w-1),u,i?'#50dfff':'#d1ffff');
          }
          rect(x-u,base+u,u,2*u,'#e7fffc');
        }
      }
      if (a.acid>0 || a.chill || a.jammed>0 || a.bell>0 || a.fuseGlow>0) payloadFX(a,v,y,side);
      if (a.kind==='bomber' && a.charge>0) fuseWarning(a,v,top,side);
      if (ally) {
        rect(v.x-3, y-5, 6, 2, accent); rect(v.x-1, y-3, 2, 1, accent);
      }
      c.restore();
    }
    if (!big && !melee && a.shot>0 && a.team!==2 && dir!==4 && !warning[a.kind] && s.phase==='fight') {
      tracer(s,a,v,viewer,v.x+side*muzzleOffset[dir],top+side*(dir===3 || dir===5 ? .6 : .7));
    }
    if (a.kind==='sniper' && a.charge > 0 && depthAt(v.x,top+side*.6) > v.d) {
      const ex = v.x - side * .26, ey = top + side * .65;
      c.strokeStyle = 'rgba(252,36,56,' + (.95 - .5 * a.charge) + ')';
      c.lineWidth = 1; c.beginPath(); c.moveTo(ex,ey); c.lineTo(mid, H); c.stroke();
      star(ex, ey, 3);
    }
  }

  const rays = Array.from({length:20},(_,i)=>[Math.cos(i*tau/20),Math.sin(i*tau/20)]);
  function clipFX(v,radius) {
    const span=Math.ceil(radius);
    return maskDepth(Math.max(0,v.x-span),Math.min(W,v.x+span),v.d,Math.max(0,v.y-span*2));
  }
  const kitTint={gun:'#58e4ff',flame:'#ff9f42',medic:'#65ffba',gas:'#d4ff52',orbiter:'#e996ff'};
  function towerFX(t,v,s) {
    const fly=t.kind==='orbiter', tier=t.tier||1;
    const size=Math.max(6,Math.round(Math.min(H*(fly?.116:.35),v.scale*(fly?.112:.31+.019*(tier-1)))));
    const x=v.x, base=fly ? v.y+Math.round(.5*size) : v.y+Math.round(size*.04);
    const top=base-size,left=x-Math.floor(size*.5);
    if(top>H+3 || base<-3 || !clipFX(v,size*.56+4))return;
    // 炮身朝向以相机为基准。近处降低透明度，避免遮住瞄准线和敌人。
    const dir=(Math.round((t.a-s.player.a)*4/Math.PI)-2)&7;
    const mask=Math.abs(x-mid)<size*.48 && top<=sight+7 && base>=sight-7;
    c.globalAlpha=mask?.43:fly?.88:clamp(v.d-.18,.5,1);
    if(!fly) {
      rect(left,base-size*.1,size,Math.max(1,size*.1),'#0c1b36a8');
      rect(left+size*.15,base-size*.12,size*.7,Math.max(1,size*.09),'#0c1b3690');
    }
    const art=RogueArt.turret(t.kind,tier,dir,t.shot>0);
    c.drawImage(art,left,top,size,size);
    if(t.flash>0) {
      c.globalCompositeOperation='lighter';c.globalAlpha*=.55;
      c.drawImage(art,left,top,size,size);c.globalCompositeOperation='source-over';
    }
    if(!fly && size>=12) {
      const w=clamp(Math.round(size*.54),10,34),y=base-Math.ceil(size*.12);
      rect(x-w/2-1,y-1,w+2,4,'#10203a');
      rect(x-w/2,y,Math.max(1,w*t.hp/t.maxHp),2,t.hp<t.maxHp*.3?'#ff744d':kitTint[t.kind]);
      for(let i=0;i<tier;i++)rect(x+(i-(tier-1)*.5)*4-1,y+3,3,2,tier===3?'#ffe15e':'#d8fcff');
    }
    c.restore();
  }
  function mineFX(m,v,s) {
    const size=clamp(Math.round(v.scale*.21),6,H*.15),h=Math.round(size*.7);
    if(v.y-h>H||!clipFX(v,size*.55))return;
    rect(v.x-size/2,v.y-2,size,3,'#0e193da8');
    c.drawImage(Art.icon('mine'),Math.round(v.x-size/2),v.y-h,Math.round(size),h);
    if(m.arm<=0 && Math.sin(s.time*11)>.15)rect(v.x-1,v.y-h+1,3,2,'#fff696');
    c.restore();
  }
  function queueDevices(s,queue) {
    const e=s.eng;
    if(!e || !e.active)return;
    for(const row of [e.towers,e.mines])for(const item of row) {
      const v=project(item.x,item.y,0);
      if(v && v.x>=-v.scale*.25 && v.x<=W+v.scale*.25)queue.push([item,v,item.kind?towerFX:mineFX]);
    }
    const o=e.orbiter;
    if(o) {
      const v=project(o.x,o.y,.45+.018*Math.sin(o.phase*4));
      if(v)queue.push([o,v,towerFX]);
    }
  }
  function deviceDot(x,y,z,r,color) {
    const v=project(x,y,z);
    if(!v||v.x<0||v.x>=W||v.y<-8||v.y>=H+8||depth[v.x]<=v.d)return;
    const u=clamp(Math.ceil(v.scale*r),1,7);
    rect(v.x-(u>>1),v.y-(u>>1),u,u,color);
  }
  function deviceFX(e) {
    const t=clamp(1-e.life/e.duration,0,1),type=e.type;
    if(type==='repair'||type==='harpoon'){
      arcFX(Object.assign({},e,{kind:type,fromPlayer:true,tz:type==='repair'?.18:e.tz}));
      return;
    }
    if(type==='shatter'){
      for(let j=0;j<12;j++){
        const u=j*tau/12,r=.1+.44*t;
        deviceDot(e.x+r*Math.cos(u),e.y+r*Math.sin(u),e.z+t*(.4-.1*(j%5)),.047,
          j%3===0?'#ffda57':j%3===1?'#fff':'#63cded');
      }
      return;
    }
    if(type==='aegis'||type==='serum'||type==='cleanse'||type==='regen'){
      const n=Math.ceil(3*(1-t)+1),heal=type==='serum'||type==='regen';
      const color=heal?'#66f5b3':type==='cleanse'?'#f6f9ff':'#75eaff';
      c.save();c.globalAlpha=1-t;
      for(let j=0;j<9;j++)for(const side of [-1,1]){
        const x=mid+side*W*(.28+.07*t+.022*Math.abs(j-4)),y=H*(.22+j*.07-(heal?.1*t:0));
        rect(x-n,y,n*3,n,color);if(heal)rect(x,y-n,n,n*3,'#e2fff0');
        else rect(x-n,y+n,n*3,2,'#f2f9ff');
      }
      c.restore();return;
    }
    if(type==='gun'||type==='orbiter'||type==='medic'||type==='flame') {
      const fly=type==='orbiter',flame=type==='flame',heal=type==='medic';
      const z=fly?.45:.16, tz=heal?.23:e.tz;
      const n=flame?34:heal?15:22;
      const u=Math.sin(e.a),v=Math.cos(e.a);
      for(let i=0;i<n;i++) {
        const a=(i+.1)/n, f=flame ? .12+.88*((a+t)%1) : heal ? (a+t)%1 : t*.8+a*.2;
        const spread=flame?Math.sin(i*3.88)*.4*f:0;
        const x=e.x+(e.tx-e.x)*f-u*spread,y=e.y+(e.ty-e.y)*f+v*spread;
        const h=z+(tz-z)*f+(flame?.07*Math.cos(i*2.2):0);
        if(flame)deviceDot(x,y,h,.056,['#fff17e','#ffae2e','#ff572cd9'][i%3]);
        else deviceDot(x,y,h,heal?.024:.014,i%3===0?'#fdfff1':kitTint[type]);
      }
      return;
    }
    const pulse=type==='pulse',impact=type==='break'||type==='block',gas=type==='gas';
    const r=e.radius*(pulse||impact?.18+.82*t:.82+.18*t);
    c.save();c.globalAlpha=Math.min(1,3*(1-t));
    for(let i=0;i<rays.length;i++){
      const [u,v]=rays[i],f=gas?.3+(i%4)*.18:1;
      const x=e.x+u*r*f,y=e.y+v*r*f;
      const z=gas?.15+.36*t+i%3*.08:impact?.15+.34*t*(1-t)*4:pulse?.08+i%2*.1:.03+.24*t;
      const color=gas?(i%2?'#dfff74c0':'#50f69eb0'):impact?(i%2?'#ff7439':'#fff7b9'):
        (i%2?'#41d3fb':'#c9fff7');
      deviceDot(x,y,z,gas?.124:pulse?.067:.026,color);
      if(pulse||type==='battery')deviceDot(x,y,z+.07,.03,color);
    }
    c.restore();
  }
  function deviceRadar(ctx,eng,k) {
    for(const row of [eng.towers,eng.mines])for(const t of row) {
      const x=Math.round(t.x*k),y=Math.round(t.y*k),r=t.kind?4:2;
      ctx.fillStyle='#071837';ctx.fillRect(x-r,y-r,r*2+1,r*2+1);
      ctx.fillStyle=kitTint[t.kind]||'#ffe95b';ctx.fillRect(x-r+1,y-r+1,r*2-1,r*2-1);
      if(t.kind){ctx.fillStyle='#14304d';ctx.fillRect(x-1,y-1,3,3);}
    }
  }
  function payloadFX(a,v,y,side) {
    if(side<12)return;
    const ids=[];
    if(a.bell>0)ids.push('bell');
    if(a.acid>0)ids.push('acid');
    if(a.chill)ids.push(a.chill.source==='gas'?'poison':'ice');
    if(a.jammed>0 && !ids.includes(a.jamSource))ids.push(a.jamSource||'pulse');
    if(a.fuseGlow>0)ids.push('fuse');
    if(!ids.length)return;
    const size=clamp(Math.round(side*.26),9,16);
    const left=Math.floor(v.x-ids.length*size/2),top=y-size-(a.kind==='elite'?19:2);
    for(let i=0;i<ids.length;i++){
      const x=left+i*size;
      rect(x,top,size,size,'#091d3cbd');
      c.drawImage(Art.icon(ids[i]),x,top,size,size);
      if(ids[i]===a.jamSource && a.jammed>0)rect(x,top+size-1,size,1,'#c7ffff');
      if(ids[i]==='fuse')rect(x,top+size-1,size*a.fuseGlow/.55,1,'#ff8d59');
    }
  }

  // 经验球落地后轻轻浮动，明暗两层描边让雪地、草地和阴影里都能辨认。
  const orbTints=[['#085446','#3be887','#c2ff66','#78ff7438'],
    ['#174681','#05c9e2','#8cffff','#32ceff3b'],['#854719','#ffae24','#fff47c','#ffbc313d']];
  const orbStyle=orb=>orbTints[orb.amount>=40?2:orb.amount>=18?1:0];
  function xpFX(orb,v) {
    const age=orb.age||0, amount=orb.amount||0, phase=age*4+orb.x*.73+orb.y;
    const [rim,edge,light,glow]=orbStyle(orb);
    const rise=.15+.026*Math.sin(phase)+.24*Math.max(0,1-age*2.1)*Math.abs(Math.sin(9*age));
    const r=clamp(Math.round(v.scale*(.086+Math.min(.04,amount*.0012))*.7),2,10);
    const x=v.x,y=Math.round(v.y-rise*v.scale);
    if(y-r*2>H||v.y<0||!clipFX(v,r*2+3))return;
    rect(x-r,v.y-1,r*2,Math.max(1,r*.33),'#07553564');
    const halo=Math.round(r*(1.55+Math.sin(phase)*.15));
    rect(x-halo,y-r,halo*2+1,r*2+1,glow);rect(x-r,y-halo,r*2+1,halo*2+1,glow);
    for(let i=-r;i<=r;i++) {
      const u=Math.round(Math.sqrt((r+.12)*(r+.12)-i*i));
      rect(x-u,y+i,u*2+1,1,rim);
      if(u>1&&Math.abs(i)<r)rect(x-u+1,y+i,u*2-1,1,i>r*.21?edge:light);
    }
    const n=Math.max(1,Math.round(r*.24));
    if(r===2)rect(x-1,y-1,1,1,'#ffffff');
    else {
      rect(x-n*2,y-n,n*2,n*2,light);rect(x-n*2,y-n*2,n*2,n,'#ffffff');
    }
    if(r>4) {
      rect(x+n,y+n,n,n,light);
      const angle=phase*.8;
      const px=Math.round(x+Math.cos(angle)*(r+3)),py=Math.round(y+Math.sin(angle)*(r+3));
      rect(px-1,py,3,1,'#f5fff0');rect(px,py-1,1,3,'#f5fff0');
    }
    c.restore();
  }
  const supplies={
    fish:['#52ffb0','#e3fff6','#3adbb42d'],
    ammo:['#ffcf38','#fff8b7','#ef912831'],
    freeze:['#35e6ff','#ceffff','#19bfff38'],
    nuke:['#ff4b28','#ffe857','#ff3f1d35'],
    crate:['#c468ff','#ffddff','#c058ff37']
  };
  function supplyFX(item,v,s) {
    const [color,shine,haze]=supplies[item.kind];
    const size=clamp(Math.round(v.scale*.33),10,Math.max(14,Math.round(H*.29)));
    const u=clamp(Math.round(size/14),1,5),r=Math.round(size*.64);
    const x=v.x,y=v.y, tick=s.time*4+item.x+item.y;
    const top=Math.round(y-size-u*(2.4+Math.sin(tick)));
    if(top>H+2*u || y<0 || !clipFX(v,r+u*3)) return;
    if(item.life<3) c.globalAlpha=.78+.22*Math.cos(item.life*11);
    // 与地面接触的扁光环、竖向微光和漂浮标识共同接受逐列墙体裁剪。
    rect(x-r,y-u,r*2,3*u,'#08152291');rect(x-r*.7,y-2*u,r*1.4,4*u,'#1328458d');
    rect(x-r+u,top+u,2*r-2*u,y-top,haze);
    rect(x-r/2,top-2*u,r,y-top+u,haze);
    for(let i=0;i<20;i++) {
      const point=rays[i];
      rect(x+point[0]*r-u,y+point[1]*u*2,2*u+1,u,i%4===0?shine:color);
    }
    for(let i=0;i<5;i++) {
      const t=(s.time*1.2+i*.31)%1;
      const px=x+(i%2?1:-1)*(r+u*(i%3-1));
      const py=y-(1.2*t+.08)*size;
      rect(px-u,py-u,u*2,u*2,i%2?shine:color);
      if(i%2) rect(px,py-u*2,u,u*3,'#ffffff');
    }
    c.drawImage(Art.icon(item.kind),x-Math.floor(size/2),top,size,size);
    c.restore();
  }
  function supplyRadar(ctx,item,k) {
    const [color,shine]=supplies[item.kind];
    const x=Math.round(item.x*k),y=Math.round(item.y*k);
    const box=(a,b,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x+a,y+b,w,h);};
    box(-4,-5,9,11,'#0b1535');box(-5,-4,11,9,'#0b1535');
    if(item.kind==='ammo') {
      for(let i=-3;i<4;i+=3) {
        box(i,-2,2,6,color);box(i,i?-3:-4,2,2,shine);
      }
    } else if(item.kind==='fish') {
      box(-4,-1,9,3,color);box(-1,-4,3,9,color);box(-1,-1,3,3,shine);
    } else if(item.kind==='crate') {
      box(-4,-3,9,7,color);box(-3,-1,7,2,'#542889');box(-1,-2,3,5,shine);
      box(-2,-4,5,1,'#ffc444');
    } else if(item.kind==='freeze') {
      box(-4,-3,9,7,color);box(-3,-4,7,9,color);
      box(-2,-3,2,7,'#064579');box(1,-3,2,7,'#064579');
    } else {
      box(-4,-3,9,4,color);box(-2,-4,5,4,shine);
      box(-1,0,3,4,shine);box(-4,3,9,1,color);
    }
  }
  const still=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)');
  // 0 为前方，顺时针八个扇区。每个扇区只报最高危险等级，不显示人数和精确位置。
  const signals=new Uint8Array(8), lastSector=new WeakMap();
  const footRange=4.5, gunRange=8, clearRange=5, urgentRange=2.5;
  function alerts(s) {
    const p=s.player;
    signals.fill(0);
    if(p.dead||p.hp<=0||s.phase!=='fight'||s.countdown||s.freeze>0||Sim.frozen(s))return signals;
    for(const a of s.actors) {
      if(a.dead||a.hp<=0||a.team===p.team)continue;
      const x=a.x-p.x,y=a.y-p.y,d=x*x+y*y;
      if(d>gunRange*gunRange||!d)continue;
      // 短点射之间保留枪声。隔墙只听脚步和枪声，爪击、挥刀、自爆引信与蓄力均不算枪声。
      const since=s.aiTime-a.firedAt;
      const shot=a.team!==2&&a.kind!=='runner'&&a.kind!=='bomber'&&!a.bossId&&
        (a.shot>0||(since>=0&&since<.28));
      if(!shot&&!(a.moving>.1&&d<=footRange*footRange)&&
          !(d<=clearRange*clearRange&&Sim.visible(s.map,p,a)))continue;
      // 临界角留约三度余量，压住左右横移时在两区之间的反复跳动。
      const angle=(Math.atan2(y,x)-p.a)*8/tau,prev=lastSector.get(a);
      let i=Math.round(angle)&7;
      if(prev!==undefined&&Math.abs(angle-prev-8*Math.round((angle-prev)/8))<.57)i=prev;
      lastSector.set(a,i);
      signals[i]=Math.max(signals[i],d<=urgentRange*urgentRange?2:1);
    }
    return signals;
  }
  const pawTiles=[],pawInk='#271b3c',pawGold='#ffd239',pawCream='#fff4ad';
  // 方向箭头只旋转整直角，斜向另画阶梯轮廓。爪垫始终正立，小屏也能看清三个脚趾。
  function pawTile(i,level) {
    const key=i+8*(level-1);
    if(pawTiles[key])return pawTiles[key];
    const tile=document.createElement('canvas');
    tile.width=tile.height=35;
    const g=tile.getContext('2d');
    g.translate(17,17);g.save();g.rotate((i>>1)*Math.PI/2);
    for(let k=0;k<level;k++) {
      for(let pass=0;pass<3;pass++) {
        g.fillStyle=pass===0?pawInk:pass===1?'#ff8a21':k?pawCream:pawGold;
        const r=pass===0?2:1;
        for(let j=-7;j<=7;j++) {
          const a=Math.abs(j);
          const x=(i&1)?8+3*k+Math.min(j,0)-Math.floor(a/4):j;
          const y=(i&1)?-8-3*k+Math.max(j,0)+Math.floor(a/4):-10-5*k+Math.floor(a/2);
          g.fillRect(x-r,y-r,2*r+1,2*r+(pass===2?0:1));
        }
      }
    }
    g.restore();
    const colors=[null,pawInk,'#ff9026',pawGold,pawCream];
    const paw=['00001110000','01114341110','14313331431','13312121331','12211111221',
      '01114441110','00143333100','01333333310','01232223210','00111011100'];
    for(let y=0;y<paw.length;y++)for(let x=0;x<paw[y].length;x++){
      const color=colors[paw[y][x]];
      if(color){g.fillStyle=color;g.fillRect(x-5,y-5,1,1);}
    }
    return (pawTiles[key]=tile);
  }
  function alertHUD(s) {
    const levels=alerts(s);
    if(!levels.some(Boolean))return;
    const size=H>=250?35:27,half=(size-1)/2;
    // 按键、正中换弹提示和首领警告之间留出空隙。后侧两角内收，避开斜伸出的枪口。
    const boss=s.bosses&&s.bosses.owner!==null;
    const busy=s.pickup&&(s.notice||s.player.reload||boss);
    const front=busy ? .117 : boss||s.pickup ? .221 : .282;
    const back=s.action||s.canHero||s.player.mutation ? .12 : medalActive(s) ? .095 : .223;
    const span=Math.min(W,H);
    const pulse=still&&still.matches?1:.91+.09*Math.cos(tau*s.time*1.55);
    c.save();
    for(let i=0;i<8;i++) {
      if(!levels[i])continue;
      const a=i*tau/8;
      const x=mid+Math.round(Math.sin(a)*span*(i===3||i===5 ? .198 : .306));
      let y=sight-Math.round(Math.cos(a)*H*(i===0?front:i===4?back:.244));
      if(i===0) {
        const tip=Math.ceil((levels[i]===2?17:12)*size/35);
        if(centerBar>=y-tip-4&&centerBar<=y+6) {
          y=centerBar-8-tip>=H*.145||busy ? centerBar-8 : centerBar+tip+4;
        }
      }
      c.globalAlpha=levels[i]===2?pulse:1;
      c.drawImage(pawTile(i,levels[i]),x-half,y-half,size,size);
    }
    c.restore();
  }
  // 雷达原有全图点位和视野扇形保持不动。独立边框与准星使用相同的相对方向。
  function alertRim(ctx,s) {
    const levels=alerts(s);
    if(!levels.some(Boolean))return;
    ctx.setTransform(1,0,0,1,80,80);
    for(let i=0;i<8;i++) {
      if(i&&!(i&1))ctx.rotate(Math.PI/2);
      if(!levels[i])continue;
      const h=levels[i]===2?6:3;
      ctx.fillStyle=pawInk;
      ctx.fillRect(i&1?61:-14,-80,i&1?19:28,h+2);
      if(i&1)ctx.fillRect(78-h,-80,h+2,19);
      ctx.fillStyle=pawGold;
      ctx.fillRect(i&1?63:-12,-80,i&1?17:24,h);
      if(i&1)ctx.fillRect(80-h,-80,h,17);
    }
  }
  let dangerMask;
  function dangerEdges(s) {
    const p=s.player, fraction=p.hp/p.maxHp;
    if(p.dead||s.phase!=='fight'||!(fraction>0&&fraction<=.3))return;
    // 预生成四周互相衔接的透明辉光，中间区域完全透明。每帧只需合成一张贴图。
    if(!dangerMask) {
      dangerMask=document.createElement('canvas');
      const w=dangerMask.width=216,h=dangerMask.height=120, g=dangerMask.getContext('2d');
      const shade=g.createImageData(w,h);
      for(let j=0;j<h;j++)for(let i=0;i<w;i++) {
        const x=1-Math.min(1,Math.min(i,w-i-1)/34),y=1-Math.min(1,Math.min(j,h-j-1)/24);
        const n=4*(j*w+i), pulse=Math.min(1,x*x+y*y);
        shade.data[n]=219+36*pulse;shade.data[n+1]=7+10*pulse;shade.data[n+2]=39;
        shade.data[n+3]=Math.round(255*pulse);
      }
      g.putImageData(shade,0,0);
    }
    const critical=fraction<=.15;
    const beat=(still&&still.matches) ? .52 : .5+.5*Math.cos(tau*s.time*(critical?1.55:1.04));
    c.save();c.globalAlpha=(critical?.63:.35)+beat*(critical?.23:.19);
    c.drawImage(dangerMask,0,0,W,H);c.restore();
  }
  function frozenEdges(remaining) {
    c.save();
    c.globalAlpha=clamp(remaining*3,0,1);
    const u=clamp(Math.round(H/235),1,3);
    for(const k of [-1,1]) {
      const x=k<0?0:W-u,y=k<0?0:H-u;
      rect(x,0,u,H,'#ccffff');rect(0,y,W,u,'#ccffff');
      rect(x-k*u,0,u,H,'#38dfffaa');rect(0,y-k*u,W,u,'#38dfffaa');
      for(let i=0;i<20;i++) {
        const n=(i*31)%19,w=2+(n%4);
        const px=Math.round(W*i/20),py=Math.round(H*i/20);
        rect(px,y-k*2*u,w*u,u,'#4bcbed99');rect(x-k*2*u,py,u,w*u,'#4bcbed99');
        for(let j=1;j<=w;j++) {
          rect(px+j*u,y-k*(j+1)*u,(w-j+1)*u,u,'#85ebff85');
          rect(x-k*(j+1)*u,py+j*u,u,(w-j+1)*u,'#85ebff85');
        }
      }
    }
    c.restore();
  }
  function rocketFX(q,v) {
    const u=clamp(Math.round(v.scale*.017),1,3);
    if(!clipFX(v,17*u)) return;
    const x=v.x,y=v.y, tick=Math.floor((q.age||0)*32);
    const box=(a,b,w,h,col)=>rect(x+a*u,y+b*u,w*u,h*u,col);
    // 由发射方向推算尾烟位置。与镜头同轴时让开准星，留下几颗散开的橙色火星。
    for(let i=1;i<=6;i++) {
      const back=Math.min(.12*i,(q.age||0)*20);
      const z=q.z-(q.vz||0)*back/Math.max(1,Math.hypot(q.vx||0,q.vy||0));
      const pt=project(q.x-Math.cos(q.a)*back,q.y-Math.sin(q.a)*back,z);
      if(!pt||pt.d<.2||depth[pt.x]<=pt.d) continue;
      const px=pt.x+((i*7+tick)%11-5)*u, py=pt.y-(i+(tick+i)%3)*u;
      rect(px-u,py-u,2*u,2*u,i%2?'#ffedcbb0':'#ff8e4999');
    }
    // 近轴观察时，尾喷焰沿四片尾翼向外喷出，准星不会完全盖住弹体。
    for(let i=0;i<4;i++) {
      const a=(i+.5)*tau/4,cs=Math.cos(a),sn=Math.sin(a);
      for(let j=5;j<=9+(tick+i)%4;j++) {
        const f=j<8?2:1;
        box(cs*j-f/2,sn*j-f/2,f,f,j<8?'#ffb532':'#fff7c9');
      }
    }
    box(-5,-3,10,6,'#ffbf3a8f');box(-3,-5,6,10,'#ffbf3a8f');
    for(let i=0;i<8;i++){
      const a=tau*(i*.125+.025*(tick%2)),r=(i%2?5:7);
      box(Math.cos(a)*r-1,Math.sin(a)*r-1,2,2,i%2?'#fe6631':'#ffdc40');
    }
    box(-7,-2,14,4,'#1d2645');box(-2,-7,4,14,'#1d2645');
    box(-6,-1,12,2,'#ff5840');box(-1,-6,2,12,'#ff5840');
    box(-6,-1,2,1,'#fff6c2');box(-1,-6,1,2,'#fff6c2');
    box(-3,-3,6,6,'#152541');box(-2,-2,4,4,'#ff8d28');
    box(-1,-2,2,4,'#ffed65');box(-2,-1,4,2,'#ffed65');box(-1,-1,2,2,'#ffffff');
    c.restore();
  }
  function arcEnd(x,y,z,onPlayer) {
    if(onPlayer || (x-tx)*(x-tx)+(y-ty)*(y-ty)<.01) {
      return {x:Math.round(mid-H*.11),y:H+4,d:.09};
    }
    const v=project(x,y,Number.isFinite(z)?z:.35);
    if(!v || (v.x>=0 && v.x<W && depthAt(v.x,v.y)<=v.d)) return null;
    return v;
  }
  function arcSpark(v,color,glow) {
    if(!clipFX(v,8)) return;
    rect(v.x-4,v.y-4,9,9,glow);
    rect(v.x-1,v.y-6,3,13,color);rect(v.x-6,v.y-1,13,3,color);
    rect(v.x-1,v.y-3,3,7,'#fffdf4');rect(v.x-3,v.y-1,7,3,'#fffdf4');
    c.restore();
  }
  const raysColor={pierce:'#d8f7ff',scatter:'#ffaaee',mend:'#69ffaf',repair:'#3bffc8',harpoon:'#ffa034'};
  // 进化弹道只绘制上一发已经结算的轨迹。飞蜂、蜂针与冰晶共享墙体深度。
  function seeker(v,form,t,color) {
    if(!clipFX(v,11))return;
    const x=v.x,y=v.y,dark='#13213d';
    if(form==='mg'){
      const lift=Math.floor(t*6)%2?2:4;
      for(const side of [-1,1]){
        const left=x+(side<0?-8:3);
        rect(left,y-lift-3,6,5,dark);
        rect(left+1,y-lift-2,4,3,'#7be9ff');
        rect(left+1,y-lift-2,3,1,'#ffffff');
      }
      rect(x-5,y-3,11,6,dark);rect(x-3,y-5,7,10,dark);
      rect(x-4,y-2,9,3,'#ffb523');rect(x-2,y+2,5,2,'#ffdd34');
      rect(x-2,y-4,5,2,color);rect(x-2,y-1,2,2,dark);rect(x+1,y-1,2,2,dark);
      rect(x,y+5,1,2,'#fff8c9');
    }else{
      const ice=form==='sniper',n=ice?5:3;
      for(let i=-n;i<=n;i++){
        const h=n-Math.abs(i)+(ice?2:1);
        rect(x+i,y-h,1,2*h+1,ice?'#2861be':'#a24a15');
        rect(x+i,y-h+1,1,2*h-1,i<0?'#fffbe1':color);
      }
      rect(x,y-n,1,2*n+1,'#ffffff');
    }
    c.restore();
  }
  // 闪电按同一颜色连续落笔。复用采样坐标，只切换几次画笔，不为每个像素建路径。
  const boltX=new Int16Array(921),boltY=new Int16Array(921),boltWidth=new Uint8Array(921);
  function inkBolt(count,dense,vertical,glow,color,repel){
    if(!dense){
      c.fillStyle=glow;
      if(!vertical)for(let i=0;i<count;i++)c.fillRect(boltX[i],boltY[i]-3,1,7);
      else for(let i=0;i<count;i++){
        const x=boltX[i],y=boltY[i],s=boltWidth[i];
        if(s&1)c.fillRect(x-2,y,1,1);
        if(s&8)c.fillRect(x+2,y,1,1);
      }
    }
    c.fillStyle=color;
    for(let i=0;i<count;i++){
      const x=boltX[i],y=boltY[i],s=boltWidth[i];
      if(dense){
        if(s)c.fillRect(x-1,y-1,3,3);
      }else if(vertical){
        if(s&2)c.fillRect(x-1,y,1,1);
        if(s&4)c.fillRect(x+1,y,1,1);
      }else c.fillRect(x,y-1,1,3);
    }
    c.fillStyle=repel?'#ffccd9':'#faffff';
    for(let i=0;i<count;i++)c.fillRect(boltX[i],boltY[i],1,1);
  }
  function arcFX(e,dense) {
    const a=arcEnd(e.x,e.y,e.z,e.fromPlayer),b=arcEnd(e.tx,e.ty,e.tz,e.toPlayer);
    if(!a || !b || Math.max(a.x,b.x)<-16 || Math.min(a.x,b.x)>W+16) return;
    const repel=e.kind==='thorns',bounce=e.kind==='bounce',t=clamp(1-e.life/(e.max||.22),0,1);
    const form=e.form,recipe=form&&Evolution.paths[form]&&Evolution.paths[form][e.route||0];
    const beamColor=raysColor[e.kind];
    const color=recipe?recipe.color:beamColor||(bounce?'#ffcf46':repel?'#ff417e':'#32d5ff');
    const glow=recipe||beamColor?color+'55':bounce?'#dc7c0759':repel?'#ed247057':'#1962ff77';
    if(recipe&&e.fromPlayer){
      a.x=Math.round(mid+H*.16);a.y=Math.round(H*.7);
    }
    const vx=b.x-a.x,vy=b.y-a.y,len=Math.max(1,Math.hypot(vx,vy));
    const nx=-vy/len,ny=vx/len,teeth=clamp(Math.round(len/16),3,25);
    const tick=Math.floor(t*5),gain=clamp(len*.09,2,9);
    const steps=clamp(Math.ceil(len*(dense?1.04:1.4)),6,dense?420:920);
    const bee=form==='mg',seeking=recipe&&bounce;
    const curve=seeking?Math.min(len*.62,H*.17)*(bee?1:.62)*e.lane:0;
    const head=clamp(.07+t*1.18,0,1);
    const vertical=Math.abs(vy)>Math.abs(vx);
    let count=0;
    c.save();c.globalAlpha=clamp((1-t)*3,0,1)*(dense?.74:1);
    for(let i=0;i<=steps;i++) {
      const f=i/steps, part=f*teeth,cell=Math.floor(part),local=part-cell;
      let offset;
      if(seeking){
        if(f>head||f<head-.48||Math.floor(len*(head-f)/4)%2)continue;
        offset=curve*4*f*(1-f);
      }else if(beamColor){
        if((e.kind==='mend'||e.kind==='repair') && Math.floor(len*(f-t)/5)%2!==0)continue;
        offset=e.kind==='scatter'?Math.sin(f*Math.PI)*gain*.6:0;
      }else if(bounce) {
        if(Math.floor(len*(f-t)/5)%2!==0)continue;
        offset=0;
      } else if(repel) {
        // 反伤沿弧线射出带倒钩的蔷薇色尖刺。
        offset=Math.sin(f*Math.PI)*gain*1.6;
      } else {
        const start=cell?((cell*7+tick*3)%11-5):0;
        const end=cell+1<teeth?(((cell+1)*7+tick*3)%11-5):0;
        offset=(start+(end-start)*local)*gain*.2;
      }
      const lift=bee?Math.min(H*.11,len*.42)*4*f*(1-f):0;
      const x=Math.round(a.x+vx*f+nx*offset),y=Math.round(a.y+vy*f+ny*offset-lift);
      if(x<0||x>=W||y<-8||y>H+8) continue;
      // 屏幕直线沿逆深度插值，逐列检查墙面，防止连接线跨过前方遮挡物。
      const distance=1/((1-f)/a.d+f/b.d);
      if(depthAt(x,y)<=distance) continue;
      if(!count||boltX[count-1]!==x||boltY[count-1]!==y){
        boltX[count]=x;boltY[count]=y;
        if(dense)boltWidth[count]=depthAt(x-1,y)>distance&&depthAt(x+1,y)>distance?1:0;
        else if(vertical)boltWidth[count]=(depthAt(x-2,y)>distance?1:0)|(depthAt(x-1,y)>distance?2:0)|
          (depthAt(x+1,y)>distance?4:0)|(depthAt(x+2,y)>distance?8:0);
        count++;
      }
      if((repel && (i===Math.round(t*steps) || (i%24===tick*3 && i>10))) ||
         (form==='rifle' && i===Math.round(head*steps))) {
        for(let k=1;k<7;k++) for(const sign of [-1,1]) {
          const px=Math.round(x+(nx*sign-vx/len)*k),py=y+(ny*sign-vy/len)*k;
          if(depthAt(px,py)>distance) rect(px,py,1,2,k<4?'#fff6e1':color);
        }
      }
    }
    inkBolt(count,dense,vertical,glow,color,repel);
    if(seeking||form==='sniper'){
      const f=head,bend=4*f*(1-f);
      const v={x:Math.round(a.x+vx*f+nx*curve*bend),
        y:Math.round(a.y+vy*f+ny*curve*bend-(bee?Math.min(H*.11,len*.42)*bend:0)),
        d:1/((1-f)/a.d+f/b.d)};
      seeker(v,form,t,color);
    }
    if(!dense&&!repel&&!recipe)arcSpark(a,color,glow);
    if(!seeking||head>.87)arcSpark(b,color,glow);
    c.restore();
  }
  function blastFX(effect,v) {
    const t=clamp(1-effect.life/.32,0,1);
    const radius=clamp(v.scale*.86,9,H*.53);
    const size=clamp(Math.ceil(v.scale*.055*(1-t)),1,7);
    if(!clipFX(v,radius*1.17+size*3)) return;
    c.globalAlpha=clamp((1-t)*2.5,0,1);
    if(denseField){
      if(!effectSheet)effectSheet=bakeSheet();
      const i=Math.min(19,Math.round(t*20)),r=Math.round(radius*1.2);
      c.drawImage(effectSheet,i%8*96,Math.floor(i/8)*96,96,96,v.x-r,v.y-r,r*2,r*2);
    }else paintBlast(v,t,radius,size,rect);
    c.restore();
  }
  function paintBlast(v,t,radius,size,rect) {
    if(t<.34)star(v.x,v.y,radius*(.15+t*.42),rect);
    const r=radius*(.18+.82*(2*t-t*t));
    for(let i=0;i<rays.length;i++) {
      const a=rays[i], offset=r*(i%2 ? 1 : .91);
      const px=v.x+offset*a[0], py=v.y+offset*a[1]-.1*radius*t;
      rect(px-size,py-size,size*2,size*2,'#f4571f');
      rect(px-size,py-size,size,size,i%3 ? '#fff9a2' : '#ffbe29');
      if(i%4===0)star(px,py,size,rect);
    }
  }
  function grenadeFX(q,v) {
    // 反推榴弹的抛物线，淡出短促的尾烟与火星。镜头移动时尾烟留在弹体经过的地方。
    if(Number.isFinite(q.vz))for(let n=10;n>0;n--) {
      const dt=n*.009;
      if(dt>=q.age)continue;
      const t=project(q.x-q.vx*dt,q.y-q.vy*dt,q.z-q.vz*dt-3.4*dt*dt);
      if(!t||t.d<.3||!(depthAt(t.x,t.y)>t.d))continue;
      const size=clamp(t.scale*.05*(1.15-n*.08),1,5);
      const off=Math.round(Math.sin(n*4+q.age*11)*size*(.68+n*.25));
      rect(t.x+off-size,t.y-size,size*2,size*2,n>5?'#44355161':'#ff802661');
      rect(t.x+off,t.y+size,size,size,n>5?'#fffba89c':'#ffec65');
    }
    const u=clamp(Math.round(v.scale*.017),1,4);
    if(!clipFX(v,14*u)) return;
    const x=v.x,y=v.y, pulse=Math.floor(q.age*18)%2;
    const box=(i,j,w,h,color)=>rect(x+i*u,y+j*u,w*u,h*u,color);
    box(-7,-4,14,8,'#ffb13158');box(-4,-7,8,14,'#fffca169');
    box(-6,-3,12,6,'#fff896');box(-3,-6,6,12,'#fff896');box(-4,-4,8,8,'#ffd143');
    box(-5,-3,10,6,'#221e40');box(-3,-5,6,10,'#221e40');
    box(-4,-2,8,4,'#ae2640');box(-2,-4,4,8,'#ae2640');
    box(-3,-3,6,5,'#ff4d34');box(-4,-1,8,2,'#ffd14f');
    box(-2,-3,4,1,'#ffec88');box(-3,-2,2,2,'#ffffff');
    box(-2,1,4,2,'#742044');box(-1,1,2,1,'#ffae30');
    for(let i=0;i<5;i++) {
      const a=rays[(i*4+pulse*2)%20];
      star(x+u*a[0]*(7+i),y+u*a[1]*(7+i),u*.63);
    }
    c.restore();
  }
  // 剑气在世界坐标中飞行。两条弧线属于同一弹体，只结算一次伤害。
  // 让剑光在准星周围淡出，所有攻击共用屏幕比例，横屏缩放时保持同一视野。
  function arcVisibility(x,y){
    const r2=((x-mid)**2+(y-H*.494)**2)/(H*H);
    return .024+.976*clamp((r2-.002)/.027,0,1);
  }
  // 刃口沿上升曲线收尖。逐段投影和测试墙深，避免摄像机转向或遮挡时贴在屏幕上。
  function waveFX(q,v) {
    if(q.age<.022 || v.d<.33)return;
    const power=q.heavy,reduced=still&&still.matches,age=q.age||0;
    const cos=Math.cos(q.a),sin=Math.sin(q.a),half=Sim.weapons.blade.halfWidth;
    const z=Sim.groundAt(world,q.x,q.y)+q.z,phase=reduced?0:Math.floor(age*30);
    const alpha=clamp((age-.047)*14,0,1)*clamp(q.life*13,0,1);
    if(!alpha)return;
    const turns=clamp(Math.round(v.scale*half*1.42),24,105);
    function shard(x,y,d,n){
      if(x-n<0||x+n>=W||y-n<0||y+n>=H||arcVisibility(x,y)<.5)return;
      for(let u=-n;u<=n;u++){
        if(depthAt(x+u,y)>d)rect(x+u,y,1,1,u?'#d6a3ff':'#ffffff');
        if(depthAt(x,y+u)>d)rect(x,y+u,1,1,Math.abs(u)>n*.5?'#d7aaff':'#ffffff');
      }
    }
    function arc(dir,ghost){
      const secondary=dir<0,weak=secondary&&!power;
      const back=ghost*Math.min(.285,age*1.9)+(secondary?.058:0);
      if(ghost&&v.d-back<.52)return;
      const gain=weak?.54:secondary?.72:1;
      const opacity=alpha*(ghost?.14:weak?.42:secondary?.59:.76);
      let prev=null;
      for(let i=0;i<=turns;i++) {
        const t=2*i/turns-1,curve=t*t;
        const reach=weak?.75:1,front=1-curve;
        // 横向和高度向相反两侧弯曲。主弧更饱满，细副弧在弹道中线上与之相交。
        const u=half*dir*(t+(secondary?.055:.23)*front)*reach*(1-ghost*.045);
        const lag=back+.135*curve;
        const height=z+(secondary?.158:.278)+((secondary?.657:.74)*t+.095*curve)*reach-ghost*.035*front;
        const pt=projectZ(q.x-sin*u-cos*lag,q.y+cos*u-sin*lag,height);
        if(!pt||pt.d<.25){prev=null;continue;}
        const dx=prev?pt.x-prev.x:0,dy=prev?pt.y-prev.y:0;
        const steps=Math.min(28,Math.max(1,Math.abs(dx),Math.abs(dy)));
        const w=clamp(pt.scale*(power?.055:.04)*gain*front,.68,power?8:6);
        for(let j=0;j<steps;j++){
          const x=Math.round(pt.x-dx*j/steps),y=Math.round(pt.y-dy*j/steps);
          if(x<0||x>=W||y<-32||y>H+32||depthAt(x,y)<=pt.d)continue;
          const focus=arcVisibility(x,y);
          c.globalAlpha=opacity*focus;
          if(ghost) {
            if(focus<.65)continue;
            rect(x,y-w*.62,1,Math.max(1,w*1.3),'#6233e9');
            rect(x,y-w*.25,1,Math.max(1,w*.54),'#e5acff');
          }else{
            // 透明外辉、深紫边、淡紫折光、白热刃线。
            if(focus>.26)rect(x,y-w*1.6,1,w*3.2,'#853ffa54');
            rect(x,y-w,1,w*2.1,'#7737ea');
            rect(x,y-w*.88,1,Math.max(1,w*1.64),'#c375ff');
            if(w>2&&focus>.28)rect(x,y-w*.66,1,Math.max(1,w*1.24),'#f4bcff');
            rect(x,y-w*.51,1,Math.max(1,w*.9),'#fffaff');
            if(w>2)rect(x,y+w*.65,1,Math.max(1,w*.19),'#b7a3ff');
            // 细脊与飞屑不占用新的模拟弹体。
            const ripple=Math.sin(t*13+age*7);
            const strand=Math.round(y+w*(2.55+.68*ripple)*dir);
            if(!reduced && focus>.7 && w>1.7 && depthAt(x,strand)>pt.d){
              rect(x,strand,1,1,'#ce9aff');
              if((i*7+phase)%23===4)rect(x,strand-2,1,3,'#f4daff');
            }
          }
        }
        if(!ghost&&!reduced&&front>.08&&(i+phase)%11===3){
          const y=pt.y+Math.round((i%2?1:-1)*(1.4+(i%3))*w);
          shard(pt.x,y,pt.d,clamp(Math.round(w*.42),1,4));
        }
        prev=pt;
      }
    }
    c.save();
    if(!reduced&&power)arc(1,1);
    arc(-1,0);arc(1,0);
    c.globalAlpha=alpha;
    const center=projectZ(q.x,q.y,z+.122);
    if(center)shard(center.x,center.y,center.d,clamp(Math.round(center.scale*(power?.14:.086)),2,14));
    c.restore();
  }
  function slashFX(e,v,s) {
    // 自己的剑光直接画在武器层，避免叠一条不跟手的假轨迹。
    if(e.owner===s.player.id)return;
    const t=clamp(1-e.life/e.duration,0,1);
    const r=clamp(v.scale*e.radius,13,H*.54);
    if(t>=.78||!clipFX(v,r*1.15))return;
    const u=clamp(t/.52,0,1),end=-.63-u*1.93;
    const start=end+Math.min(1.63,u*1.93)*clamp((.78-t)*4,0,1);
    const n=Math.max(1,Math.ceil((start-end)*r*1.45));
    const opacity=clamp((.78-t)*3,0,.64);
    // 旁观时按像素沿圆周着色，不用直线拼出几段弦。
    for(const [color,m] of [['#692ee5',1],['#c58fff',.72],['#fffaff',.34]]){
      const width=r*(e.heavy?.061:.04)*m;
      for(let i=0;i<=n;i++){
        const k=i/n,a=start+(end-start)*k;
        const x=v.x+r*Math.cos(a),y=v.y+r*(.8+Math.sin(a));
        const span=Math.max(1,width*Math.sqrt(k)*(.83+.17*Math.sin(Math.PI*k)));
        c.globalAlpha=opacity*arcVisibility(x,y);
        rect(x-span*.5,y-span*.5,span+1,span+1,color);
      }
    }
    c.restore();
  }
  function detonationFX(e,v) {
    const t=clamp(1-e.life/e.duration,0,1);
    const r=clamp(v.scale*e.radius,18,H*.76);
    if(!clipFX(v,r*1.24)) return;
    c.globalAlpha=clamp((1-t)*2.7,0,1);
    const radius=r*(.16+.84*(2*t-t*t)), cy=v.y-r*.16*t;
    // 贴地的椭圆气浪先冲出爆心，炽热碎片在第三段下落。
    const wave=radius*1.03;
    for(let i=-Math.ceil(wave);i<=wave;i+=2) {
      const h=Math.sqrt(Math.max(0,wave*wave-i*i))*.28;
      for(const side of [-1,1]) {
        const x=v.x+i,y=v.y+side*h;
        rect(x,y-2,2,5,'#ff671d5c');rect(x,y-1,2,2,t<.5?'#fff5ad':'#ffc95add');
        if((i+Math.floor(t*16))%7===0)rect(x,y-5,2,2,'#fffcee');
      }
    }
    // 开花的火球和冲击环分离，中心很快变透明，让玩家能继续瞄准。
    for(let i=0;i<rays.length;i++) {
      const a=rays[i], k=i%2 ? .92 : 1;
      const x=v.x+radius*a[0]*k,y=cy+radius*a[1]*k*.66+r*(t*t*.46-t*.25);
      const size=clamp(r*.042*(1-t),1,7);
      rect(x-size,y-size,size*2,size*2,'#ec4325');
      rect(x-size,y-size,size,size,'#ffdd56');
      for(let m=1;m<5;m++) rect(x-a[0]*size*m,y-a[1]*size*m*.66,size,size,m<3?'#fff193':'#fe782380');
      if(!(i%3)) star(x,y,size);
      if(i%2 || t>.81) continue;
      const d=radius*(.38+.084*(i%5)), px=v.x+a[0]*d,py=cy+a[1]*d*.78-r*.11;
      const z=clamp(r*(.19-.185*t)*(1+.36*Math.sin(i*2.13)),2,34);
      const puff=(w,h,color)=>{
        rect(px-w,py-h*.57,2*w,h*1.14,color);
        rect(px-w*.58,py-h,w*1.16,h*2,color);
        rect(px-w*.82,py-h*.82,w*1.64,h*1.64,color);
      };
      puff(z,z,t<.36?'#b92e3b':'#2525429c');
      puff(z*.85,z*.88,t<.47?'#ff6026':'#6d4674aa');
      puff(z*.61,z*.66,t<.56?'#ffac20':'#ff80417d');
      if(t<.35) puff(z*.4,z*.42,'#fff581');
    }
    if(t<.28) star(v.x,cy,r*(.19-t*.6));
    c.restore();
  }
  const heroFX={grenade:grenadeFX,wave:waveFX,slash:slashFX,detonation:detonationFX};
  function bursts(s) {
    if (lastId !== s.map.id || lastTime > s.time || lastWave !== s.wave || lastRound !== s.round) {
      particles = []; marks.clear();
    }
    for (const a of s.actors) {
      if (a.dead && marks.has(a.id)) {
        for (let i = 0; i < 15 && particles.length<240; i++) {
          particles.push({x:a.x, y:a.y, z:.44, u: Math.cos(2.4*i), v:Math.sin(2.4*i),
            lift: .8 + (i%5)*.34, color: ['#fff6c7','#ff9542','#ffc62b','#efffff'][i%4], t: s.time});
        }
        marks.delete(a.id);
      } else if (!a.dead) marks.set(a.id, 1);
    }
    lastTime = s.time; lastId = s.map.id; lastWave = s.wave; lastRound = s.round;
    particles = particles.filter(q => s.time - q.t < .46);
    for (const q of particles) {
      const t = s.time - q.t;
      const v = project(q.x + q.u * t, q.y + q.v * t, q.z + q.lift * t - 4 * t * t);
      if (v && depth[v.x] > v.d) {
        const w = clamp(v.scale * (.085 - .14 * t),1,8);
        rect(v.x, v.y, w, w, q.color);
      }
    }
  }

  function bagMarker(s) {
    if(!s.pack||s.bomb)return;
    const owner=Sim.carrier(s),at=s.pack.drop||owner;
    if(!at||at===s.player)return;
    const v=projectZ(at.x,at.y,Sim.foot(s.map,at));
    if(!v||v.x<-12||v.x>=W+12)return;
    const base=Math.round(v.y-(owner?.90:.22)*v.scale);
    const color=owner?'#ffcd39':'#ff8237';
    if(!s.attack||Sim.visible(s.map,s.player,at)){
      if(!owner&&v.d<=depthAt(v.x,v.y-2)+.03){
        const side=clamp(Math.round(v.scale*.42),8,76);
        c.drawImage(Art.icon('bomb'),v.x-(side>>1),v.y-side,side,side);
      }
      const y=clamp(base-18,32,H-28);
      const size=H<230?12:15;
      rect(v.x-size/2-2,y-3,size+4,size+5,'#16243f');
      rect(v.x-size/2-1,y-2,size+2,size+3,color);
      c.drawImage(Art.icon('bomb'),Math.round(v.x-size/2),y-1,size,size);
      rect(v.x-2,y+size+2,5,2,'#14263b');rect(v.x-1,y+size+2,3,1,color);
    }
  }
  function beacons(s) {
    bagMarker(s);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '12px Fusion, sans-serif';
    for (const site of s.map.sites) {
      if (s.bomb && site.name !== s.bomb.name) continue;
      const v = project(site.x, site.y, .94);
      if (!v || v.x < 12 || v.x > W - 12) continue;
      const y = clamp(v.y - 18, 42, Math.max(42,Math.min(H-25,horizon - 20)));
      rect(v.x-10, y-10, 20, 18, '#112544');
      rect(v.x-8, y-8, 16, 14, s.bomb ? '#ff4639' : '#ffbd34');
      rect(v.x-3, y+8, 6, 2, '#112544'); rect(v.x-1, y+10, 2, 2, '#112544');
      c.fillStyle = s.bomb ? '#fffbe2' : '#112544'; c.fillText(site.name, v.x, y-1);
      if (s.bomb && v.d < depthAt(v.x,v.y)) {
        const w = v.scale * .34;
        c.drawImage(Art.icon('bomb'), v.x-w/2, horizon+(eye-Sim.groundAt(s.map,site.x,site.y))*v.scale-w, w, w);
      }
    }
  }

  // 从与地面相同的逆投影采样预警。判定和画面共用范围、朝向、剩余时间和墙深。
  function hazardFloor(m) {
    if(m.shape==='orb')return;
    const beam=m.shape==='line',ring=m.shape==='ring',warn=m.state==='warn';
    const f=(m.x-tx)*dx+(m.y-ty)*dy, a=(m.y-ty)*dx-(m.x-tx)*dy;
    const u=(m.tx-m.x)*dx+(m.ty-m.y)*dy,v=(m.ty-m.y)*dx-(m.tx-m.x)*dy;
    const d2=Math.max(.00001,u*u+v*v),inv=1/d2;
    const radius=beam?m.width:ring?m.radius+m.width:m.radius;
    const near=Math.max(.05,Math.min(f,f+u)-radius),far=Math.max(f,f+u)+radius;
    if(far<=.05)return;
    const left=Math.min(a,a+v)-radius,right=Math.max(a,a+v)+radius;
    const hex=parseInt(Bosses.defs[m.id].color.slice(1),16);
    const color=((hex&255)<<16)|(hex&0xff00)|(hex>>>16),progress=clamp(1-m.left/m.duration,0,1);
    const glow=warn?Math.round(67+progress*57):146;
    const speed=progress*4,spacing=beam?Math.max(3,Math.sqrt(d2)*1.38):0;
    const dash=beam&&(m.id==='rhino'||m.id==='wolf');
    // 对可见地面逐像素还原真实坐标，预警能随楼梯起伏，也不会涂到墙面和课桌上。
    const x0=Math.max(0,Math.floor(mid+focal*left/(left<0?near:far)));
    const x1=Math.min(W-1,Math.ceil(mid+focal*right/(right<0?far:near)));
    for(let y=0;y<H;y++) {
      for(let x=x0,i=y*W+x;x<=x1;x++,i++){
        const z=zbuf[i];
        if(land[i]<0||z<near||z>far)continue;
        const h=z-f,b=(x+.5-mid)*z/focal-a;
        const edge=Math.min(.13,Math.max(.039,1.5*z/focal));
        const t=beam?clamp((h*u+b*v)*inv,0,1):0;
        const df=h-u*t,dl=b-v*t,dd=df*df+dl*dl;
        if(dd>radius*radius)continue;
        const r=Math.sqrt(dd);
        if(ring && r<m.radius-m.width)continue;
        const border=radius-r<edge||ring&&r<m.radius-m.width+edge;
        const band=beam?Math.abs((t*spacing-speed+6+r*(dash?1.2:.45))%1-.5)<.11 && r<radius*.78 :
          ring?Math.abs(m.radius-r)<edge*.55:Math.abs(r-radius*(1-progress))<edge*.75;
        if(border) pixels[i]=tint(0xff30100f,color,warn?123:171);
        else if(band)pixels[i]=tint(color,0xffffffff,201);
        else if(radius-r<edge*1.5||ring&&r<m.radius-m.width+edge*1.5)pixels[i]=color|0xff000000;
        else pixels[i]=tint(pixels[i],color,glow+(((h+b+progress)*6&3)===0?36:0));
      }
    }
  }
  // 三维两点之间的像素辉光。环形波、冲锋留下的火线和光束共用逐列深度裁剪。
  function energyLine(a,b,color,glow,width) {
    if(!a||!b||Math.min(a.d,b.d)<.2||Math.max(a.x,b.x)<0||Math.min(a.x,b.x)>=W||
        Math.max(a.y,b.y)<-12||Math.min(a.y,b.y)>H+12)return;
    const u=b.x-a.x,v=b.y-a.y,n=Math.max(Math.abs(u),Math.abs(v),1);
    const vertical=Math.abs(u)<Math.abs(v),r=clamp(Math.round((a.scale+b.scale)*width*.5),1,5);
    const coord=vertical?a.y:a.x,size=vertical?H:W;
    const low=Math.max(0,(vertical?v:u)>0?-coord-10:coord-size-10);
    const high=Math.min(n,(vertical?v:u)>0?size-coord+10:coord+10);
    for(let i=low;i<high;i++) {
      const f=i/n,x=Math.round(a.x+u*f),y=Math.round(a.y+v*f);
      if(y<-10||y>H+10||!(depthAt(x,y)>1/((1-f)/a.d+f/b.d)))continue;
      if(vertical) {
        const da=1/((1-f)/a.d+f/b.d);
        for(let j=-r*2;j<=r*2;j++)if(depth[x+j]>da)rect(x+j,y,1,1,Math.abs(j)>r?glow:color);
      } else {
        rect(x,y-r*2,1,4*r+1,glow);rect(x,y-r,1,2*r+1,color);
      }
      rect(x,y,1,1,'#fffde9');
    }
  }
  function dangerOrb(m,v) {
    const poison=m.id==='frog',w=clamp(Math.round(v.scale*.024),1,4);
    const angle=Math.atan2(m.ty-m.y,m.tx-m.x), cs=Math.cos(angle),sn=Math.sin(angle);
    const t=m.duration-m.left, pulse=Math.floor(t*15)%2;
    const light=poison?'#c8ff47':'#ffdf4d',glow=poison?'#75ff4166':'#ffb62162';
    for(let i=1;i<=8;i++) {
      const d=Math.min(i*.11,t*(m.speed||5));
      const px=m.x-cs*d,py=m.y-sn*d;
      deviceDot(px,py,.32+i*.011,.08-i*.006,i<4?light:glow);
      if(!(i%2))deviceDot(px-sn*.105,py+cs*.105,.28,.04,i>4?glow:'#ffffcc');
    }
    if(!clipFX(v,11*w))return;
    const box=(x,y,a,b,color)=>rect(v.x+x*w,v.y+y*w,w*a,w*b,color);
    box(-8,-3,16,6,glow);box(-3,-8,6,16,glow);
    if(poison) {
      // 两片紫色倒刺夹住发亮的毒芯。
      for(let j=-5;j<=5;j++) {
        const h=6-Math.abs(j);
        box(j,-h,1,h*2,'#351a61');
        if(h>1)box(j,1-h,1,h*2-2,'#8b32c7');
        if(h>2)box(j,2-h,1,h*2-4,light);
      }
      box(-1,-2,2,4,'#fffdef');
      for(let j=0;j<4;j++) {
        const a=rays[(j*5+Math.floor(t*20))%20];
        box(a[0]*7,a[1]*7,2,2,light);
      }
    } else {
      for(const side of [-1,1]) {
        const x=side>0?2:-9,y=pulse?-4:-6;
        box(x,y,7,4,'#283250');box(x+1,y+1,5,2,'#9ef9ff');
        box(x+2,y+1,3,1,'#ffffff');
      }
      box(-5,-2,10,5,'#2d193b');box(-3,-5,6,10,'#2d193b');
      box(-4,-1,8,3,light);box(-2,-4,4,2,'#ff8e19');box(-2,3,4,2,'#ff991b');
      box(-2,-1,1,2,'#341b43');box(1,-1,1,2,'#341b43');box(0,5,1,2,'#ffffd8');
    }
    c.restore();
  }
  function coldRay(m) {
    const t=clamp(1-m.left/m.duration,0,1);
    const vx=m.tx-m.x,vy=m.ty-m.y,d=Math.max(.001,Math.hypot(vx,vy));
    const count=58;
    let last=null,rail=null;
    for(let i=0;i<=count;i++) {
      const f=i/count,x=m.x+vx*f,y=m.y+vy*f;
      // 光束从鸮胸前发射，贴近玩家时稍向下降，直视时也能看出亮芯与两侧轨迹。
      const z=.29+.28*Math.max(0,1-f*2);
      const phase=f*37-t*25,u=Math.sin(phase)*.106,v=Math.cos(phase)*.119;
      const core=project(x,y,z), helix=project(x-vy*u/d,y+vx*u/d,z+v);
      energyLine(last,core,'#06ccff','#1787f369',.038);
      energyLine(rail,helix,'#209fec','#73f7ff64',.008);
      if(i%3===0)deviceDot(x+vy*u/d,y-vx*u/d,z-v,.063,'#abffff');
      last=core;rail=helix;
    }
  }
  function hazardBeam(m,t,color) {
    const vx=m.tx-m.x,vy=m.ty-m.y, d=Math.max(.001,Math.hypot(vx,vy));
    const dash=m.id==='wolf'||m.id==='rhino',count=dash?36:15;
    for(let i=0;i<=count;i++) {
      const f=i/count,x=m.x+vx*f,y=m.y+vy*f;
      for(const k of [-1,1]) {
        const off=m.width*k;
        deviceDot(x-vy*off/d,y+vx*off/d,.049,.022,(i+Math.floor(t*16))%5?color:'#fffddc');
      }
    }
  }
  function rushFX(s,m,t,color) {
    const b=s.bosses,act=b.attack,owner=s.actors.find(a=>a.id===b.owner);
    if(!act||!act.origin||!owner||!window.BossArt)return;
    const angle=act.angle,cs=Math.cos(angle),sn=Math.sin(angle),lightning=m.id==='wolf';
    const reach=Math.hypot(m.x-act.origin.x,m.y-act.origin.y);
    const dir=direction(owner,s.player),frame=BossArt.sprite(m.id,owner.stage,5,dir);
    // 只从已走过的直线上取两帧虚影，禁用动态效果时只保留冲锋方向标。
    if(!still||!still.matches)for(const n of [2,1]) {
      const d=.48*n;
      if(d>reach)continue;
      const v=project(m.x-cs*d,m.y-sn*d,0);
      if(!v)continue;
      const side=Math.round(v.scale*Sim.heightOf(owner));
      if(!clipFX(v,side*.53))continue;
      c.globalAlpha=n===1?.42:.19;
      c.drawImage(frame,v.x-Math.floor(side/2),v.y-side,side,side);
      c.restore();
    }
    for(const side of [-1,1]) {
      let last=null;
      // 外推的风刃从肩部卷到地面，当首领正对玩家冲来时也能辨认速度与方向。
      for(let j=0;j<=22;j++) {
        const u=j/22,flank=side*(.6+.4*Math.sin(Math.PI*u)+u*.096);
        const sidePos=lightning?flank+.072*Math.cos(j*2.6+t*28):flank;
        const span=.39-u*.94;
        const x=m.x+cs*span-sn*sidePos,y=m.y+sn*span+cs*sidePos;
        const v=project(x,y,.05+1.25*u);
        energyLine(last,v,lightning?'#9746ff':'#ff602b',lightning?'#7437e991':'#ff5a2396',.03);
        if(j%4===1)deviceDot(x-sn*side*.12,y+cs*side*.12,.05+u*1.28,.067,lightning?'#90daff':'#ffae24');
        last=v;
      }
      last=null;
      for(let i=0;i<14;i++) {
        const d=i*.14;
        if(d>reach+.18)break;
        const off=(m.width+.12*i+.034*Math.sin(t*22+i))*side;
        const x=m.x-d*cs-sn*off,y=m.y-d*sn+cs*off;
        const z=lightning?.28+.12*Math.sin(3.6*i+t*46):.19+.01*i;
        const v=project(x,y,z);
        energyLine(last,v,color,lightning?'#aa68ff68':'#ff802c68',.037);
        if(i%2===0) {
          deviceDot(x,y,.056+.22*((t*8+i*.31)%1),.102,lightning?'#7237bb9c':'#8c5847a8');
          deviceDot(x,y,.09+.2*((t*8+i*.31)%1),.074,lightning?'#dcbfff':'#ffcf72');
        }
        last=v;
      }
    }
  }
  // 附着在技能边缘的小精灵按原始像素绘制一次。剪裁在世界投影后执行，禁止碎片透墙。
  const fleckCache=Object.create(null);
  const fleckArt={
    wolf:['#5126a3','#a260ff','#70e4ff','#ffffff',
      '.....11../....131../...1331../..1341.../.1344111./.1334431./.111341../...141.../..131..../..11.....'],
    rhino:['#45253e','#9a4240','#ed7743','#ffd176',
      '........./..1111.../.144431../14333331./14332221./13322221./.122221../..1111.../........./.........'],
    bear:['#aa1c36','#ff481f','#ffac1b','#fff990',
      '....1..../....21.../...1321.1/1..132122/213332121/123343321/123443321/.1344331./..13331../...111...'],
    queen:['#a85120','#ff971c','#ffda32','#fff6af',
      '..11111../.1444431./143333331/143222331/1432.2331/1332.2331/133222331/133333331/.1333331./..11111..'],
    frog:['#19594b','#42b951','#9cee38','#f8ff94',
      '........./..11111../.1344331./134433221/133332221/133322221/122222221/.1222231./..11111../.........'],
    owl:['#1a56b5','#388aff','#44ebff','#edffff',
      '....1..../...141.../...1431../..14431../.1344321./.1344321./.1343221./.1343221./..13321../..11111..']
  };
  function fleck(id,v,r) {
    if(!v||v.d<.25||v.x<-26||v.x>W+26||v.y<-30||v.y>H+30)return;
    const size=clamp(Math.round(v.scale*r),5,34);
    if(!clipFX(v,size*.62))return;
    if(!fleckCache[id]) {
      const cv=fleckCache[id]=document.createElement('canvas'),row=fleckArt[id];
      cv.width=9;cv.height=10;
      const ctx=cv.getContext('2d');
      row[4].split('/').forEach((line,y)=>{
        for(let x=0;x<line.length;x++)if(line[x]!=='.') {
          ctx.fillStyle=row[Number(line[x])-1];ctx.fillRect(x,y,1,1);
        }
      });
    }
    c.drawImage(fleckCache[id],v.x-Math.floor(size/2),v.y-Math.floor(size*.55),size,Math.round(size*1.11));
    c.restore();
  }
  function hazardRing(m,t,color) {
    const active=m.state==='live', fire=m.id==='bear', quake=m.id==='rhino';
    const count=clamp(Math.ceil(m.radius*19),48,H<200?98:144);
    const glow=fire?'#ff5a1d7a':quake?'#ff945573':'#992aff77';
    const rim=fire?'#ff6421':quake?'#fa8f48':'#8f5bff';
    const amount=m.radius;
    let last=null;
    for(let i=0;i<=count;i++) {
      const theta=tau*i/count, cs=Math.cos(theta),sn=Math.sin(theta);
      const x=m.x+amount*cs,y=m.y+amount*sn;
      const pulse=.5+.5*Math.sin(theta*15+t*42);
      const h=active?.08+(fire?.07:quake?.024:.093)*pulse:.04+t*.03;
      const v=project(x,y,h);
      if(active || (i+Math.floor(t*21))%6<4)energyLine(last,v,active?rim:color,glow,active?.027:.012);
      last=v;
      if(!v||!(depth[v.x]>v.d)||i%2)continue;
      const k=amount+(active?-.095:.08);
      const xx=m.x+cs*k,yy=m.y+sn*k;
      if(!active) {
        deviceDot(xx,yy,.055+.24*((t*2+i*.31)%1),.048,i%4?color:'#fffef6');
      } else if(fire) {
        deviceDot(xx,yy,h+.037,.145,'#fd521a8d');
        fleck('bear',project(xx,yy,h+.071+pulse*.05),.19+pulse*.083);
        deviceDot(xx,yy,h+.25*pulse,.034,'#fff41a');
      } else if(quake) {
        const lift=(t*6+i*.81)%1;
        fleck('rhino',project(xx,yy,h+lift*.21),.11+.082*lift);
        deviceDot(xx,yy,h+lift*.21+.09,.032,'#fff4b4');
      } else {
        deviceDot(xx,yy,h*.25,.065,'#bb74ff');
        if(i%4===0) {
          const spike=project(xx+cs*.11,yy+sn*.11,.17+.15*pulse);
          energyLine(v,spike,color,glow,.014);fleck('wolf',spike,.18+.08*pulse);
        }
      }
    }
  }
  function strikeZone(m,t,color) {
    const live=m.state==='live',venom=m.id==='frog',ice=m.id==='owl',bee=m.id==='queen';
    const glow=bee?'#ffca396b':ice?'#22adff76':'#ff56236d';
    const radius=m.radius;
    let prev=null;
    for(let j=0;j<rays.length;j++) {
      const [cs,sn]=rays[j],x=m.x+radius*cs,y=m.y+radius*sn;
      const phase=(t*(venom?5:2)+j*.32)%1;
      if(!live) {
        // 每片落区都有收束的十字准标和下落碎光，贴身时仍看得见边缘倒计时。
        deviceDot(x,y,.032,.055,j%4===0?'#fff':color);
        const next=1-t*.82;
        deviceDot(m.x+radius*cs*next,m.y+radius*sn*next,.034,.032,color);
        if(j%5===0) {
          const dir=1-t;
          const h=.12+.56*dir;
          deviceDot(x,y,h,.065,color);deviceDot(x,y,h+.04,.034,'#ffffff');
          if(!venom&&t>.2) {
            const d=radius*.61;
            const a=project(m.x+cs*d,m.y+sn*d,dir*2.9+.05);
            const b=project(m.x+cs*d,m.y+sn*d,dir*2.9+.34);
            energyLine(a,b,color,glow,.042);
            fleck(m.id,a,.172);
          }
        }
      } else if(venom) {
        const u=radius*(.22+.74*((j*7)%19)/19), px=m.x+cs*u,py=m.y+sn*u;
        const z=.05+phase*.24;
        deviceDot(px,py,z,.092*(1-.48*phase),'#146b4ab5');
        if(j%2===0)fleck('frog',project(px,py,z+.021),.13+.05*phase);
        else deviceDot(px,py,z+.021,.065,color);
        deviceDot(px,py,z+.038,.029,'#fffeb3');
        deviceDot(x,y,.03,.055,j%3?'#69e940':'#d9ff61');
      } else {
        const reach=radius*(.35+.65*(2*t-t*t));
        const px=m.x+cs*reach,py=m.y+sn*reach;
        const peak=.48+.32*Math.sin(j*3.5);
        const height=.07+peak*(1-t*t)*.84;
        if(ice && !(j%2)) {
          const a=project(px,py,.036);
          const b=project(px+cs*.115,py+sn*.115,height);
          energyLine(a,b,'#3cdfff',glow,.041);
          fleck('owl',b,.22);
          deviceDot(px,py,.11,.147,'#338effaa');
        } else if(!ice) {
          const h=height*(j%2?.48:.84);
          const a=project(px,py,.068),b=project(px+cs*.118,py+sn*.118,h);
          energyLine(prev,a,bee?'#ffbd27':'#fb6227',glow,.021);
          prev=a;
          if(bee) {
            if(j%3===0)fleck(m.id,b,.183);
            deviceDot(px,py,h,.089,'#fe8012');deviceDot(px,py,h+.034,.043,'#fff485');
          } else fleck(m.id,b,.24);
          if(!bee)fleck('bear',project(px,py,.14),.246);
        }
        deviceDot(x,y,.057+phase*.38,.062,color);
        deviceDot(x,y,.09+phase*.38,.027,'#fffbcc');
      }
    }
  }
  function hazardFX(s) {
    for(const m of s.bosses.marks) {
      const color=Bosses.defs[m.id].color,t=clamp(1-m.left/m.duration,0,1);
      if(m.shape==='line') {
        hazardBeam(m,t,color);
        if(m.state==='live'&&(m.id==='rhino'||m.id==='wolf'))rushFX(s,m,t,color);
      } else if(m.shape==='ring')hazardRing(m,t,color);
      else if(m.shape==='disc')strikeZone(m,t,color);
    }
  }
  function hazardMap(ctx,s,k) {
    ctx.save();
    for(const m of s.bosses.marks){
      const color=Bosses.defs[m.id].color;
      ctx.strokeStyle=color;ctx.fillStyle=color+'70';ctx.lineWidth=Math.max(1,2*m.width*k);
      ctx.beginPath();
      if(m.shape==='line'){
        ctx.globalAlpha=m.state==='warn'?.65:1;
        ctx.moveTo(m.x*k,m.y*k);ctx.lineTo(m.tx*k,m.ty*k);
      }else{
        ctx.globalAlpha=1;ctx.arc(m.x*k,m.y*k,Math.max(1,m.radius*k),0,tau);
        if(m.shape!=='ring')ctx.fill();
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // 亮起的位置就是本批落点。地面交叉纹按真实可见地板反投影，浮标用钻石/皇冠区分。
  function spawnMark(s,a) {
    const boss=!!a.bossId;
    const t=clamp((s.aiTime-a.warnAt)/(a.enterAt-a.warnAt),0,1);
    const v=project(a.x,a.y,0);
    if(!v||v.x<-v.scale||v.x>=W+v.scale||v.y<-v.scale*2||v.y>H+v.scale*.9)return;
    const ground=Sim.groundAt(world,a.x,a.y),radius=boss?1.12:.66;
    const side=(a.y-ty)*dx-(a.x-tx)*dy;
    const span=radius*focal/Math.max(.1,v.d-radius);
    const l=Math.max(0,Math.floor(v.x-span*2)),r=Math.min(W-1,Math.ceil(v.x+span*2));
    const h1=horizon+(eye-ground)*focal/Math.max(.08,v.d-radius);
    const h2=horizon+(eye-ground)*focal/(v.d+radius);
    const lo=Math.max(0,Math.floor(Math.min(h1,h2))-1),hi=Math.min(H-1,Math.ceil(Math.max(h1,h2))+1);
    const color=boss?0xffff4ce3:0xff1677fb;
    for(let y=lo;y<=hi;y++)for(let x=l,i=y*W+x;x<=r;x++,i++){
      if(Math.abs(land[i]-ground)>.05)continue;
      const depth=zbuf[i],u=(depth-v.d)/radius,b=((x-mid+.5)*depth/focal-side)/radius;
      const d=u*u+b*b;
      if(d>1)continue;
      const slash=Math.abs(Math.abs(u)-Math.abs(b))<.15&&d<.54;
      if(d>.75||slash)pixels[i]=tint(color,0xffe4fcff,slash?148:Math.floor(32+168*t));
      else pixels[i]=tint(pixels[i],color,115);
    }
  }
  function arrivalFX(a,v,s) {
    const boss=!!a.bossId;
    const t=clamp((s.aiTime-a.warnAt)/(a.enterAt-a.warnAt),0,1);
    const stillMode=still&&still.matches,scale=H/270;
    const twinkle=stillMode?1:Math.sin(t*tau*2);
    const unit=Math.max(1,Math.round(clamp(v.scale/(boss?22:30),1,3.5*scale)));
    const x=v.x,y=Math.round(v.y-v.scale*(boss?.51:.31)-unit*(2+twinkle));
    const size=unit*(boss?7:5);
    if(x+size<0||x-size>=W||y+size<0||y-size>=H||!maskDepth(Math.max(0,x-size),Math.min(W,x+size+1),v.d,Math.max(0,y-unit*3)))return;
    const edge='#241b40',body=boss?'#a623e2':'#e23a29',lit=boss?'#ff86f4':'#ffb936',white='#fff6dd';
    const draw=(a,b,w,h,col)=>rect(x+a*unit,y+b*unit,w*unit,h*unit,col);
    const beam=Math.round(v.scale*.34);
    c.globalAlpha=.17+t*.18;rect(x-2*unit,y,4*unit,Math.max(0,v.y-y),lit);
    for(let j of [-1,1])rect(x+j*size,v.y-beam,unit,beam,lit);
    c.globalAlpha=1;
    if(boss){
      draw(-6,-4,13,8,edge);draw(-1,-6,3,2,edge);
      for(const i of [-5,0,5]){draw(i-1,i?-5:-6,3,3,edge);draw(i,i?-4:-5,1,2,white);}
      draw(-5,-2,11,5,body);
      for(let i=-5;i<=5;i++){
        const y=-3+Math.min(Math.abs(i),5-Math.abs(i));
        draw(i,y,1,1,lit);
      }
      draw(-5,1,11,1,lit);draw(-1,-2,3,2,white);draw(0,0,1,1,white);
      draw(-4,4,9,1,edge);draw(-4,4,Math.max(1,Math.floor(9*t)),1,lit);
    }else{
      for(let i=-4;i<=4;i++){
        const w=4-Math.abs(i);draw(-w,i,w*2+1,1,edge);
        if(w>0)draw(1-w,i,2*w-1,1,body);
      }
      for(let i=-1;i<=1;i++){draw(i,i,1,1,white);draw(-i,i,1,1,white);}
      draw(-3,5,7,1,edge);draw(-3,5,1+Math.floor(6*t),1,lit);
    }
    const bottom=Math.round(v.y);
    rect(x-size,bottom-1,size*2+1,2,edge);rect(x-size+1,bottom-1,2*size-1,1,lit);
    c.restore();
  }
  function arrivalMap(s,ctx,k) {
    for(const a of s.arrivals||[]){
      if(!a.warning)continue;
      const x=Math.round(a.x*k),y=Math.round(a.y*k);
      if(a.bossId){
        ctx.fillStyle='#3b114a';ctx.fillRect(x-6,y-4,13,9);
        ctx.fillStyle='#ff70fa';ctx.fillRect(x-5,y-1,11,4);
        for(const d of [-5,-1,3])ctx.fillRect(x+d,y-4,3,4);
        ctx.fillStyle='#fff5c9';ctx.fillRect(x-2,y,5,1);
      }else{
        ctx.fillStyle='#5e1821';ctx.fillRect(x-3,y-3,7,7);
        ctx.fillStyle='#ffb73b';
        for(let d=-2;d<=2;d++){ctx.fillRect(x+d,y+d,1,1);ctx.fillRect(x+d,y-d,1,1);}
      }
    }
  }
  // 只保留上一视角的静态几何。地面预警另存一份干净底图，角色、弹道、相机和 HUD 仍逐帧更新。
  let backdrop=null,clean=null,tiles=null;
  function sameWorld(m) {
    const size=m.w*m.h;
    let same=!!tiles&&tiles.length===size;
    if(!same)tiles=new Uint32Array(size);
    for(let y=0,k=0;y<m.h;y++){
      const row=m.grid[y],floor=m.elev&&m.elev[y],kind=m.terrain&&m.terrain[y],steps=m.steps&&m.steps[y];
      for(let x=0;x<m.w;x++,k++){
        const tile=row[x]+(floor?floor[x]*1024:0)+(kind?kind[x]*65536:0)+(steps?(steps[x]+2)*1048576:0);
        if(tile!==tiles[k]){tiles[k]=tile;same=false;}
      }
    }
    return same;
  }
  function scenery(m,p,set,mode,marks) {
    const b=backdrop,unchanged=sameWorld(m);
    if(unchanged&&b&&m===b.m&&frame===b.frame&&mode===b.mode&&tx===b.x&&ty===b.y&&
      p.a===b.angle&&eye===b.eye&&horizon===b.horizon&&focal===b.focal&&
      (mode!=='bomb'||(b.ax===m.sites[0].x&&b.ay===m.sites[0].y&&b.bx===m.sites[1].x&&b.by===m.sites[1].y))){
      if(b.dirty)pixels.set(clean);
    }else{
      castWorld(m,p,set,mode);
      backdrop={m,frame,mode,x:tx,y:ty,angle:p.a,eye,horizon,focal,ax:m.sites[0].x,ay:m.sites[0].y,
        bx:m.sites[1].x,by:m.sites[1].y,dirty:false};
    }
    if(marks&&!backdrop.dirty){
      if(!clean||clean.length!==pixels.length)clean=new Uint32Array(pixels.length);
      clean.set(pixels);
    }
    backdrop.dirty=marks;
  }
  function scene(m, p, zoom, mode, s) {
    world=m;eye = Sim.eyeHeight(p)+Sim.foot(m,p);
    sight = Math.round(H * .494);
    dx = Math.cos(p.a); dy = Math.sin(p.a); tx = p.x; ty = p.y;
    focal = Math.max(W * .555, H * .79) * zoom;
    horizon = sight + Math.round((p.pitch || 0) * focal);
    const set = assets(m);
    const warnings=s&&s.arrivals&&s.arrivals.length&&s.arrivals[0].warning;
    scenery(m,p,set,mode,!!(warnings||s&&s.bosses&&s.bosses.marks.length));
    if(warnings)for(const a of s.arrivals){if(!a.warning)break;spawnMark(s,a);}
    if(s && s.bosses)for(const m of s.bosses.marks)hazardFloor(m);
    c.putImageData(frame, 0, 0);
    if(s && s.bosses)hazardFX(s);
  }

  function preview(el, id, mode) {
    surface(el, 216, 91);
    scene(Maps[id], Maps[id].spawn, 1, mode);
  }
  const shotLabels={head:'爆头',body:'身体',feet:'腿脚',hull:'机体',melee:'近战',
    blast:'爆炸',wave:'剑气',slash:'近斩'};
  // 只跟踪最近一次扳机的弹道，不加入战斗模拟。散弹的十五条线取实际散布和各自命中深度。
  function bulletStop(s,shot,ray) {
    const u=Math.cos(shot.shotAngle),v=Math.sin(shot.shotAngle);
    const rx=u-v*ray.x,ry=v+u*ray.x,rise=shot.shotPitch+ray.y;
    let d=ray.distance;
    if(!(d>0)) {
      d=Sim.rayStop(s.map,shot.shotX,shot.shotY,shot.shotEye,rx,ry,rise,40);
    }
    const contact=Number.isFinite(d);
    d=contact?Math.max(.095,d-.03):28;
    const pt=projectZ(shot.shotX+d*rx,shot.shotY+d*ry,shot.shotEye+d*rise);
    if(pt)pt.contact=contact;
    return pt;
  }
  const roundLight={
    ice:'#38feff',acid:'#b6fc50',fuse:'#ff6828',scatter:'#ff8bf0',shatter:'#87e8ff',mend:'#5dffbe',
    capBolt:'#bd95ff',capEmber:'#ff6828',capTide:'#66eeff',capBriar:'#94f558',capRime:'#8fffff',
    capStorm:'#c980fe',capPulse:'#77f7ff',capNet:'#c582ff',capSweep:'#ff9c55',capShell:'#66afff'
  };
  function bulletColor(s,shot) {
    const payload=shot.applied&&shot.applied.find(id=>roundLight[id]);
    if(payload)return roundLight[payload];
    if(Evolution.stage(s,shot.weapon))return Evolution.recipe(s,shot.weapon).color;
    if(shot.talent||shot.crit)return '#ffcd38';
    const levels=s.growth&&s.growth.levels;
    if(levels) {
      if(levels.burn)return '#ff7136';
      if(levels.chain)return '#53c8ff';
      if(levels.poison)return '#9bff59';
      if(levels.slow)return '#63eaff';
    }
    return shot.weapon==='sniper'?'#5cedff':shot.weapon==='frenzy'?'#df9dff':'#ffad2e';
  }
  function bulletSpark(pt,age,paint,strength,seed) {
    const t=clamp((age-.015)/.145,0,1);
    if(t<=0||t>=1||!pt.contact||!(depthAt(pt.x,pt.y)+.055>=pt.d))return;
    const radius=clamp(pt.scale*.23,8,22)*(strength*.24+.48);
    c.globalAlpha=clamp((1-t)*2.2,0,1);
    const n=3*strength;
    for(let j=0;j<n;j++) {
      const [u,v]=rays[(seed+j*7)%20], r=(.36+(j%4)*.22)*radius;
      const step=1-(1-t)*(1-t),x=Math.round(pt.x+u*r*step);
      const y=Math.round(pt.y+v*r*step+radius*(t*t*.73-t*.22));
      if(!(depthAt(x,pt.y)+.1>=pt.d))continue;
      rect(x,y,1,2,paint);rect(x,y-1,1,1,'#fffdf3');
      if(strength>1&&t<.6) rect(x-u*2,y-v*2,1,1,paint);
    }
    if(t<.26&&strength>1)star(pt.x,pt.y,strength*(1-3*t));
  }
  function bulletFX(s,ads,kick,mount) {
    const p=s.player,shot=p.lastShot;
    if(!shot||shot.weapon!==p.weapon||!Number.isFinite(shot.shotX)||s.phase!=='fight'||
      !Sim.weapons[shot.weapon].mag||shot.weapon==='launcher'||shot.weapon==='rocket')return;
    const age=s.time-shot.time;
    if(age<0||age>.16)return;
    const pellet=shot.pellets, paint=bulletColor(s,shot), glow=paint+'58';
    const heavy=shot.weapon==='hmg'||shot.weapon==='sniper'||shot.crit;
    const stage=Evolution.stage(s,p.weapon);
    const tip=stage&&window.EvoArt&&EvoArt.muzzlePoint?
      EvoArt.muzzlePoint(p.weapon,ads,kick,p.ammo,Evolution.route(s,p.weapon),stage):
      Art.muzzlePoint(p.weapon,ads?1:0,Math.round(kick*4*(ads?0:1)),Math.round(-kick*6+(ads?6:0)),p.ammo);
    const x=mount?mount.x+mount.w*tip.x/240:mid;
    const y=mount?mount.y+mount.h*tip.y/135:sight+H*.23;
    const rays=pellet||[shot];
    c.save();
    for(let i=0;i<rays.length;i++) {
      const ray=rays[i],end=bulletStop(s,shot,ray);
      if(!end||end.x<0||end.x>=W||end.y<0||end.y>=H)continue;
      const u=end.x-x,v=end.y-y;
      const head=Math.min(1,.42+age*(pellet?11+i%4:18)),tail=clamp(17*age-.56,0,1);
      if(tail<head) {
        const n=clamp(Math.ceil(Math.max(Math.abs(u),Math.abs(v))*(head-tail)),1,118);
        c.globalAlpha=clamp(1.45-13*age,0,1)*(pellet?.54:1);
        for(let k=0;k<=n;k++) {
          const f=tail+(head-tail)*k/n,px=Math.round(x+u*f),py=Math.round(y+v*f);
          if(!(depth[px]+.055>=1/((1-f)/.18+f/end.d)))continue;
          if(!pellet)rect(px,py-2,1,5,glow);
          rect(px,py,1,heavy?2:1,k<n*.7?paint:'#fffedb');
        }
      }
      bulletSpark(end,age,paint,pellet?1:heavy||shot.talent||shot.zone==='head'?4:2,i);
    }
    c.restore();
  }
  // 实弹在头部击出短促的金属碎光。取结算瞬间的坐标投影，碰到遮挡或转到身后时立即收起。
  const headRays=Array.from({length:12},(_,i)=>{
    const a=i*tau/12+.22;
    return {dx:Math.cos(a),dy:Math.sin(a),reach:[1,.67,.81,.58][i%4]};
  });
  const headCorners=[[1,0],[0,1],[-1,0],[0,-1]];
  function headBurst(s) {
    const q=s.headBurst;
    if(!q||s.player.dead||(s.phase!=='fight'&&s.phase!=='between'))return;
    const kill=q.kills>0,age=s.time-q.time,life=kill ? .30 : .175;
    if(age<0||age>=life)return;
    const v=project(q.x,q.y,q.z);
    if(!v||v.x<0||v.x>=W||v.d>depthAt(v.x,v.y)+.03||v.y<0||v.y>=H)return;
    const flat=still&&still.matches;
    const t=flat ? .41 : age/life,power=1-(1-t)*(1-t);
    const scale=H/270,max=kill?39:25;
    c.save();
    c.globalAlpha=flat ? .92 : Math.min(1,(1-t)*2.6);
    const dot=(x,y,size,color)=>{
      x=Math.round(x);y=Math.round(y);
      if(x<0||x>=W||depthAt(x,y)+.035<v.d||(x<mid+5&&x+size>mid-5&&y<sight+5&&y+size>sight-5))return;
      rect(x,y,size,size,color);
    };
    // 四枚破开的菱角先闪在落点外沿，再淡出。留出正中的瞄准点和原有命中叉。
    const rim=Math.max(8,Math.round((11+power*(kill?9:5))*scale));
    for(const [nx,ny] of headCorners){
      const half=Math.max(2,Math.round((kill?5:4)*scale*(1-.48*t)));
      for(let j=-half;j<=half;j++){
        const a=rim-Math.abs(j);
        const x=v.x+nx*a-ny*j,y=v.y+ny*a+nx*j;
        dot(x-1,y-1,3,'#57233a');
      }
      for(let j=-half+1;j<half;j++){
        const a=rim-Math.abs(j),x=v.x+nx*a-ny*j,y=v.y+ny*a+nx*j;
        dot(x-1,y-1,2,kill?'#ff6334':'#ff9b1c');
        dot(x,y,1,'#fff4a7');
      }
    }
    for(let i=0;i<headRays.length;i++){
      if((flat&&i%2)||(!kill&&i%3===1))continue;
      const {dx,dy,reach}=headRays[i];
      const r=(8+max*power*reach)*scale;
      const n=Math.round((flat?3:kill?11:7)*reach*(1-.77*t)*scale);
      const y0=v.y+(flat?0:(t*t*11-6*t)*scale);
      const edge=kill?'#ed4b29':'#e49920';
      for(let j=0;j<=n;j++){
        const x=v.x+(r-j)*dx,y=y0+(r-j)*dy;
        if(!j||j===n)dot(x-1,y-1,3,'#57223a');
        else if(!flat&&H>=225&&j<n*.7)dot(x-1,y-1,3,kill?'#ff5631':'#f48514');
        dot(x,y,2,j>n*.65?edge:'#ffbd26');
        dot(x,y,1,j>n*.5?'#ffec58':'#ffffdf');
      }
      if(!flat&&kill&&i%2===0&&t<.85){
        const x=v.x+dx*(r+7*scale),y=y0+dy*(r+9*scale);
        dot(x-1,y,3,'#b53033');dot(x,y-1,2,'#ffce45');dot(x,y,1,'#fffde8');
      }
    }
    c.restore();
  }
  function medalActive(s){
    return s.headMedal&&s.time-s.headMedal.time<.76&&(s.phase==='fight'||s.phase==='between');
  }
  // 下方的猫耳勋章独立于上一发子弹，连射下一枪时不会立刻消失。
  function headMedal(s) {
    if(!medalActive(s))return;
    const m=s.headMedal,t=s.time-m.time,flat=still&&still.matches;
    const lift=flat?0:Math.round(3*Math.max(0,1-t/.10)),k=H/270;
    const x=mid-(s.canHero||s.action?Math.round(H*.315):0),y=Math.round(H*.713)+lift;
    const size=Math.max(22,Math.round((flat?32:32+4*Math.sin(Math.PI*clamp(t/.17,0,1)))*k));
    const reach=Math.round((flat?33:20+13*clamp(t/.09,0,1))*k);
    const pair=(color,a,b,w,h)=>{
      const left=Math.round(a),top=Math.round(b),wide=Math.max(1,Math.round(w)),high=Math.max(1,Math.round(h));
      rect(x-left,y+top,wide,high,color);rect(x+left-wide,y+top,wide,high,color);
    };
    c.save();
    c.globalAlpha=flat?1:clamp((.76-t)/.17,0,1);
    // 两道金翼从勋章下展开，短炮命中多颗时也只画一枚。
    for(let i=0;i<2;i++){
      for(let j=0;j<6;j++) {
        const a=reach-(i*5+j*1.2)*k,b=(i*7+j-7)*k;
        pair('#191d39',a,b,a-6*k,2*k);
        if(j>0&&j<5)pair(j<2?'#fffbd5':j<4?'#ffcd32':'#ef6126',a-2*k,b,a-9*k,k);
      }
    }
    if(!flat&&t<.31){
      const gap=reach+Math.round(15*k*t/.31);
      pair('#ffaf30',gap,-2*k,3*k,3*k);pair('#fffad0',gap+3*k,-k,6*k,k);
      pair('#fff87a',gap-8*k,-10*k,2*k,2*k);
    }
    c.drawImage(Art.icon('headMedal'),x-Math.floor(size/2),y-Math.floor(size/2),size,size);
    const label=m.kills>1?'爆头 ×'+m.kills:'爆头',font=H<210?10:12;
    c.font=font+'px Fusion, sans-serif';c.textAlign='center';c.textBaseline='middle';
    const w=Math.ceil(c.measureText(label).width*.5)+5,ty=y+Math.round(size*.40);
    rect(x-w-2,ty-2,w*2+4,font+2,'#151831');
    rect(x-w,ty-3,w*2,font+4,'#151831');
    rect(x-w,ty-2,w*2,font+1,'#ac2440');
    rect(x-w,ty+font,w*2,1,'#ffbf34');
    c.fillStyle='#fffce6';c.fillText(label,x,ty+Math.floor(font*.46));
    c.restore();
  }
  function readHit(s,aim) {
    const p=s.player, last=p.lastShot;
    if (!last || (last.weapon!==p.weapon && last.weapon!=='rocket') || s.phase!=='fight') return;
    const age=s.time-last.time;
    if (age>.44) return;
    const special=last.weapon==='launcher'||last.weapon==='blade'||last.weapon==='rocket';
    const x=special?mid:mid+Math.round(last.x*focal), y=special?sight:sight-Math.round(last.y*focal);
    // 准星仍在正中，短暂的弹着点和命中叉标在真实散布落点。
    if (!last.zone) {
      if (!special && age<.14 && Sim.weapons[p.weapon].mag) {
        rect(x-1,y-1,3,3,'#1e2544');rect(x,y,1,1,'#ffbb76');
      }
      return;
    }
    const color=special?(last.heavy||last.zone==='blast'?'#ffbd32':'#6fffff'):
      last.zone==='head'?'#ffcb32':last.zone==='feet'?'#74e3ff':'#fffdf1';
    if(age<.145) {
      for (let i=4;i<=8;i++) for (const a of [-1,1]) for (const b of [-1,1])
        rect(x+a*i,y+b*i,2,2,special||last.zone==='head'?color:'#ff5239');
    }
    if(!last.damage && !last.absorbed) return;
    const count=last.hits>1?' ×'+last.hits:'';
    const msg=(last.heavy?'重击 · ':'')+shotLabels[last.zone]+count+(last.crit?' 暴击':'')+' '+last.damage;
    const fy=Math.round(sight-18-6*Math.min(1,age*6));
    c.save();
    c.globalAlpha=clamp((.44-age)*8,0,1);
    c.font='12px Fusion, sans-serif'; c.textBaseline='middle';c.textAlign='left';
    const badge=last.talent?Art.icon(last.applied&&last.applied[0]||last.talent):null;
    const width=Math.ceil(c.measureText(msg).width)+(badge?28:11);
    const fx=clamp(mid+20,4,W-width-3);
    rect(fx-1,fy-9,width+2,18,'#08152aee');
    rect(fx,fy-8,2,16,color);
    if(badge)c.drawImage(badge,fx+4,fy-8,16,16);
    c.fillStyle=badge?'#ffdf62':color; c.fillText(msg,fx+(badge?22:6),fy);
    c.restore();
  }
  function gunAndSight(s, aim, moving) {
    const p = s.player, zoomed = aim && !p.reload;
    const sniper = p.weapon === 'sniper' && zoomed;
    const charge=p.weapon==='blade'?clamp(p.bladeCharge/Sim.weapons.blade.chargeTime,0,1):0;
    const swing=p.lastShot&&p.lastShot.weapon===p.weapon&&p.lastShot.swingAt!=null?p.lastShot:null;
    const recoil=swing?clamp(1-(s.time-swing.swingAt)/swing.duration,0,1):
      Math.min(1,p.shot/(p.weapon==='blade'?.36:.105));
    if (!sniper) {
      const stride = moving && !aim ? Math.sin(s.time * 10) * 2.5 : Math.sin(s.time*2)*.75;
      const stage=Evolution.stage(s,p.weapon);
      const gesture=charge||swing&&recoil?{left:swing&&swing.left,heavy:swing&&swing.heavy,wind:swing&&swing.wind,charge}:null;
      const gun = stage ? EvoArt.weapon(p.weapon,p.reload,recoil,zoomed?1:0,p.ammo,p.reserve,Evolution.route(s,p.weapon),stage)
        :Art.weapon(p.weapon,p.reload,recoil,zoomed?1:0,p.ammo,p.reserve,gesture);
      const h = Math.ceil(Math.min(p.weapon==='blade'?H:H*1.07, W*.725)), w = Math.round(h*16/9);
      const x=Math.round(mid - w / 2 + stride), y=H-h+Math.round(Math.abs(stride)+1);
      bulletFX(s,zoomed,recoil,{x,y,w,h});
      c.drawImage(gun,x,y,w,h);
      if (window.Charms && Sim.weapons[p.weapon].mag) Charms.hang(c,s,x,y,w,h,zoomed,recoil);
    } else {
      const radius = Math.floor(H * .46),ice=Evolution.stage(s,'sniper');
      bulletFX(s,true,recoil,null);
      c.fillStyle = 'rgba(6,14,29,.95)'; c.beginPath(); c.rect(0,0,W,H); c.arc(mid,sight,radius,0,tau,true); c.fill('evenodd');
      c.strokeStyle = '#091933'; c.lineWidth = 3; c.beginPath(); c.arc(mid,sight,radius,0,tau); c.stroke();
      if(ice){
        c.strokeStyle=Evolution.recipe(s,'sniper').color; c.lineWidth=1; c.beginPath(); c.arc(mid,sight,radius-3,0,tau); c.stroke();
        for(const a of [-1,1])for(const b of [-1,1]){
          for(let n=0;n<5;n++)rect(mid+a*(16+n),sight+b*(16+n),2,2,Evolution.recipe(s,'sniper').color);
        }
      }
      rect(mid-radius,sight,2*radius,1,'#091933');
      rect(mid,sight-radius,1,2*radius,'#091933');
      for (let n=-4; n<=4; n++) {rect(mid + n*15,sight-3,1,7,'#091933'); rect(mid-3,sight+n*15,7,1,'#091933');}
    }
    // 先画近敌，再画准星、弹着和受击弧。跳跃散布变宽或近身重叠也由瞄准反馈优先。
    headMedal(s);
    alertHUD(s);
    if(charge>0){
      const width=Math.round(clamp(H*.21,38,70)),x=mid-width/2,y=sight+18;
      rect(x-2,y-2,width+4,9,'#142441');
      rect(x,y,width,5,'#435778');
      rect(x,y,width*charge,5,'#9751ed');
      rect(x,y,width*charge,2,'#f4bcff');
      for(let i=1;i<4;i++)rect(x+width*i/4,y,1,5,'#15243f');
      c.save();
      c.font='11px Fusion, sans-serif';c.textAlign='center';
      rect(mid-16,y+7,32,14,'#0d1d37da');
      c.fillStyle='#ffdd62';c.fillText('蓄力',mid,y+18);
      c.restore();
    }
    const landing = p.weapon === 'launcher' && Sim.launchAim(s);
    const target = landing ? landing.actor : Sim.target && Sim.target(s);
    const color = target ? '#ffdf35' : '#fffef0';
    const spread = clamp(Math.round(Sim.spread(p)*focal)+4,4,Math.floor(H*.37));
    const gap = Sim.weapons[p.weapon].mag ? spread : 6;
    if (!sniper || gap>=9) {
      for (const n of [-1,1]) {
        const x = mid + n*gap, y = sight + n*gap;
        rect(x-3,sight-2,7,4,'#0e1c36'); rect(mid-2,y-3,4,7,'#0e1c36');
        rect(x-2,sight-1,5,2,color); rect(mid-1,y-2,2,5,color);
      }
    }
    rect(mid-2,sight-2,4,4,'#13243e'); rect(mid-1,sight-1,2,2,target || sniper ? '#ff4828' : '#ffffff');
    if (landing && zoomed) {
      const v = project(landing.x,landing.y,landing.z);
      if (v && Math.abs(v.y-sight)>gap+6) {
        for (let i=-4;i<=4;i++) for (const sign of [-1,1]) {
          const y=v.y+(4-Math.abs(i))*sign;
          rect(mid+i-1,y-1,3,3,'#321e36');
        }
        for (let i=-4;i<=4;i++) for (const sign of [-1,1])
          rect(mid+i,v.y+(4-Math.abs(i))*sign,1,1,'#ffb534');
      }
    }
    readHit(s,aim);
    if(p.critFlash>0) {
      const offset=Math.round(8+6*clamp(p.critFlash/.25,0,1));
      for(const a of [-1,1]) for(const b of [-1,1]) {
        const x=mid+a*offset, y=sight+b*offset;
        rect(x-(a>0?5:1),y-1,7,3,'#8f3325');
        rect(x-1,y-(b>0?5:1),3,7,'#8f3325');
        rect(x-(a>0?5:0),y,6,1,'#ffdf36'); rect(x,y-(b>0?5:0),1,6,'#ffdf36');
        rect(x-1,y-1,2,2,'#fffede');
      }
    }
    if (p.flash > 0) {
      const angle = p.hurtAngle - p.a;
      c.lineWidth = 4; c.strokeStyle = '#ff5239'; c.beginPath();
      c.arc(mid, sight, H*.19, angle-Math.PI/2-.44, angle-Math.PI/2+.44); c.stroke();
    }
  }
  // 多弹头可在同一枪内触发几十次。合并相同效果同一路径的图像，优先保留不同种类和最近触发的。
  // 只限制绘制工作量，原事件数组、伤害结算、持续时间和武器随机流保持不变。
  function visibleEffects(list) {
    if(list.length<=16)return list;
    const seen=new Set(),kinds=new Set(),primary=[],rest=[];
    const cell=(x,y)=>Math.round(2*x)+','+Math.round(2*y);
    for(let i=list.length-1;i>=0;i--) {
      const e=list[i];
      if(e.life<=0)continue;
      const kind=e.kind+':'+(e.form||e.type||'');
      const beam=e.kind==='chain'||e.kind==='bounce'||e.kind==='thorns'||raysColor[e.kind];
      if(beam&&(!arcEnd(e.x,e.y,e.z,e.fromPlayer)||!arcEnd(e.tx,e.ty,e.tz,e.toPlayer)))continue;
      const key=kind+':'+cell(e.x,e.y)+(beam?'>'+cell(e.tx,e.ty):'');
      if(seen.has(key))continue;
      seen.add(key);
      const item={event:e,group:beam?0:e.kind==='eng'?1:2};
      (kinds.has(kind)?rest:primary).push(item);
      kinds.add(kind);
    }
    const result=[],budget=H>=225?[10,12,5]:[7,9,4];
    for(const items of [primary,rest])for(const it of items) {
      if(!budget[it.group])continue;
      budget[it.group]--;
      result.push(it.event);
    }
    return result.reverse();
  }
  function draw(s, width, height, aim, moving, quality) {
    const ratio = width / height;
    if (!Number.isFinite(ratio) || !(ratio > 0)) return;
    const h = quality || 270;
    const w = clamp(2 * Math.round(h * ratio / 2),2,960);
    surface(screen,w,h);
    const p = s.player;
    const viewer = p.dead ? (s.actors.find(a=>!a.dead && a.team===p.team) || p) : p;
    const zoom = aim && !p.dead && !p.reload && Sim.weapons[p.weapon].mag ? (p.weapon==='sniper' ? 2.75 : 1.43) : 1;
    scene(s.map,viewer,zoom,s.mode,s);
    const effects=s.mode==='survival'&&s.effects?visibleEffects(s.effects):null;
    const queue = [], far = [], buying=hasGates(s);
    denseField=s.mode==='survival'&&s.alive[1]>=20;
    tracerBudget=4;centerBar=-H;
    for (const a of s.actors) {
      if (a.dead || a === viewer) continue;
      const v = projectZ(a.x,a.y,Sim.foot(s.map,a));
      if (!v || v.x<=-v.scale || v.x>=W+v.scale) continue;
      if (buying && s.barriers.some(cut => (a.x-cut)*(viewer.x-cut)<0)) far.push([a,v]);
      else queue.push([a,v]);
    }
    if (buying) {
      far.sort((a,b)=> b[1].d-a[1].d);
      for (const pair of far) drawActor(pair[0],pair[1],s,viewer);
      gates(s);
    }
    if(s.mode==='survival') {
      queueDevices(s,queue);
      for(const a of s.arrivals||[])if(a.warning) {
        const v=project(a.x,a.y,0);
        if(v)queue.push([a,v,arrivalFX]);
      }
      if(s.bosses)for(const m of s.bosses.marks) {
        if(m.id==='owl'&&m.shape==='line'&&m.state==='live') {
          const z=Math.max(.1,Math.min((m.x-tx)*dx+(m.y-ty)*dy,(m.tx-tx)*dx+(m.ty-ty)*dy)+.01);
          queue.push([m,{d:z},coldRay]);
        }
        if(m.shape!=='orb')continue;
        const v=project(m.x,m.y,.33);
        if(v)queue.push([m,v,dangerOrb]);
      }
      if(s.xpOrbs) for(const orb of s.xpOrbs) {
        const v=project(orb.x,orb.y,0);
        if(v&&v.x>=-30&&v.x<W+30)queue.push([orb,v,xpFX]);
      }
      if(s.drops) for(const item of s.drops) {
        if(!supplies[item.kind] || item.life<=0) continue;
        const v=project(item.x,item.y,0);
        if(v) queue.push([item,v,supplyFX]);
      }
      if(effects) for(const e of effects) {
        if(e.life<=0 || (e.kind!=='blast'&&e.kind!=='detonation')) continue;
        const v=project(e.x,e.y,e.kind==='blast'?.44:e.z);
        if(v) queue.push([e,v,e.kind==='blast'?blastFX:detonationFX]);
      }
      if(s.projectiles) for(const q of s.projectiles) {
        if(q.kind!=='rocket' || q.life<=0) continue;
        const v=project(q.x,q.y,q.z);
        if(v) queue.push([q,v,rocketFX]);
      }
    }
    if(s.mode==='bio' && s.phase==='fight') for(const list of [s.projectiles,s.effects]) {
      if(!list) continue;
      for(const q of list) {
        if(!heroFX[q.kind] || q.life<=0) continue;
        // 斩击事件存的是挥剑起点，向前投影至刀刃扫过的平面，飞行物使用自身坐标。
        const v=q.kind==='slash'
          ?project(q.x+Math.cos(q.a)*q.radius*.67,q.y+Math.sin(q.a)*q.radius*.67,q.z)
          :project(q.x,q.y,q.z);
        if(v) queue.push([q,v,heroFX[q.kind]]);
      }
    }
    queue.sort((a,b)=> b[1].d-a[1].d);
    for (const pair of queue) {
      if(pair[2]) pair[2](pair[0],pair[1],s);
      else drawActor(pair[0],pair[1],s,viewer);
    }
    if(effects) for(const e of effects) {
      if(e.life<=0)continue;
      if(e.kind==='chain'||e.kind==='thorns'||e.kind==='bounce'||raysColor[e.kind])arcFX(e,effects!==s.effects);
      else if(e.kind==='eng')deviceFX(e);
    }
    bursts(s);
    if (s.mode === 'bomb') beacons(s);
    headBurst(s);
    if (!p.dead) gunAndSight(s,zoom>1,moving);
    if (!p.dead && p.mutation) mutationEdges(s);
    dangerEdges(s);
    if (s.freeze>0) frozenEdges(s.freeze);
  }

  let radarLayout=null,radarScene=null;
  function streets(ctx,m,k) {
    ctx.fillStyle = '#7794ab';
    for (let y=0;y<m.h;y++) for (let x=0;x<m.w;x++) {
      const type=m.terrain&&m.terrain[y][x];
      if(!m.grid[y][x]&&!type)continue;
      ctx.fillStyle=m.grid[y][x]?'#7794ab':type===1?'#e49c50':type===2?'#ffe289':type===3?'#4b91ab':
        m.elev[y][x]>=2?'#52588c':'#25486c';
      ctx.fillRect(Math.floor(x*k),Math.floor(y*k),Math.ceil(k),Math.ceil(k));
    }
  }
  function map(s) {
    const ctx=radar.getContext('2d'),m=s.map,p=s.player,k=150/Math.max(m.w,m.h);
    const ox=Math.round(80-m.w*k*.5),oy=Math.round(80-m.h*k*.5);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,160,160);
    if(window.Maps&&m===Maps[m.id]){
      if(m!==radarScene){
        if(!radarLayout)radarLayout=document.createElement('canvas');
        radarLayout.width=radarLayout.height=160;
        const layer=radarLayout.getContext('2d');
        layer.translate(ox,oy);
        streets(layer,m,k);
        radarScene=m;
      }
      ctx.drawImage(radarLayout,0,0);
      ctx.translate(ox,oy);
    }else{
      ctx.translate(ox,oy);
      streets(ctx,m,k);
    }
    if (s.mode === 'bomb') {
      if (hasGates(s)) for (const cut of s.barriers) {
        const x=Math.round(cut*k), len=Math.round((m.h-2)*k);
        ctx.fillStyle='#052b5d'; ctx.fillRect(x-2,k,5,len);
        ctx.fillStyle='#00e8ff'; ctx.fillRect(x-1,k,3,len);
        ctx.fillStyle='#f4ffff';
        for (let i=Math.floor(s.time*18)%9; i<=len-3; i+=9) ctx.fillRect(x-1,i+k,3,3);
      }
      ctx.font = '20px Fusion, sans-serif'; ctx.textAlign = 'center';
      for (const site of m.sites) {
        ctx.fillStyle = s.bomb && s.bomb.name === site.name ? '#ff634d' : '#ffde47';
        ctx.fillText(site.name,site.x*k,site.y*k+7);
      }
    }
    ctx.save();ctx.translate(p.x*k,p.y*k);ctx.rotate(p.a);
    ctx.fillStyle='#fff08349';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(28,-20);ctx.lineTo(28,20);ctx.fill();
    ctx.restore();
    if(s.arrivals)arrivalMap(s,ctx,k);
    if(s.mode==='survival'&&s.xpOrbs) for(const orb of s.xpOrbs) {
      const x=Math.round(orb.x*k), y=Math.round(orb.y*k);
      ctx.fillStyle='#05284d';ctx.fillRect(x-2,y-2,5,5);
      ctx.fillStyle=orbStyle(orb)[2];ctx.fillRect(x-1,y-1,3,3);
    }
    if(s.eng && s.eng.active)deviceRadar(ctx,s.eng,k);
    if(s.mode==='survival' && s.drops) for(const item of s.drops) {
      if(supplies[item.kind] && item.life>0) supplyRadar(ctx,item,k);
    }
    for (const a of s.actors) {
      if (a.dead) continue;
      if (a.kind==='elite') {eliteBadge(ctx,a.x*k,a.y*k,6);continue;}
      const r = a.kind === 'boss' || a.kind === 'mother' ? 5 : 3;
      ctx.fillStyle = a.bossId ? Bosses.defs[a.bossId].color : a.team===p.team ? '#53eaff' : (a.team===2 ? '#a5fe46' : '#ff6459');
      ctx.fillRect(a.x*k-r,a.y*k-r,r*2,r*2);
    }
    if(s.pack&&!s.bomb){
      const at=s.pack.drop||Sim.carrier(s);
      if(at&&(!s.attack||Sim.visible(m,p,at))){
        const x=Math.round(at.x*k),y=Math.round(at.y*k);
        ctx.fillStyle='#122448';ctx.fillRect(x-6,y-6,13,13);
        ctx.fillStyle=s.pack.drop?'#ff9839':'#ffd44c';ctx.fillRect(x-5,y-5,11,11);
        ctx.drawImage(Art.icon('bomb'),x-5,y-5,11,11);
        if(!s.attack&&s.pack.drop&&s.pack.runner!==-1){
          const mate=s.actors.find(a=>a.id===s.pack.runner&&!a.dead);
          if(mate){ctx.fillStyle='#fff89e';ctx.fillRect(mate.x*k-2,mate.y*k-6,5,2);}
        }
      }
    }
    if(s.bosses&&s.bosses.marks.length)hazardMap(ctx,s,k);
    ctx.translate(p.x*k, p.y*k); ctx.rotate(p.a);
    ctx.fillStyle = '#fff6b4'; ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-6,-6);ctx.lineTo(-4,0);ctx.lineTo(-6,6);ctx.fill();
    alertRim(ctx,s);
  }
  window.View = {preview:preview, draw:draw, map:map, direction:direction};
}());
