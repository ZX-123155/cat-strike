(function () {
  'use strict';
  const screen = document.getElementById('world');
  const radar = document.getElementById('radar');
  const pack = {}, tau = Math.PI * 2;
  let frame, pixels, depth, cols, c, W, H, mid, horizon, focal, eye, dx, dy, tx, ty;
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
    const sy = Math.min(160 / horizon, 306 / focal);
    for (let x = 0; x < W; x++) cols[x] = (Math.floor(center + (x - mid) * wide / mid) % 640 + 640) % 640;
    for (let y = 0; y <= horizon; y++) {
      const off = Math.max(0, 159 - Math.floor((horizon - y) * sy)) * 640;
      for (let x = 0, i = y * W; x < W; x++) pixels[i++] = set.sky[off + cols[x]];
    }
    const A = m.sites[0], B = m.sites[1];
    for (let y = horizon + 1; y < H; y++) {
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
  function drawActor(a, v, time, viewer) {
    const fixed = a.kind === 'boss' ? 1.5 : a.kind === 'mother' ? 1.09 : .89;
    const side = Math.min(H * 2.1, Math.max(3, Math.round(v.scale * fixed)));
    const left = v.x - Math.floor(side / 2), right = left + side;
    if (right < 0 || left >= W) return;
    const drone = a.kind === 'drone', elev = drone ? .34 + .06 * Math.sin(time * 4 + a.id) : 0;
    const bottom = Math.min(v.y - Math.round(v.scale * elev), horizon + side * .76), top = Math.floor(bottom - side);
    const guards = a.shield && Math.cos(Math.atan2(viewer.y-a.y,viewer.x-a.x)-a.a)>.36;
    const kind = a.kind === 'shield' && !guards ? 'grunt' : a.kind;
    const sprite = Art.sprite(kind, Math.floor(time * 7 + a.id) % 4, a.team);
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
      if (a.shot > 0 && a.team !== 2) star(v.x - side * .29, top + side * .68, side * .11);
      const y = top + (drone ? Math.round(side * .14) : 0) - 5;
      if (side >= 12) {
        const w = clamp(Math.round(side * .6), 10, 54);
        rect(v.x - w / 2 - 1, y - 1, w + 2, 4, '#122038');
        rect(v.x - w / 2, y, w * a.hp / a.maxHp, 2, accent);
        if (guards) rect(v.x - w / 2, y + 3, w * a.shield / 95, 1, '#75c7ff');
        if (a.kind==='mother' && time<a.protectedUntil) rect(v.x-w/2,y+3,w,1,'#c7ff97');
      }
      if (ally) {
        rect(v.x-3, y-5, 6, 2, accent); rect(v.x-1, y-3, 2, 1, accent);
      }
      c.restore();
    }
    if (a.charge > 0 && depth[v.x] > v.d) {
      const ex = v.x - side * .26, ey = top + side * .65;
      c.strokeStyle = 'rgba(252,36,56,' + (.95 - .5 * a.charge) + ')';
      c.lineWidth = 1; c.beginPath(); c.moveTo(ex,ey); c.lineTo(mid, H); c.stroke();
      star(ex, ey, 3);
    }
  }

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
      const y = clamp(v.y - 18, 52, horizon - 20);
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

  function scene(m, p, zoom, mode) {
    eye = .51 + (p.jump || 0);
    horizon = Math.round(H * .494);
    dx = Math.cos(p.a); dy = Math.sin(p.a); tx = p.x; ty = p.y;
    focal = Math.max(W * .555, H * .79) * zoom;
    const set = assets(m);
    skyAndGround(m,p,set,mode); walls(m,p,set);
    c.putImageData(frame, 0, 0);
  }

  function preview(el, id, mode) {
    surface(el, 216, 91);
    scene(Maps[id], Maps[id].spawn, 1, mode);
  }
  function gunAndSight(s, aim, moving) {
    const p = s.player, zoomed = aim && !p.reload;
    const sniper = p.weapon === 'sniper' && zoomed;
    const recoil = Math.min(1, p.shot / .105);
    if (!sniper) {
      const stride = moving && !aim ? Math.sin(s.time * 10) * 2.5 : Math.sin(s.time*2)*.75;
      const gun = Art.weapon(p.weapon, p.reload, recoil, zoomed ? 1 : 0);
      const h = Math.ceil(Math.min(H * 1.07, W * .725)), w = Math.round(h * 16 / 9);
      c.drawImage(gun, Math.round(mid - w / 2 + stride), H - h + Math.round(Math.abs(stride) + 1), w, h);
    } else {
      const radius = Math.floor(H * .46);
      c.fillStyle = 'rgba(6,14,29,.95)'; c.beginPath(); c.rect(0,0,W,H); c.arc(mid,horizon,radius,0,tau,true); c.fill('evenodd');
      c.strokeStyle = '#091933'; c.lineWidth = 3; c.beginPath(); c.arc(mid,horizon,radius,0,tau); c.stroke();
      rect(mid-radius,horizon,2*radius,1,'#091933');
      rect(mid,horizon-radius,1,2*radius,'#091933');
      for (let n=-4; n<=4; n++) {rect(mid + n*15,horizon-3,1,7,'#091933'); rect(mid-3,horizon+n*15,7,1,'#091933');}
    }
    const target = Sim.target && Sim.target(s);
    const color = target ? '#ffdf35' : '#fffef0';
    const spread = Math.floor(5 + 5 * recoil - (zoomed ? 2 : 0));
    if (!sniper) {
      for (const n of [-1,1]) {
        const x = mid + n*spread, y = horizon + n*spread;
        rect(x-3,horizon-2,8,5,'#0e1c36'); rect(mid-2,y-3,5,8,'#0e1c36');
        rect(x-2,horizon-1,6,2,color); rect(mid-1,y-2,2,6,color);
      }
    }
    rect(mid-2,horizon-2,4,4,'#13243e'); rect(mid-1,horizon-1,2,2,target || sniper ? '#ff4828' : '#ffffff');
    if (p.hit > 0) {
      for (let i=4;i<=8;i++) for (const a of [-1,1]) for (const b of [-1,1])
        rect(mid+a*i,horizon+b*i,2,2,'#ff5239');
    }
    if (p.flash > 0) {
      const angle = p.hurtAngle - p.a;
      c.lineWidth = 4; c.strokeStyle = '#ff5239'; c.beginPath();
      c.arc(mid, horizon, H*.19, angle-Math.PI/2-.44, angle-Math.PI/2+.44); c.stroke();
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
    scene(s.map,viewer,zoom,s.mode);
    const queue = [];
    for (const a of s.actors) {
      if (a.dead || a === viewer) continue;
      const v = project(a.x,a.y,0);
      if (v && v.x > -v.scale && v.x < W + v.scale) queue.push([a,v]);
    }
    queue.sort((a,b)=> b[1].d-a[1].d);
    for (const pair of queue) drawActor(pair[0],pair[1],s.time,viewer);
    bursts(s);
    if (s.mode === 'bomb') beacons(s);
    if (!p.dead) gunAndSight(s,zoom>1,moving);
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
      ctx.font = '20px Fusion, sans-serif'; ctx.textAlign = 'center';
      for (const site of m.sites) {
        ctx.fillStyle = s.bomb && s.bomb.name === site.name ? '#ff634d' : '#ffde47';
        ctx.fillText(site.name,site.x*k,site.y*k+7);
      }
    }
    for (const a of s.actors) {
      if (a.dead) continue;
      const r = a.kind === 'boss' || a.kind === 'mother' ? 5 : 3;
      ctx.fillStyle = a.team===p.team ? '#53eaff' : (a.team===2 ? '#a5fe46' : '#ff6459');
      ctx.fillRect(a.x*k-r,a.y*k-r,r*2,r*2);
    }
    ctx.translate(p.x*k, p.y*k); ctx.rotate(p.a);
    ctx.fillStyle = '#fff08349'; ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(28,-20);ctx.lineTo(28,20);ctx.fill();
    ctx.fillStyle = '#fff6b4'; ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-6,-6);ctx.lineTo(-4,0);ctx.lineTo(-6,6);ctx.fill();
  }
  window.View = {preview:preview, draw:draw, map:map};
}());
