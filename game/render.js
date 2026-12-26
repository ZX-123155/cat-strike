(function () {
  'use strict';
  const screen = document.getElementById('world');
  const radar = document.getElementById('radar');
  const pack = {}, tau = Math.PI * 2;
  let frame, pixels, depth, cols, c, W, H, mid, sight, horizon, focal, eye, dx, dy, tx, ty;
  const marks = new Map();
  let lastId, lastRound, lastWave, lastTime = 0, particles = [];
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));

  function pixelsOf(surface) {
    const data = surface.getContext('2d').getImageData(0, 0, surface.width, surface.height);
    return new Uint32Array(data.data.buffer);
  }
  function assets(m) {
    if (pack[m.id]) return pack[m.id];
    const walls = [], heights = [];
    for (const line of m.grid) for (const k of line) {
      if (!k || walls[k]) continue;
      walls[k] = pixelsOf(Textures.get(m.id, k));
      heights[k] = Textures.height(m.id, k);
    }
    return (pack[m.id] = {walls: walls, heights: heights,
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
      cols = new Int16Array(W);
    }
    c.imageSmoothingEnabled = false;
  }

  // Packed ABGR. Each pair of channels can be blended without floats or allocations.
  function tint(a, b, n) {
    return (0xff000000 | ((((a & 0xff00ff) * (256 - n) + (b & 0xff00ff) * n) >>> 8) & 0xff00ff) |
      ((((a & 0xff00) * (256 - n) + (b & 0xff00) * n) >>> 8) & 0xff00));
  }
  function skyAndGround(m, p, set, mode) {
    const wide = Math.atan(mid / focal) * 640 / Math.PI;
    const center = (p.a / Math.PI + 4) * 640;
    const sy = Math.min(160 / Math.max(1,horizon), 306 / focal);
    for (let x = 0; x < W; x++) cols[x] = (Math.floor(center + (x - mid) * wide / mid) % 640 + 640) % 640;
    for (let y = 0; y <= horizon && y < H; y++) {
      const off = Math.max(0, 159 - Math.floor((horizon - y) * sy)) * 640;
      for (let x = 0, i = y * W; x < W; x++) pixels[i++] = set.sky[off + cols[x]];
    }
    const A = m.sites[0], B = m.sites[1];
    for (let y = Math.max(0,horizon + 1); y < H; y++) {
      const d = eye * focal / (y - horizon);
      const stride = d / focal, sx = -dy * stride, sy = dx * stride;
      let fx = p.x + d * dx - mid * sx, fy = p.y + d * dy - mid * sy;
      const fade = Math.min(155, Math.floor(d * 4));
      for (let x = 0, i = y * W; x < W; x++, fx += sx, fy += sy) {
        const floor = set.floor[((fy * 64 & 63) << 6) + (fx * 64 & 63)];
        const row = m.grid[Math.floor(fy - .33)];
        let rgb = row && row[Math.floor(fx - .54)] ? tint(floor, 0xff673318, 80) : floor;
        if (mode === 'bomb') {
          const a = Math.max(Math.abs(fx - A.x), Math.abs(fy - A.y));
          const b = Math.max(Math.abs(fx - B.x), Math.abs(fy - B.y));
          const r = Math.min(a, b);
          if (r < 1.45) rgb = tint(rgb, a < b ? 0xff3369ff : 0xff41ddff, r > 1.36 ? 232 : 46);
        }
        pixels[i++] = tint(rgb, 0xffffe1bf, fade);
      }
    }
  }
  // Walk the ray through the grid. A taller facade behind a crate may remain visible.
  function walls(m, p, set) {
    for (let x = 0; x < W; x++) {
      const lateral = (x - mid + .5) / focal;
      const rx = dx - lateral * dy, ry = dy + lateral * dx;
      let u = Math.floor(p.x), v = Math.floor(p.y);
      const sx = rx > 0 ? 1 : -1, sy = ry > 0 ? 1 : -1;
      const ix = 1 / Math.abs(rx || 1e-10), iy = 1 / Math.abs(ry || 1e-10);
      let nx = (rx > 0 ? u + 1 - p.x : p.x - u) * ix;
      let ny = (ry > 0 ? v + 1 - p.y : p.y - v) * iy;
      let top = H, nearest = true;
      depth[x] = 100;
      for (let i = 0; i < m.w + m.h; i++) {
        const face = nx < ny;
        let d;
        if (face) {u += sx; d = nx; nx += ix;}
        else {v += sy; d = ny; ny += iy;}
        if (!m.grid[v] || u < 0 || u >= m.w) break;
        const k = m.grid[v][u];
        if (!k) continue;
        if (nearest) { depth[x] = d; nearest = false; }
        const h = set.heights[k], scale = focal / Math.max(.01, d);
        const a = horizon - (h - eye) * scale, b = horizon + eye * scale;
        if (a < top) {
          const hit = face ? p.y + d * ry : p.x + d * rx;
          let offset = (hit * 64) & 63;
          if (face ? rx < 0 : ry > 0) offset = 63 - offset;
          const tex = set.walls[k];
          const fade = Math.min(150, Math.floor(Math.max(0, d - 1.5) * 4.7));
          const shade = face ? (sx > 0 ? 0 : 34) : (sy > 0 ? 56 : 22);
          const stop = Math.min(top, Math.ceil(b));
          const stride = 64 / (scale * h), start = Math.max(0, Math.floor(a));
          for (let y = start, j = y * W + x; y < stop; y++, j += W) {
            const row = clamp(Math.floor((y - a) * stride), 0, 63);
            const rgb = tex[(row << 6) + offset];
            pixels[j] = tint(shade ? tint(rgb, 0xff642111, shade) : rgb, 0xffffe4c4, fade);
          }
          top = start;
        }
        if (top <= 0 || d > 25 || horizon - (2 - eye) * scale >= top) break;
      }
    }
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
    let visible=false;
    for (let x=0; x<W; x++) {
      const lateral=(x-mid+.5)/focal;
      const rx=dx-lateral*dy;
      if (Math.abs(rx)<1e-6) continue;
      const d=(cut-tx)/rx;
      if (d<=.001 || d>=depth[x]-.0001) continue;
      const hit=ty+d*(dy+lateral*dx);
      // 跳过恰在实墙边缘或穿过箱子的幕段，防止斜视时出现亮边。
      const row=m.grid[Math.floor(hit)];
      if (!row || row[cut-1] || row[cut]) continue;
      if (!visible) {gatePixels.fill(0);visible=true;}
      const scale=focal/d, top=horizon-(1-eye)*scale;
      const start=Math.max(0,Math.floor(top)), stop=Math.min(H,Math.ceil(top+scale));
      const u=(Math.floor(hit*64)+24)&63, stride=64/scale;
      for (let y=start,j=y*W+x; y<stop; y++,j+=W) {
        const v=clamp(Math.floor((y-top)*stride),0,63);
        gatePixels[j]=gateTile[(v<<6)+u];
      }
    }
    if (visible) {
      fieldCtx.putImageData(gateImage,0,0);
      c.drawImage(field,0,0);
    }
  }
  function project(x, y, z) {
    const a = x - tx, b = y - ty, d = a * dx + b * dy;
    if (d < .09) return null;
    const scale = focal / d;
    return {x: Math.round(mid + (b * dx - a * dy) * scale), y: Math.round(horizon + (eye - z) * scale), d: d, scale: scale};
  }
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.floor(x), Math.floor(y), Math.round(w), Math.round(h));
  }
  function star(x, y, size) {
    const n = Math.max(1, Math.round(size));
    rect(x - n, y - n, n * 2, n * 2,'#ff9a2b');
    rect(x - n * 1.6, y - n / 2, n * 3, n, '#ffdb46');
    rect(x - n / 2, y - n * 1.6, n, n * 3, '#ffed78');
    rect(x - n / 2, y - n / 2, n, n, '#fff');
  }
  // 三类状态分别占用左身、脚下和右肩。沿用角色被墙遮挡后的裁剪区。
  function statusFX(a,left,top,side,time) {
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
  const muzzleOffset=[-.29,.38,.44,.38,0,-.38,-.44,-.38];
  let tracerBudget;
  function tracer(s,a,v,viewer,x,y) {
    const target=a.target==null?null:s.units[a.target];
    const mx=Math.round(x);
    if (!tracerBudget || !target || target.dead || a.heard || target.team===a.team ||
        v.d<1.8 || y<0 || y>=H || !(depth[mx]>v.d)) return;
    // 只画从可见枪口飞出的短段，不向玩家透露掩体后方的目标。
    const hit=target===viewer?{x:mid,y:sight+H*.17,d:0}:project(target.x,target.y,.33);
    if (!hit || !(depth[hit.x]>hit.d)) return;
    const span=Math.hypot(hit.x-x,hit.y-y);
    if(span<12) return;
    const reach=Math.min(34,span*.76), n=Math.ceil(reach*.48);
    const start=clamp(1-a.shot/.11,0,1)*(reach-n);
    const team=a.team===viewer.team, warm=team?'#3cd7ff':'#ff9227';
    tracerBudget--;
    for(let j=0;j<n;j++) {
      const t=(j+start)/span, u=Math.round(x+(hit.x-x)*t), w=Math.round(y+(hit.y-y)*t);
      if(depth[u]<v.d+(hit.d-v.d)*t) break;
      rect(u,w,1,j<n*.6?1:2,j<n*.6?warm:team?'#ceffff':'#fff6a6');
    }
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
    const sprite=big ? BossArt.sprite(a.bossId,a.stage,a.charge>0?4:a.shot>0?5:step,dir)
      : Art.sprite(kind,step,a.team,dir);
    const ally = viewer.team === a.team;
    const accent = ally ? '#60eaff' : a.team === 2 ? '#bcfa3d' : '#ff4945';
    const start = Math.max(0, left), end = Math.min(W, right);
    // Clip the sprite and its shadow to each contiguous group of visible columns.
    let x = start;
    while (x < end) {
      if (depth[x] < v.d) {x++; continue;}
      const first = x++;
      while (x < end && depth[x] >= v.d) x++;
      c.save(); c.beginPath(); c.rect(first, 0, x - first, H); c.clip();
      if (ally && v.d < 2) c.globalAlpha = clamp((v.d - .45) / 1.55, .14, 1);
      const shadow = drone ? .23 : .38;
      rect(v.x - side * shadow, v.y - side * .04, side * shadow * 2, Math.max(1, side * .08), '#09193869');
      rect(v.x - side * shadow * .69, v.y - side * .07, side * shadow * 1.38, side * .14, '#09193843');
      c.drawImage(sprite, left, top, side, side);
      if (a.flash > 0) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = .72;
        c.drawImage(sprite, left, top, side, side);
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      }
      if (side>=12 && (a.burn>0 || a.slow>0 || a.poison>0)) statusFX(a,left,top,side,time);
      const y = top + (drone ? Math.round(side * .14) : 0) - 5;
      if (a.healFx>0) healFX(a,v,top,side);
      if (a.suppression>0 && side>=15) pressure(a,v,top,side);
      if (warning[a.kind] && (a.charge>0 || a.shot>0)) elementFX(a,v,y,top,side,time);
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
    if (a.kind==='sniper' && a.charge > 0 && depth[v.x] > v.d) {
      const ex = v.x - side * .26, ey = top + side * .65;
      c.strokeStyle = 'rgba(252,36,56,' + (.95 - .5 * a.charge) + ')';
      c.lineWidth = 1; c.beginPath(); c.moveTo(ex,ey); c.lineTo(mid, H); c.stroke();
      star(ex, ey, 3);
    }
  }

  const rays = Array.from({length:20},(_,i)=>[Math.cos(i*tau/20),Math.sin(i*tau/20)]);
  function clipFX(v,radius) {
    const span=Math.ceil(radius);
    let x=Math.max(0,v.x-span), end=Math.min(W,v.x+span);
    // 合并相邻可见列，让光环、碎片、飞行弹和本体共用墙面深度。
    while(x<end && depth[x]<=v.d) x++;
    if(x>=end) return false;
    c.save(); c.beginPath();
    while(x<end) {
      if(depth[x]<=v.d) {x++;continue;}
      const first=x++;
      while(x<end && depth[x]>v.d) x++;
      c.rect(first,0,x-first,H);
    }
    c.clip();
    return true;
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
    if(onPlayer || Math.hypot(x-tx,y-ty)<.1) {
      return {x:Math.round(mid-H*.11),y:H+4,d:.09};
    }
    const v=project(x,y,Number.isFinite(z)?z:.35);
    if(!v || (v.x>=0 && v.x<W && depth[v.x]<=v.d)) return null;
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
  function arcFX(e) {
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
    const steps=clamp(Math.ceil(len*1.4),6,920);
    const bee=form==='mg',seeking=recipe&&bounce;
    const curve=seeking?Math.min(len*.62,H*.17)*(bee?1:.62)*e.lane:0;
    const head=clamp(.07+t*1.18,0,1);
    c.save();c.globalAlpha=clamp((1-t)*3,0,1);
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
      const depthAt=1/((1-f)/a.d+f/b.d);
      if(depth[x]<=depthAt) continue;
      if(Math.abs(vy)>Math.abs(vx)) {
        for(const k of [-2,-1,1,2]) {
          if(depth[x+k]>depthAt) rect(x+k,y,1,1,Math.abs(k)===2?glow:color);
        }
      } else {
        rect(x,y-3,1,7,glow);rect(x,y-1,1,3,color);
      }
      rect(x,y,1,1,repel?'#ffccd9':'#faffff');
      if((repel && (i===Math.round(t*steps) || (i%24===tick*3 && i>10))) ||
         (form==='rifle' && i===Math.round(head*steps))) {
        for(let k=1;k<7;k++) for(const sign of [-1,1]) {
          const px=Math.round(x+(nx*sign-vx/len)*k),py=y+(ny*sign-vy/len)*k;
          if(depth[px]>depthAt) rect(px,py,1,2,k<4?'#fff6e1':color);
        }
      }
    }
    if(seeking||form==='sniper'){
      const f=head,bend=4*f*(1-f);
      const v={x:Math.round(a.x+vx*f+nx*curve*bend),
        y:Math.round(a.y+vy*f+ny*curve*bend-(bee?Math.min(H*.11,len*.42)*bend:0)),
        d:1/((1-f)/a.d+f/b.d)};
      seeker(v,form,t,color);
    }
    if(!repel&&!recipe)arcSpark(a,color,glow);
    if(!seeking||head>.87)arcSpark(b,color,glow);
    c.restore();
  }
  function blastFX(effect,v) {
    const t=clamp(1-effect.life/.32,0,1);
    const radius=clamp(v.scale*.86,9,H*.53);
    const size=clamp(Math.ceil(v.scale*.055*(1-t)),1,7);
    if(!clipFX(v,radius*1.17+size*3)) return;
    c.globalAlpha=clamp((1-t)*2.5,0,1);
    if(t<.34) star(v.x,v.y,radius*(.15+t*.42));
    const r=radius*(.18+.82*(2*t-t*t));
    for(let i=0;i<rays.length;i++) {
      const a=rays[i], offset=r*(i%2 ? 1 : .91);
      const px=v.x+offset*a[0], py=v.y+offset*a[1]-.1*radius*t;
      rect(px-size,py-size,size*2,size*2,'#f4571f');
      rect(px-size,py-size,size,size,i%3 ? '#fff9a2' : '#ffbe29');
      if(i%4===0) star(px,py,size);
    }
    c.restore();
  }
  function grenadeFX(q,v) {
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
  function waveFX(q,v) {
    // 半宽 .8 的剑气与发射方向垂直；每一小段都重新投影，斜看时靠近的一侧更宽。
    const cos=Math.cos(q.a), sin=Math.sin(q.a);
    const count=clamp(Math.round(v.scale*1.6),20,124);
    const phase=Math.floor(q.age*18);
    let last=null;
    for(let i=0;i<=count;i++) {
      const t=i*2/count-1, arc=t*t;
      const point=project(q.x-sin*.8*t,q.y+cos*.8*t,q.z+.17*t+.21*arc-.065);
      if(!point || !(depth[point.x]>point.d)) {last=null;continue;}
      const w=clamp(point.scale*.083*(1.11-arc),1,10);
      const n=last?clamp(Math.max(Math.abs(point.x-last.x),Math.abs(point.y-last.y)),1,12):1;
      for(let j=0;j<n;j++) {
        const x=last?Math.round(point.x+(last.x-point.x)*j/n):point.x;
        const y=last?Math.round(point.y+(last.y-point.y)*j/n):point.y;
        if(!(depth[x]>point.d)) continue;
        rect(x,y-w*1.8,1,w*3.5,'#006aff60');
        rect(x,y-w,1,w*2.4,'#154894');
        rect(x,y-w*.76,1,w*1.64,'#11cadd');
        rect(x,y-w*.56,1,Math.max(1,w*.74),'#eaffff');
        rect(x,y+w*.22,1,Math.max(1,w*.36),'#63ffff');
      }
      last=point;
      if((i+phase)%9===0) {
        const y=point.y+(i%2?-1:1)*w*(2.2+((phase+i)%3));
        rect(point.x,y,1,w,'#bcffff');
        rect(point.x,y+w,1,1,'#edfaff');
      }
    }
  }
  function slashFX(e,v) {
    const t=clamp(1-e.life/e.duration,0,1);
    const r=clamp(v.scale*e.radius,13,H*.48);
    if(!clipFX(v,r*1.3)) return;
    c.globalAlpha=clamp((1-t)*3,0,1);
    const n=Math.ceil(r*2), extent=r*(.5+.45*t);
    for(let i=-n;i<=n;i++) {
      const f=i/n, d=f*extent, w=Math.max(1,r*(1-f*f)*.13*(1-t));
      const x=v.x+d,y=v.y-d*.44+r*(.08-.14*f*f);
      rect(x,y-w*2,1,w*4,'#1772ef85');rect(x,y-w,1,w*2,'#0decff');
      rect(x,y-w*.6,1,w*1.2,'#fafff9');
      if(Math.abs(f)<.63) {
        rect(v.x+d*.76,v.y+d-w*.5,1,w*1.3,'#18dfff');
        rect(v.x+d*.76,v.y+d-w*.3,1,w*.6,'#fffdea');
      }
    }
    for(let i=0;i<20;i+=2) {
      const a=rays[i], d=extent*(i%4?1.2:.61);
      star(v.x+a[0]*d,v.y+a[1]*d,clamp(r*.06*(1-t),1,5));
    }
    c.restore();
  }
  function detonationFX(e,v) {
    const t=clamp(1-e.life/e.duration,0,1);
    const r=clamp(v.scale*e.radius,18,H*.76);
    if(!clipFX(v,r*1.24)) return;
    c.globalAlpha=clamp((1-t)*2.7,0,1);
    const radius=r*(.16+.84*(2*t-t*t)), cy=v.y-r*.16*t;
    // 开花的火球和冲击环分离，中心很快变透明，让玩家能继续瞄准。
    for(let i=0;i<rays.length;i++) {
      const a=rays[i], k=i%2 ? .92 : 1;
      const x=v.x+radius*a[0]*k,y=cy+radius*a[1]*k*.66;
      const size=clamp(r*.042*(1-t),1,7);
      rect(x-size,y-size,size*2,size*2,'#ec4325');
      rect(x-size,y-size,size,size,'#ffdd56');
      if(!(i%3)) star(x,y,size);
      if(i%2 || t>.81) continue;
      const d=radius*(.43+.047*(i%5)), px=v.x+a[0]*d,py=cy+a[1]*d*.76-r*.06;
      const z=clamp(r*(.24-.23*t)*(1+.19*Math.sin(i*3)),2,36);
      const puff=(w,h,color)=>{
        rect(px-w,py-h*.57,2*w,h*1.14,color);
        rect(px-w*.58,py-h,w*1.16,h*2,color);
        rect(px-w*.82,py-h*.82,w*1.64,h*1.64,color);
      };
      puff(z,z,t<.48?'#ad2938':'#342e4e99');
      puff(z*.85,z*.88,t<.6?'#fa4c22':'#dc514673');
      puff(z*.61,z*.66,'#ff9f16');
      if(t<.54) puff(z*.4,z*.42,'#ffef69');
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
        for (let i = 0; i < 15; i++) {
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

  function beacons(s) {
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
      if (s.bomb && v.d < depth[v.x]) {
        const w = v.scale * .34;
        c.drawImage(Art.icon('bomb'), v.x-w/2, horizon+eye*v.scale-w, w, w);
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
    const start=Math.max(0,Math.ceil(horizon+eye*focal/far)),end=Math.min(H-1,Math.floor(horizon+eye*focal/near));
    const left=Math.min(a,a+v)-radius,right=Math.max(a,a+v)+radius;
    const hex=parseInt(Bosses.defs[m.id].color.slice(1),16);
    const color=((hex&255)<<16)|(hex&0xff00)|(hex>>>16),progress=clamp(1-m.left/m.duration,0,1);
    const glow=warn?Math.round(68+progress*43):136;
    for(let y=start;y<=end;y++) {
      const z=eye*focal/(y-horizon),scale=focal/z,h=z-f;
      const x0=Math.max(0,Math.floor(mid+scale*left)),x1=Math.min(W-1,Math.ceil(mid+scale*right));
      const edge=Math.min(.13,Math.max(.039,1.5/scale));
      for(let x=x0,i=y*W+x;x<=x1;x++,i++){
        if(depth[x]<z)continue;
        const b=(x-mid)/scale-a;
        const t=beam?clamp((h*u+b*v)*inv,0,1):0;
        const df=h-u*t,dl=b-v*t,dd=df*df+dl*dl;
        if(dd>radius*radius)continue;
        const r=Math.sqrt(dd);
        if(ring && r<m.radius-m.width)continue;
        const border=radius-r<edge||ring&&r<m.radius-m.width+edge;
        const band=beam?Math.abs((t*9-progress*3+4)%1-.5)<.08 && r<radius*.52 :
          ring?Math.abs(m.radius-r)<edge*.45:Math.abs(r-radius*(1-progress))<edge*.7;
        if(border) pixels[i]=tint(0xff30100f,color,172);
        else if(band)pixels[i]=tint(color,0xffffffff,201);
        else pixels[i]=tint(pixels[i],color,glow+(((h+b+progress)*6&3)===0?36:0));
      }
    }
  }
  function hazardFX(s) {
    for(const m of s.bosses.marks) {
      const color=Bosses.defs[m.id].color,live=m.state==='live';
      if(m.shape==='orb') {
        const v=project(m.x,m.y,.33);
        if(!v||v.x<0||v.x>=W||depth[v.x]<v.d)continue;
        const n=clamp(Math.round(v.scale*.064),1,10);
        rect(v.x-2*n,v.y-n,4*n,2*n,'#482241');
        rect(v.x-n,v.y-2*n,2*n,4*n,'#482241');
        rect(v.x-n,v.y-n,2*n,2*n,color);rect(v.x-n,v.y-n,n,n,'#fffce1');
      }else if(m.id==='owl'&&live) {
        for(let j=0;j<108;j++) {
          const x=m.x+(m.tx-m.x)*j/108,y=m.y+(m.ty-m.y)*j/108;
          deviceDot(x,y,.31,.105,color);deviceDot(x,y,.31,.036,'#f7ffff');
        }
      }else if(m.shape==='disc'||m.shape==='ring') {
        for(let j=0;j<rays.length;j++){
          const r=m.radius*(live&&m.shape==='disc'?.56+.44*(j%3)/2:1);
          const x=m.x+r*rays[j][0],y=m.y+r*rays[j][1];
          const h=live?.08+.12*Math.sin(j*2.1+9*m.left):.02;
          deviceDot(x,y,h,live?.048:.027,j%4===0?'#fff':color);
          if(m.id==='bear'&&live)deviceDot(x,y,.23+m.left*j%5*.05,.094,j%2?'#ff6438':'#ffee77');
        }
      }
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
  function scene(m, p, zoom, mode, s) {
    eye = Sim.eyeHeight(p);
    sight = Math.round(H * .494);
    dx = Math.cos(p.a); dy = Math.sin(p.a); tx = p.x; ty = p.y;
    focal = Math.max(W * .555, H * .79) * zoom;
    horizon = sight + Math.round((p.pitch || 0) * focal);
    const set = assets(m);
    skyAndGround(m,p,set,mode); walls(m,p,set);
    if(s && s.bosses)for(const m of s.bosses.marks)hazardFloor(m);
    c.putImageData(frame, 0, 0);
    if(s && s.bosses)hazardFX(s);
  }

  function preview(el, id, mode) {
    surface(el, 216, 91);
    scene(Maps[id], Maps[id].spawn, 1, mode);
  }
  const shotLabels={head:'爆头',body:'身体',feet:'腿脚',hull:'机体',melee:'近战',
    blast:'爆炸',wave:'剑气',slash:'重斩'};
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
    const color=special?(last.zone==='blast'?'#ffbd32':'#6fffff'):
      last.zone==='head'?'#ffcb32':last.zone==='feet'?'#74e3ff':'#fffdf1';
    if(age<.145) {
      for (let i=4;i<=8;i++) for (const a of [-1,1]) for (const b of [-1,1])
        rect(x+a*i,y+b*i,2,2,special||last.zone==='head'?color:'#ff5239');
    }
    if(!last.damage && !last.absorbed) return;
    const count=last.hits>1?' ×'+last.hits:'';
    const msg=shotLabels[last.zone]+count+(last.crit?' 暴击':'')+' '+last.damage;
    const fy=Math.round(sight-18-6*Math.min(1,age*6));
    c.save();
    c.globalAlpha=clamp((.44-age)*8,0,1);
    c.font='12px Fusion, sans-serif'; c.textBaseline='middle';c.textAlign='left';
    const badge=last.talent?Art.icon(last.round||last.talent):null;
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
    const recoil = Math.min(1, p.shot / (p.weapon==='blade' ? .36 : .105));
    if (!sniper) {
      const stride = moving && !aim ? Math.sin(s.time * 10) * 2.5 : Math.sin(s.time*2)*.75;
      const stage=Evolution.stage(s,p.weapon), model=stage?EvoArt:Art;
      const gun = model.weapon(p.weapon, p.reload, recoil, zoomed ? 1 : 0, p.ammo, p.reserve,
        Evolution.route(s,p.weapon),stage);
      const h = Math.ceil(Math.min(H * 1.07, W * .725)), w = Math.round(h * 16 / 9);
      const x=Math.round(mid - w / 2 + stride), y=H-h+Math.round(Math.abs(stride)+1);
      c.drawImage(gun,x,y,w,h);
      if (window.Charms && Sim.weapons[p.weapon].mag) Charms.hang(c,s,x,y,w,h,zoomed,recoil);
    } else {
      const radius = Math.floor(H * .46),ice=Evolution.stage(s,'sniper');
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
    const queue = [], far = [], buying=hasGates(s);
    tracerBudget=4;
    for (const a of s.actors) {
      if (a.dead || a === viewer) continue;
      const v = project(a.x,a.y,0);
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
      if(s.drops) for(const item of s.drops) {
        if(!supplies[item.kind] || item.life<=0) continue;
        const v=project(item.x,item.y,0);
        if(v) queue.push([item,v,supplyFX]);
      }
      if(s.effects) for(const e of s.effects) {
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
    if(s.mode==='survival' && s.effects) for(const e of s.effects) {
      if(e.life<=0)continue;
      if(e.kind==='chain'||e.kind==='thorns'||e.kind==='bounce'||raysColor[e.kind])arcFX(e);
      else if(e.kind==='eng')deviceFX(e);
    }
    bursts(s);
    if (s.mode === 'bomb') beacons(s);
    if (!p.dead) gunAndSight(s,zoom>1,moving);
    if (s.freeze>0) frozenEdges(s.freeze);
  }

  function map(s) {
    const ctx = radar.getContext('2d'), m = s.map, p = s.player;
    const k = 150 / Math.max(m.w,m.h);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,160,160);
    ctx.translate(80-m.w*k*.5,80-m.h*k*.5);
    ctx.fillStyle = '#7794ab';
    for (let y=0;y<m.h;y++) for (let x=0;x<m.w;x++) {
      if (m.grid[y][x]) ctx.fillRect(Math.floor(x*k),Math.floor(y*k),Math.ceil(k),Math.ceil(k));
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
    if(s.bosses && s.bosses.marks.length)hazardMap(ctx,s,k);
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
    ctx.translate(p.x*k, p.y*k); ctx.rotate(p.a);
    ctx.fillStyle = '#fff08349'; ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(28,-20);ctx.lineTo(28,20);ctx.fill();
    ctx.fillStyle = '#fff6b4'; ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-6,-6);ctx.lineTo(-4,0);ctx.lineTo(-6,6);ctx.fill();
  }
  window.View = {preview:preview, draw:draw, map:map, direction:direction};
}());
