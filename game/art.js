/* 猫猫突击队 • 原创像素精灵。整数栅格绘制，静态图只生成一次。 */
(function () {
  'use strict';
  const ink = '#131b36', night = '#213357', navy = '#304d79', steel = '#5876a1';
  const sky = '#94b6ce', ice = '#cde8ee', white = '#fffbe7', teal = '#1dd2df';
  const brown = '#873930', rust = '#d76425', orange = '#ff9732', gold = '#ffce38', sun = '#fff77b';
  const rose = '#a32747', red = '#ea3544', pink = '#ff7957';
  const jade = '#14625a', grass = '#32b768', lime = '#95ed54', mint = '#dfff94';
  const sprites = Object.create(null), icons = Object.create(null);
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h || w;
    return c;
  }
  function pen(c) {
    const g = c.getContext('2d');
    function r(color, x, y, w, h) {
      g.fillStyle = color;
      g.fillRect(Math.round(x), Math.round(y), Math.round(w || 1), Math.round(h || 1));
    }
    // 切角矩形、阶梯线与扫描线填充，避免小画布的抗锯齿边缘。
    function b(color, x, y, w, h, k) {
      k = k || 1;
      r(color, x, y+k, w, h-2*k);
      for (let i=0; i<k; i++) {
        r(color, x+k-i, y+i, w-2*k+2*i);
        r(color, x+k-i, y+h-1-i, w-2*k+2*i);
      }
    }
    function l(color, x, y, x1, y1, t) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1-x), Math.abs(y1-y))));
      for (let i=0; i<=n; i++) r(color, x+(x1-x)*i/n, y+(y1-y)*i/n, t, t);
    }
    function p(color, pts) {
      let low = c.height, high = 0;
      for (let j=1; j<pts.length; j+=2) {
        low = Math.min(low, pts[j]);
        high = Math.max(high, pts[j]);
      }
      for (let y=Math.max(0, Math.ceil(low)); y<Math.min(high,c.height); y++) {
        const hits = [];
        for (let j=0, k=pts.length-2; j<pts.length; k=j, j+=2) {
          const y0=pts[k+1], y1=pts[j+1];
          if ((y0>y) !== (y1>y)) hits.push(Math.round(pts[k]+(pts[j]-pts[k])*(y-y0)/(y1-y0)));
        }
        hits.sort((a,d)=>a-d);
        for (let j=1; j<hits.length; j+=2) {
          if (hits[j]>hits[j-1]) r(color, hits[j-1], y, hits[j]-hits[j-1]);
        }
      }
    }
    return {r,b,l,p};
  }

  function paw(d, x, y, color) {
    d.b(color,x+2,y+4,8,5,2);
    d.r(color,x+4,y+3,4,3);
    d.r(color,x,y+2,2,3);
    d.r(color,x+3,y,2,3);
    d.r(color,x+7,y,2,3);
    d.r(color,x+10,y+2,2,3);
  }
  function shieldIcon(d, special) {
    const {p,b,r,l}=d;
    const hi=special?sun:white, mid=special?gold:teal, base=special?orange:steel;
    p(ink,[1,5,16,0,31,5,31,16,28,23,23,28,16,32,9,28,4,23,1,16]);
    p(base,[3,7,16,2,29,7,29,16,26,22,22,26,16,30,10,26,6,22,3,16]);
    p(mid,[3,7,16,2,29,7,27,17,23,22,16,27,9,23,5,18]);
    p(hi,[3,7,16,2,28,7,16,5,5,9,4,17]);
    p(special?rust:navy,[6,9,16,5,26,9,26,16,23,21,16,26,9,21,6,16]);
    p(special?orange:steel,[7,10,16,7,25,10,24,15,20,21,16,24,10,20,7,15]);
    p(special?gold:sky,[7,10,16,7,21,9,9,18,7,15]);
    if (special) {
      paw(d,10,12,brown);
      paw(d,10,11,white);
    } else {
      b(ink,10,13,12,6); b(ink,13,10,6,12);
      r(white,11,14,10,4); r(white,14,11,4,10);
    }
    l(white,6,6,9,5);
    r(white,24,6,2);
    r(white,4,2,1,5); r(white,2,4,5);
  }
  function bombIcon(d) {
    const {r,b,l}=d;
    b(ink,3,5,9,25,2); b(ink,20,5,9,25,2);
    b(ink,7,0,18,9,3); b(gold,9,2,14,6,2); b(ink,11,4,10,6);
    b(ink,1,7,30,24,3);
    for (const x of [3,12,21]) {
      b(rose,x,8,8,21);
      b(red,x,9,6,18); r(pink,x+1,9,4,2); r(white,x+1,9,2);
      r(pink,x+1,24,2,3); r(brown,x,27,8,2);
    }
    r(ink,1,14,30,8); r(steel,2,15,28,3); r(navy,2,18,28,3);
    b(ink,3,9,26,15,2); b(steel,4,10,24,13); r(ice,6,10,16);
    b(ink,5,11,22,11);
    for (const x of [7,19]) {
      r(gold,x,13,6,7); r(ink,x+2,14,2,5); r(white,x,13,4);
    }
    r(pink,15,15,2,2); r(pink,15,18,2,2);
    l(ink,8,23,13,28,3); l(ink,13,28,21,25,3);
    l(teal,9,23,14,28,2); l(teal,14,28,21,25,2);
    r(sun,26,2,2,4); r(sun,24,3,6,2);
  }
  // 感染猫头兼作模式徽章和怪物精灵。两个眼窝、不对称耳斑、露出的小虎牙。
  function infected(d, y, mother) {
    const {p,b,r,l}=d;
    p(ink,[2,y+17,2,y+2,6,y+2,12,y+7,20,y+7,26,y+2,30,y+2,30,y+17]);
    p(grass,[4,y+16,4,y+4,11,y+10,21,y+10,28,y+4,28,y+16]);
    p(rose,[5,y+13,5,y+7,10,y+12,22,y+12,27,y+7,27,y+13]);
    b(ink,0,y+9,32,20,6); b(ink,4,y+7,24,23,5);
    b(jade,2,y+10,28,17,5); b(jade,5,y+9,22,19,4);
    b(grass,2,y+10,27,16,5); b(lime,3,y+9,24,15,5);
    r(mint,8,y+10,5,2); r(mint,6,y+12,2,2);
    r(grass,14,y+9,2,4); r(grass,17,y+9,2,2); r(jade,24,y+12,2,2);
    for (const x of [5,19]) {
      b(ink,x,y+15,8,7,2); b(mother?red:gold,x+1,y+16,6,5);
      r(ink,x+3,y+16,2,4); r(white,x+1,y+16,2,2);
    }
    l(ink,6,y+13,12,y+16,2); l(ink,18,y+16,24,y+13,2);
    r(ink,14,y+20,4,2); b(ink,10,y+22,12,5);
    r(white,11,y+22,2,3); r(white,19,y+22,2,3);
    r(pink,14,y+25,4,2); r(jade,5,y+22,3,2);
    l(ice,18,y+7,22,y+11,2); l(white,18,y+11,22,y+7,2);
    if (mother) {
      p(ink,[7,y+1,13,y+4,16,y,19,y+4,25,y+1,23,y+10,9,y+10]);
      p(gold,[9,y+4,14,y+6,16,y+2,18,y+6,23,y+4,22,y+9,10,y+9]);
      r(red,15,y+6,2,2);
    }
  }
  function cartridge(d,x,y) {
    const {r,b}=d;
    b(ink,x,y,9,22,3); r(ink,x,y+8,9,14);
    b(rust,x+2,y+2,5,8,2); r(pink,x+3,y+3,2,5);
    r(orange,x+1,y+9,7,10); r(gold,x+2,y+9,4,10);
    r(white,x+2,y+10,2,8); r(sun,x+1,y+20,7);
  }
  function icon(id) {
    if (icons[id]) return icons[id];
    const c=canvas(32), d=pen(c), {r,b}=d;
    if (id==='survival'||id==='armor') shieldIcon(d,id==='survival');
    else if (id==='bomb') bombIcon(d);
    else if (id==='bio') infected(d,0,false);
    else if (id==='ammo') {
      cartridge(d,2,8); cartridge(d,12,2); cartridge(d,21,8);
    } else if (id==='coin') {
      b(ink,2,2,28,28,8); b(rust,4,4,24,24,7);
      b(gold,4,4,24,22,6); b(sun,5,5,21,19,6);
      b(rust,7,7,18,17,5); b(orange,8,9,16,15,4);
      paw(d,10,12,brown); paw(d,10,11,sun);
      r(white,6,6,2,6); r(white,4,8,6,2);
    } else gunIcon(d,id);
    return (icons[id]=c);
  }

  function gunIcon(d,id) {
    const {b,p,r,l}=d;
    if (id==='knife') {
      p(ink,[1,28,12,17,7,12,10,9,13,12,21,4,31,1,29,10,20,19,23,22,20,25,15,20,5,31]);
      p(ice,[14,13,22,6,29,3,27,10,19,18]); p(steel,[16,16,29,3,27,10,19,18]);
      l(white,15,13,22,6); l(orange,9,11,19,21,2); l(navy,3,27,12,18,2);
      return;
    }
    if (id==='claw') {
      for (const x of [1,10,19]) {
        p(ink,[x,29,x+2,14,x+11,3,x+7,17,x+6,29]);
        p(lime,[x+2,27,x+3,14,x+9,8,x+5,23]);
      }
      return;
    }
    const pistol=id==='pistol', mg=id==='mg', sniper=id==='sniper', a=pistol?5:4;
    p(ink,[a+2,17,a+9,17,a+7,26,a,26]); p(navy,[a+3,18,a+7,18,a+6,24,a+2,24]);
    r(steel,a+3,20,3); r(steel,a+2,22,3);
    if (!pistol) {
      b(ink,0,12,9,9); r(steel,1,13,6,4); r(navy,1,15,3,5);
      if (sniper) {
        b(ink,15,15,5,7); r(steel,16,18,3,3);
      } else if (mg) {
        b(ink,14,16,10,10,2); r(rust,15,18,8,6); r(gold,15,18,7,4);
        r(brown,17,18,1,4); r(brown,20,18,1,4);
      } else {
        p(ink,[14,17,20,17,23,24,17,26]); p(steel,[16,18,19,18,21,23,18,24]);
      }
      r(ink,20,13,12,4); r(steel,22,14,9); r(ink,29,12,3,6);
    }
    b(ink,6,11,pistol?20:18,8); r(steel,7,12,15,3); r(ice,8,12,11);
    r(navy,8,15,13,3); r(sniper?teal:orange,14,14,8,3);
    r(ink,16,15,1,2); r(ink,19,15,1,2);
    r(ink,9,14,2,2); r(ink,12,14,1,2);
    if (pistol) {r(ink,8,9,3,2);r(ink,22,9,2,2);r(ink,12,19,5,3);r(ink,16,18,2,3);}
    if (sniper) {
      b(ink,8,6,14,6); r(navy,9,7,11,3); r(teal,19,7,2,3); r(ice,10,7,5);
    } else if (mg) {
      b(ink,7,7,11,6); r(sky,9,9,7,2);
    }
  }

  // 队长与友军。围巾、耳朵和护目镜在战场上也能形成清晰的轮廓。
  function cat(d, hero) {
    const {p,b,r,l}=d;
    p(ink,[5,17,5,0,9,0,16,6,24,6,31,0,35,0,35,17]);
    p(orange,[7,14,7,2,17,10,23,10,33,2,33,14]);
    p(rose,[9,12,9,6,14,11,26,11,31,6,31,12]);
    b(ink,5,6,30,20,6); b(ink,9,12,22,16,4);
    b(rust,7,9,26,15,4); b(orange,8,10,24,14,4);
    b(white,9,21,22,4); r(white,13,24,14,2);
    b(white,15,20,10,5);
    for (const x of [8,28]) {
      r(rust,x,17,4,2); r(pink,x+1,20,2,1);
    }
    for (const x of [13,23]) {
      b(ink,x,16,4,6); r(white,x+1,17,1,1);
    }
    r(brown,18,20,4,1); r(brown,19,21,2,2);
    r(brown,17,23,2); r(brown,21,23,2);
    l(ink,6,20,3,19); l(ink,6,22,3,23); l(ink,33,20,36,19); l(ink,33,22,36,23);
    b(ink,6,2,28,13,6); b(ink,4,8,32,8,3);
    b(night,7,4,26,10,4); b(navy,8,4,22,8,4);
    r(steel,13,4,12,2); r(sky,12,5,5);
    for (const x of [4,31]) {
      b(ink,x,11,5,10); r(navy,x+1,13,3,6); r(steel,x+1,13,2,3);
    }
    r(ink,8,8,24,5); r(steel,8,9,24,2);
    const visor=hero?gold:teal;
    for (const x of [9,21]) {
      b(ink,x,7,10,8); b(hero?rust:navy,x+1,8,8,6);
      b(visor,x+1,8,8,5); r(hero?sun:ice,x+2,8,5);
      l(white,x+2,11,x+4,9); r(white,x+6,9);
    }
    r(ink,19,9,2,3);
  }
  function soldier(d, sniper) {
    const {r,b,l,p}=d;
    if (sniper) {
      p(ink,[2,27,6,10,13,2,26,2,34,10,38,27]);
      p(rose,[4,25,8,10,14,4,25,4,32,11,36,25]);
      p(night,[6,24,10,11,16,6,24,6,30,12,34,24]);
      l(red,8,12,15,5,2); r(red,14,4,10,2);
      b(ink,8,11,24,15,5); b(navy,10,13,20,9,3);
      b(ink,12,14,16,7); r(red,14,16,11,2);
      b(ink,19,11,11,11,3); b(rose,20,12,9,9,3);
      b(red,21,13,7,7,2); b(sun,22,14,4,4); r(white,22,14,2,2);
      r(steel,15,22,9); r(navy,17,24,5);
      return;
    }
    b(ink,7,4,26,23,6); b(ink,4,12,32,11,3);
    b(rose,9,6,22,18,5); b(red,9,6,20,14,4);
    r(pink,13,6,12,2); r(white,14,7,4);
    l(pink,10,11,12,9,2);
    r(rose,18,6,5,6); r(gold,19,6,3,6);
    b(ink,5,11,30,5); r(rose,7,12,26,2); r(pink,8,12,19);
    b(ink,9,15,22,10,3); b(navy,11,15,18,7,2);
    r(night,12,17,16,4); r(steel,13,15,12);
    l(gold,13,17,17,18,2); l(gold,21,18,25,17,2);
    r(sun,14,17,2); r(sun,25,17,2);
    for (const x of [6,31]) {
      r(red,x,16,3,5); r(pink,x,16,3);
    }
    b(ink,15,21,10,6); r(steel,17,22,6);
    for (const x of [17,19,21]) r(navy,x,23,1,2);
  }
  function riot(d) {
    const {b,r,l}=d;
    b(ink,3,14,29,24,4); b(steel,5,16,25,20,3); b(navy,6,17,23,19,2);
    r(ice,8,16,19); b(ink,8,18,19,7); r(teal,10,20,15,3);
    r(ice,10,20,10); l(white,12,22,14,20); l(white,16,22,18,20);
    r(ink,6,26,23,9);
    for (const x of [7,14,21]) {
      l(orange,x,31,x+3,28,3); l(sun,x,31,x+3,28);
    }
    r(red,31,25,5,5); b(ink,32,23,7,7); r(steel,34,24,3,2); r(orange,35,27,2);
  }
  function carriedGun(d, isLong, friendly) {
    const {b,r}=d;
    b(ink,5,27,27,6); r(steel,7,28,19,2); r(ice,12,28,10);
    r(navy,13,30,13,2); r(friendly?orange:red,16,29,7,2);
    r(ink,18,29,1,2); r(ink,20,29,1,2);
    b(ink,15,31,6,5); r(navy,16,32,4,3);
    if (isLong) {
      b(ink,13,25,12,4); r(steel,14,26,9); r(red,14,26,2,2);
      r(ink,0,28,10,4); r(sky,1,28,7); b(ink,0,26,5,7);
    } else {
      b(ink,4,26,7,7); r(steel,6,27,3); r(orange,6,29,3,2);
    }
    for (const x of [10,24]) {
      b(ink,x,30,6,5); r(friendly?orange:steel,x+1,31,4,2);
    }
  }
  function mech(d) {
    const {b,r,l}=d;
    for (const x of [1,28]) {
      b(ink,x,8,11,21,3); b(rose,x+1,10,9,15,2);
      b(red,x+1,10,8,10,2); r(pink,x+3,10,4,2);
      r(gold,x+1,15,9,3); r(sun,x+2,15,6);
      r(ink,x+3,12,5,2);
    }
    b(ink,6,2,28,24,5); b(rose,8,4,24,19,4);
    b(red,9,4,21,15,3); r(pink,12,4,13,2); r(white,12,5,4);
    for (const x of [5,29]) {
      l(ink,x,0,x,9,5); r(orange,x+1,2,3,9); r(gold,x+1,2,2,5);
    }
    b(ink,10,10,20,11,3); r(night,12,12,16,6); r(steel,14,11,11);
    l(red,12,13,17,15,3); l(red,20,15,25,13,3);
    l(sun,13,14,17,16,2); l(sun,21,16,25,14,2);
    b(ink,15,19,10,6); r(steel,16,20,8);
    for (const x of [17,19,21]) r(navy,x,21,1,3);
    b(ink,5,24,30,11,3); r(red,10,25,20,6);
    b(ink,16,24,8,8,2); b(orange,17,25,6,6); r(sun,18,26,4,3);
    for (const x of [0,26]) {
      b(ink,x,21,14,14,4); b(steel,x+2,23,10,10,3);
      b(ink,x+3,24,8,8,2); b(rust,x+5,26,4,4); r(sun,x+6,27,2,2);
      r(ice,x+5,23,4);
    }
  }
  function copter(d, f) {
    const {b,r,l}=d;
    const span=f%2?3:8;
    for (const x of [8,31]) {
      l(ink,x-1,18,x<20?14:23,25,4);
      r(ink,x-2,11,5,10); b(ink,x-5,15,11,6); r(red,x-4,16,9,3); r(pink,x-3,16,5);
      r(ink,x-span,11,span*2+1,3); r(ice,x-span+1,11,span*2-1); r(steel,x-1,12,3,2);
    }
    b(ink,7,17,26,15,5); b(red,9,19,22,10,3); r(pink,12,19,11,2);
    b(ink,11,21,18,8,2); b(navy,12,22,16,5); r(steel,14,22,8);
    b(red,16,21,8,8,2); b(gold,17,22,6,6); b(white,18,23,3,3);
    for (const x of [10,24]) {
      b(ink,x,30,6,6); r(steel,x+1,31,4); r(orange,x+2,33,2,2);
    }
  }
  function sprite(kind, frame, team) {
    const f=frame&3, key=kind+f+team;
    if (sprites[key]) return sprites[key];
    const c=canvas(40), g=c.getContext('2d'), d=pen(c), {b,r,l}=d;
    const bio=kind==='zombie'||kind==='mother', ally=team===0, big=kind==='boss';
    const color=bio?grass:ally?navy:red;
    const lift=f%2;
    if (kind==='drone') {
      g.translate(0,[2,3,4,3][f]); copter(d,f);
      return (sprites[key]=c);
    }
    for (let i=0; i<2; i++) {
      const x=(big?6:10)+i*(big?15:11), y=(f===2*i+1)?31:33, w=big?13:9;
      b(ink,x,y,w,7); r(navy,x+1,y+1,w-2,4);
      r(color,x+1,y+1,w-2,2); r(steel,x+2,y+4,w-4);
    }
    g.translate(0,lift);
    b(ink,7,23,26,12,3); b(color,9,24,22,9,2); r(night,13,26,14,8);
    if (big) mech(d);
    else if (bio) {
      g.save(); g.translate(4,0); infected(d,0,kind==='mother'); g.restore();
      for (let i=0; i<2; i++) {
        const x=i?27:3, y=f===i*2+1?25:27;
        b(ink,x,y,10,8,2); b(grass,x+1,y+1,8,6); r(lime,x+1,y+1,7,2);
        for (let n=0;n<3;n++) r(white,x+2+n*2,y+4,1,3);
      }
    } else {
      if (ally) {
        l(ink,0,23-lift,13,27,5); l(red,1,24-lift,13,28,3);
        cat(d,kind==='hero'); r(rose,11,26,18,3); r(red,13,26,12,2); r(pink,13,26,6);
        g.translate(0,2);
      } else soldier(d,kind==='sniper');
      if (kind==='shield') riot(d);
      else carriedGun(d,kind==='sniper',ally);
    }
    return (sprites[key]=c);
  }

  // 枪身沿纵深分段，枪管、照门与枪托共用消失点。缓存静态层，逐帧只合成位移与枪焰。
  const gunLayers=Object.create(null);
  const out=canvas(240,135), ctx=out.getContext('2d'), fx=pen(out);
  function flash(d,x,y,size) {
    const {p,r}=d;
    p(orange,[x-size,y-size+2,x-2,y-5,x+1,y-size-4,x+3,y-3,x+size,y-8,
      x+6,y,x+size+2,y+3,x+2,y+4,x-6,y+size,x-5,y+3,x-size-5,y+2,x-5,y-1]);
    p(sun,[x-size+5,y-size+5,x,y-3,x+1,y-8,x+3,y-1,x+8,y-4,
      x+4,y+1,x+7,y+3,x+1,y+3,x-3,y+6,x-3,y+2,x-9,y+1,x-3,y]);
    r(white,x-3,y-2,6,5);
    r(gold,x-13,y-4,3,2); r(sun,x+6,y-12,2,2); r(orange,x-8,y+9,2,2);
  }
  function sleeve(d,x,y,left) {
    const {b,p,r,l}=d;
    const dx=left?-15:19;
    p(ink,[x-9,y,x+8,y,x+23+dx,y+61,x-26+dx,y+61]);
    p(navy,[x-7,y,x+6,y,x+21+dx,y+61,x-24+dx,y+61]);
    p(steel,[x-7,y+3,x-4,y+7,x-13+dx,y+61,x-23+dx,y+61]);
    p(night,[x+1,y+13,x+8,y+10,x+20+dx,y+61,x+4+dx,y+61]);
    b(ink,x-11,y-9,23,25,5); b(rust,x-9,y-7,19,19,4);
    b(orange,x-9,y-7,16,17,4); r(gold,x-5,y-7,9,3);
    l(rust,x-6,y-2,x-2,y+2,2); l(rust,x-1,y-3,x+2,y,2);
    b(ink,x-12,y+7,24,11,3); b(night,x-10,y+9,20,7);
    r(steel,x-9,y+9,15,2); r(red,x-10,y+12,20,3); r(pink,x-9,y+12,11);
    r(ink,x+2,y+9,5,7); r(gold,x+3,y+11,3,3);
  }
  function longGun(d,id,ads) {
    const {b,p,r,l}=d;
    const mg=id==='mg', sniper=id==='sniper', accent=sniper?teal:mg?gold:orange;
    const trim=sniper?jade:mg?rust:brown;
    const end=mg?1.15:1;
    const px=(s,w)=>Math.round(120+(18+80*s)*(1-ads)+w*(.55+s));
    const py=(s,h)=>Math.round(80+45*s-ads*6+h*(.55+s));
    function beam(a,e,w,t,h,color,top,back) {
      const x=px(a,-w), x2=px(a,w), u=px(e,-w), u2=px(e,w);
      const y=py(a,t), y2=py(a,h), v=py(e,t), v2=py(e,h);
      p(ink,[x-2,y-2,x2+2,y-2,u2+2,v-2,u2+2,v2+2,u-2,v2+2,x-2,y2+2]);
      p(color,[x,y+1,u,v,u,v2,x,y2]); p(top,[x,y,x2,y,u2,v,u,v+1]);
      l(ice,x,y,u,v); r(ink,u-1,v-1,u2-u+2,v2-v+2);
      r(back,u,v,u2-u,v2-v); r(steel,u,v,u2-u);
    }
    function stripe(a,e,w,y,h,c) {
      p(c,[px(a,-w),py(a,y),px(e,-w),py(e,y),px(e,-w),py(e,y+h),px(a,-w),py(a,y+h)]);
    }
    sleeve(d,px(.42,-12),py(.42,18),true);
    sleeve(d,px(.9,2),py(.9,18),false);
    beam(0,.35,6,-4,4,night,steel,navy);
    beam(0,.08,8,-6,6,navy,sky,ink);
    beam(.08,.11,7,-5,5,accent,accent,trim);
    beam(.19,.24,7,-7,7,steel,sky,night);
    const a=sniper ? .36 : .26;
    beam(a,.69,11,-7,10,navy,steel,night);
    beam(a,.31+(sniper ? .1 : 0),12,-8,10,trim,accent,ink);
    if (mg) {
      beam(.52,.84,20,4,21,night,steel,navy);
    } else beam(.61,.76,8,8,32,night,navy,ink);
    beam(.58,end,mg?16:13,-9,11,navy,sky,night);
    stripe(.62,.95,mg?16:13,-7,4,accent);
    stripe(.67,.86,mg?16:13,-1,6,ink);
    stripe(.7,.84,mg?16:13,0,2,steel);
    beam(.38,.9,6,-12,-9,night,steel,night);
    for(let i=0;i<6;i++) {
      const k=.45+i*.065;
      l(ink,px(k,-5),py(k,-12),px(k,5),py(k,-12),2);
    }
    if (ads<.625) {
      // 护木的明暗槽和机械接缝，沿枪管透视方向逐渐加宽。
      stripe(.33,.56,10,-7,3,accent);
      for (let i=0;i<4;i++) {
        const k=.35+i*.058;
        stripe(k,k+.036,10,-3,8,steel);
        stripe(k,k+.018,10,-3,7,navy);
      }
      stripe(.58,.61,11,-6,12,steel);
      stripe(.73,.81,mg?16:13,2,2,sky);
      stripe(.64,.77,mg?16:13,6,2,steel);
    }
    if (sniper) {
      beam(.58,.93,5,-17,-8,navy,sky,ink);
      beam(.45,.89,7,-23,-11,navy,sky,ink);
      beam(.43,.54,10,-26,-9,navy,steel,night);
      beam(.68,.73,8,-25,-10,trim,accent,ink);
      const x=px(.89,0), y=py(.89,-17);
      b(ink,x-16,y-16,33,33,9); b(steel,x-14,y-14,29,29,8);
      b(night,x-13,y-12,27,26,7); b(ink,x-11,y-11,23,23,6);
      b(jade,x-9,y-9,19,19,6); b(teal,x-8,y-8,14,13,4);
      l(ice,x-6,y-1,x-1,y-6,2); r(white,x+3,y-6,2,2);
      r(ink,x-7,y,15); r(ink,x,y-7,1,15); r(red,x-1,y-1,3,3);
      if (ads<.5) {
        b(ink,x-4,y-21,10,7); r(steel,x-3,y-20,8,2); r(navy,x-2,y-18,6,2);
        r(ice,x-2,y-20,3); r(ice,x-6,y-14,9); r(white,x-7,y-13,3);
        stripe(.56,.68,8,-21,6,navy);
        stripe(.68,.73,8,-21,7,teal);
      }
    } else {
      const x=px(.79,0),y=py(.79,-15);
      b(ink,x-12,y-9,25,18,4); b(steel,x-10,y-7,21,14,4);
      b(night,x-9,y-5,19,12,3); b(ink,x-7,y-4,15,10,2);
      r(teal,x-6,y+1,4,2); r(teal,x+3,y+1,4,2); r(red,x-1,y,3,3);
      r(ice,x-5,y-7,11); r(ink,x-9,y+7,19,4);
    }
    beam(.98,1.35,11,0,16,night,steel,navy);
    // 机匣后盖、锁销和枪托上的双色防滑条。
    const face=px(end,0), top=py(end,-9);
    const width=mg ? 19 : 15;
    b(ink,face-width,top+2,width*2,8,2);
    r(navy,face-width+2,top+3,width*2-4,4);
    for(const n of [-1,1]) {
      r(sky,face+n*(width-4)-1,top+4,2,2);
    }
    r(ink,face-7,top+3,14,4);
    r(accent,face-5,top+4,10,2);
    const ledge=py(.98,0), rear=px(.98,0);
    r(sky,rear-13,ledge+1,26,2);
    r(ice,rear-12,ledge+1,9);
    for(let i=0;i<3;i++) {
      const k=1.07+i*.08;
      l(navy,px(k,-9),py(k,0),px(k,9),py(k,0),2);
    }
    if (mg) {
      // 外露弹链与可见的黄铜弹头，让机枪在小屏上也能与步枪区分。
      const x=px(.71,-14), y=py(.71,4);
      for(let i=4;i>=0;i--) {
        const a=x-i*5, f=y+i*i;
        b(ink,a-2,f-2,9,17,2); b(rust,a,f,5,13);
        r(gold,a,f+2,4,9); r(white,a,f+2,2,6);
        r(night,a-1,f+8,7,3); r(steel,a,f+8,4);
      }
    }
    if (ads<.5) {
      const x=px(.48,-16), y=py(.48,4);
      b(ink,x-3,y-2,14,13,3); b(orange,x-1,y,10,9,2);
      r(gold,x,y,7,2); r(rust,x,y+5,8,2);
    }
  }
  function pistol(d,ads) {
    const {r,b,l,p}=d;
    const x=Math.round(149-29*ads), y=Math.round(86-7*ads);
    const u=Math.round(185-65*ads), v=Math.round(103-10*ads);
    sleeve(d,u+2,v+24,false);
    p(ink,[u-15,v+5,u+12,v+5,u+15,v+33,u-9,v+33]);
    p(steel,[u-12,v+8,u-7,v+9,u-3,v+29,u-7,v+29]);
    b(ink,u-22,v+8,23,21,5); b(rust,u-20,v+10,19,17,4); b(orange,u-20,v+10,16,14,4);
    b(ink,u-22,v+9,17,10,3); b(orange,u-20,v+11,13,7,2); r(gold,u-18,v+11,9,2);
    r(rust,u-18,v+19,9,2); r(gold,u-16,v+21,7);
    p(ink,[x-10,y-2,x+8,y-2,u+15,v-1,u+15,v+20,u-15,v+20,x-10,y+11]);
    p(navy,[x-8,y,u-13,v,u-13,v+18,x-8,y+10]);
    p(steel,[x-8,y,x+7,y,u+12,v,u-13,v+1]);
    p(sky,[x-7,y,x-2,y,u-5,v,u-11,v]); l(white,x-8,y,u-13,v);
    p(orange,[x-8,y+2,u-13,v+3,u-13,v+9,x-8,y+6]);
    for(let i=0;i<3;i++) {
      const k=.55+i*.13, a=Math.round(x-8+(u-x-5)*k), h=Math.round(y+(v-y)*k);
      l(ink,a,h+2,a+1,h+7,2);
    }
    b(ink,x-2,y-4,5,5); r(red,x-1,y-3,3,2);
    b(ink,u-15,v-2,30,23,4); b(navy,u-13,v,26,19,3);
    b(night,u-11,v+4,22,15,2); r(steel,u-10,v+1,20,2);
    b(ink,u-9,v+6,18,12,3); paw(d,u-6,v+7,orange);
    for(const a of [u-13,u+4]) {
      b(ink,a,v-6,9,9); r(steel,a+1,v-5,7,2); r(teal,a+3,v-3,3,3);
    }
    r(ink,u-4,v-1,8,3); r(red,u-1,v-3,3,3);
    b(ink,u-28,v+9,17,22,5); b(rust,u-26,v+11,13,18,4);
    b(orange,u-26,v+11,11,15,4); r(gold,u-23,v+11,6,2);
    b(ink,u-25,v+7,19,11,4); b(orange,u-23,v+9,15,7,3);
    r(gold,u-20,v+9,9,2); r(white,u-19,v+9,5);
    l(rust,u-24,v+19,u-20,v+21,2); l(rust,u-24,v+23,u-20,v+25,2);
    b(ink,u-28,v+26,23,9,3); r(navy,u-25,v+28,18,3); r(pink,u-25,v+31,18,2);
  }
  function blade(d,amount) {
    const {p,b,l,r}=d;
    sleeve(d,188,126,false);
    const tilt=Math.round(amount*24);
    p(ink,[128-tilt/3,73+tilt,149-tilt/3,77+tilt*.6,180,101,171,112,139,91+tilt*.7]);
    p(ice,[132-tilt/3,76+tilt,148-tilt/3,79+tilt*.6,178,102,171,109,141,90+tilt*.7]);
    p(steel,[133-tilt/3,77+tilt,148-tilt/3,79+tilt*.6,178,102,174,105]);
    l(white,141,90+tilt*.7,169,108); l(teal,147,86+tilt*.6,166,100,2);
    l(ink,167,104,195,127,10); l(navy,171,107,195,126,5);
    l(ink,162,111,178,93,6); l(orange,164,112,179,95,3); l(sun,164,112,179,95);
    b(ink,169,109,27,20,6); b(rust,171,111,23,16,5); b(orange,171,111,22,13,5);
    r(gold,176,111,11,3); l(rust,178,113,181,117,2); l(rust,184,113,187,116,2);
    l(ink,170,112,180,119,5); l(orange,170,112,181,119,3);
  }
  function monster(d) {
    const {b,l,p,r}=d;
    p(ink,[174,107,192,103,230,175,173,175]); p(jade,[177,110,190,107,225,175,176,175]);
    p(grass,[179,114,186,112,198,172,178,172]);
    b(ink,157,99,44,27,9); b(jade,159,101,39,23,8); b(grass,160,101,34,19,7);
    for(let i=2;i>=0;i--) {
      const x=146+i*13,y=[90,81,85][i];
      l(ink,x+8,y+8,x+18,y+20,10); l(lime,x+9,y+9,x+19,y+20,7);
      b(ink,x+4,y+7,15,17,5); b(grass,x+6,y+9,11,13,4); b(lime,x+6,y+9,8,10,2);
      p(ink,[x-6,y,x+8,y+2,x+16,y+11,x+8,y+16,x+2,y+9]);
      p(white,[x-2,y+2,x+7,y+4,x+13,y+11,x+8,y+13]);
      l(ice,x+4,y+6,x+8,y+11,2); r(mint,x+11,y+14,3,2);
    }
    b(ink,148,109,24,14,5); b(grass,150,111,20,10,3); r(lime,154,111,11,3);
    p(ink,[144,98,154,103,162,112,152,118]); p(white,[147,102,153,106,158,112,153,115]);
  }
  function weaponLayer(id,ads) {
    const key=id+ads;
    if (!gunLayers[key]) {
      const c=canvas(240,174), d=pen(c);
      if(id==='knife') blade(d,ads);
      else if(id==='claw') monster(d);
      else if(id==='pistol') pistol(d,ads);
      else longGun(d,id,ads);
      gunLayers[key]=c;
    }
    return gunLayers[key];
  }
  function reloadClip(d,x,y,mg) {
    const {r,b}=d, w=mg?29:17;
    b(ink,x,y,w,43,3); b(navy,x+2,y+3,w-4,38);
    r(steel,x+3,y+4,4,35); r(orange,x+3,y+5,w-6,4); r(gold,x+4,y+5,w-8,2);
    for(let i=0;i<3;i++) r(ink,x+6+i*3,y+12,1,22);
    sleeve(d,x+5,y+33,true);
  }
  function weapon(id,phase,recoil,aim) {
    ctx.clearRect(0,0,240,135);
    const claw=id==='claw', melee=claw||id==='knife';
    const ads=melee ? 0 : Math.round((aim||0)*8)/8;
    const kick=recoil||0, load=Math.sin((phase||0)*Math.PI);
    const layer=weaponLayer(id,id==='knife'?Math.round(kick*8)/8:ads);
    if(melee) {
      if(claw) {
        ctx.save(); ctx.translate(240,6); ctx.scale(-1,1);
        ctx.drawImage(layer,Math.round(15*kick),0); ctx.restore();
      }
      if(kick>.3) {
        for(let i=0;i<(claw?3:1);i++) fx.p(claw?mint:white,[82+i*12,95,132+i*12,63,155+i*12,59,133+i*12,67]);
      }
      ctx.drawImage(layer,-Math.round(kick*54),-Math.round(kick*13));
      return out;
    }
    const dx=Math.round(kick*4*(1-ads)+load*10), dy=Math.round(-kick*6+load*22+ads*6);
    if(kick>.42) {
      const x=120+Math.round((id==='pistol'?27:16)*(1-ads));
      flash(fx,x,Math.round((id==='pistol'?84:79)+dy-ads*7),id==='mg'?15:12);
    }
    ctx.drawImage(layer,dx,dy);
    if(load>.15) reloadClip(fx,Math.round(70+69*phase),Math.round(144-51*load),id==='mg');
    return out;
  }
  window.Art={icon,sprite,weapon};
})();
