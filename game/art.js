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
  // 生存专精。保持 32 格轮廓，缩到手机上的商店按钮时仍能区分形状。
  const upgrades={
    chain({r,b,l,p}) {
      // 蓝色电极与折线金闪电，两个端点在缩图上也保留。
      for (const [x,y] of [[7,23],[24,8]]) {
        b(ink,x-7,y-7,15,15,5); b('#1565be',x-5,y-5,11,11,4);
        b(teal,x-4,y-4,8,8,2); b(white,x-3,y-3,5,5);
      }
      p(ink,[14,1,25,1,19,10,27,10,9,31,13,19,5,19]);
      p(orange,[15,3,22,3,16,12,23,12,12,25,16,17,8,17]);
      p(sun,[15,3,20,3,14,13,21,13,15,20,18,16,10,16]);
      l(white,16,4,12,12);r(ice,4,3,2,7);r(ice,2,5,6,2);
      r(teal,25,21,2,7);r(teal,23,23,6,2);
    },
    thorns({r,b,l,p}) {
      const berry='#a8286f', blush='#ff638a';
      p(ink,[0,4,10,8,16,0,22,8,32,4,28,15,32,21,24,23,16,32,8,23,0,21,4,15]);
      p(berry,[3,7,11,11,16,4,21,11,29,7,25,15,29,20,22,21,16,29,10,21,3,20,7,15]);
      p(blush,[3,7,11,11,16,4,21,11,29,7,23,15,9,16]);
      for(const x of [5,16,26]) r(white,x-1,x===16?6:9,2,2);
      p(ink,[7,13,16,9,25,13,23,20,16,26,9,20]);
      p(rose,[9,14,16,11,23,14,21,20,16,24,11,20]);
      p(white,[11,17,16,13,21,17,18,17,18,21,14,21,14,17]);
    },
    capacity({r,b}) {
      b(ink,2,8,22,23,3);r('#315375',4,11,18,17);
      for(const x of [4,10,16]){
        r(ink,x-1,2,7,15);r(orange,x,5,5,9);r(gold,x+1,3,3,8);
        r(white,x+1,5,1,5);r(ice,x,18,3,7);
      }
      b(ink,16,14,16,16,3);r('#57e28f',18,20,12,4);r('#57e28f',22,16,4,12);
      r(white,22,16,3,2);
    },
    magnet({r,b,l,p}) {
      // U 形磁铁，浅蓝极靴和两道磁力线。
      b(ink,2,5,28,26,8);r(ink,2,4,28,13);
      b(rose,4,7,24,22,7); b(red,4,8,22,19,6);
      r(ink,11,4,10,16);b(ink,11,12,10,11,3);
      r(pink,5,13,3,8);l(pink,6,20,10,24,2);r(white,5,15,2,5);
      for (const x of [2,19]) {
        r(ink,x,4,11,9);r(teal,x+2,6,7,5);r(ice,x+2,6,5,4);r(white,x+2,6,3,2);
      }
      p(gold,[16,2,19,2,16,9,19,9,14,17,15,11,13,11]);
      r(sun,15,7,2,3);r(orange,1,0,7,2);r(orange,24,0,7,2);
    },
    freeze({r,b,l}) {
      // 冰冻秒表，以暂停键和冰棱区别于缓速雪花。
      b(ink,10,0,12,7);r(teal,12,2,8,2);r(white,12,2,4);
      for (const x of [3,23]) {b(ink,x,4,6,7);r(ice,x+1,5,4,3);}
      b(ink,2,4,28,28,9);b('#1254bb',4,6,24,24,8);
      b('#53e6fe',4,6,23,22,7);b(white,6,7,18,18,5);
      b('#1768bf',7,9,18,18,6);b('#1ca5e7',8,10,16,14,4);
      for(const x of [11,17]) {r(navy,x,13,4,11);r(white,x,12,4,10);r(ice,x,19,4,3);}
      for(const [x,y] of [[4,21],[27,12],[9,8]]) {
        r(white,x-3,y,7);r(white,x,y-3,1,7);r(white,x-1,y-1,3,3);
      }
    },
    nuke({r,b,p,l}) {
      // 蘑菇状冲击云、地面环和明亮的火柱。
      b(ink,1,22,30,9,4);b(rose,3,24,26,5,2);r(orange,5,24,22,2);
      p(ink,[6,13,26,13,21,20,25,28,7,28,11,20]);
      p(red,[10,15,22,15,19,20,22,27,10,27,13,20]);
      p(gold,[13,17,19,17,18,21,20,27,12,27,14,21]);
      r(white,15,20,2,6);
      b(ink,0,6,32,13,5);b(ink,6,1,20,15,6);
      b(rose,2,8,28,9,4);b(red,2,8,27,7,3);
      b(orange,8,3,16,12,5);b(gold,9,3,13,8,4);
      b(gold,4,8,8,5,2);b(pink,21,7,7,7,2);
      b(sun,10,5,8,5,2);r(white,12,5,5,2);
      l(sun,1,2,3,4,2);l(sun,27,4,29,2,2);
    },
    speed({r,b,l,p}) {
      p(ink,[2,21,11,6,20,8,21,15,30,19,31,27,3,27]);
      p(navy,[4,21,12,9,18,10,19,17,28,20,29,24,5,24]);
      p(teal,[6,20,13,10,18,11,18,17,26,20,26,22,6,22]);
      r(white,5,23,24,2); r(ice,22,20,6,2);
      l(ink,14,15,19,13,2); l(ink,16,18,20,16,2);
      p(ink,[0,3,13,6,15,11,11,18,5,18,2,13,3,11,0,8]);
      p(white,[2,6,11,8,13,11,10,16,6,16,4,12,8,13,3,10]);
      r(ice,7,14,4,2); r(gold,20,5,7,2); r(orange,23,9,7,2);
    },
    crit({r,b,l,p}) {
      b(ink,1,5,26,26,8); b(rose,3,7,22,22,7); b(red,3,7,21,20,6);
      b(white,6,10,16,16,5); b(red,9,13,10,10,3); b(white,12,16,4,4);
      l(ink,12,16,24,4,5); p(ink,[19,8,27,0,27,5,32,5,25,13,20,13]);
      l(gold,14,16,24,6,2); p(orange,[21,8,25,4,25,7,29,7,24,11,21,11]);
      l(sun,16,14,24,6); r(white,7,10,3,2);
    },
    regen({r,b}) {
      b(ink,8,1,16,9,2);r(steel,10,3,12,4);r(ice,11,3,9,2);
      b(ink,4,8,24,23,5);b(jade,6,10,20,19,4);b(grass,6,10,19,16,4);
      b(lime,7,10,17,5,2);r(mint,10,11,10,2);r(white,8,14,2,3);
      r(jade,13,14,6,13);r(jade,10,17,12,6);
      r(white,14,14,4,12);r(white,10,18,12,4);
      r(lime,26,3,6,2);r(lime,28,1,2,6);
    },
    health({r,b,p}) {
      p(ink,[1,9,6,4,12,4,16,8,20,4,26,4,31,9,31,16,17,30,15,30,1,16]);
      p(rose,[3,10,7,6,12,6,16,10,20,6,25,6,29,10,29,15,16,28,3,15]);
      p(red,[3,10,7,6,12,6,16,10,20,6,25,6,28,9,26,15,14,24,3,14]);
      r(pink,6,8,6,4);r(white,7,8,4,2);r(white,5,10,2,3);
      b(ink,18,15,14,14,4);b(orange,20,17,10,10,3);
      r(white,24,18,2,8);r(white,21,21,8,2);
    },
    damage({r,b,l}) {
      // 飞拳，前端指节与护腕分色。
      b(ink,2,12,13,15,2); b(steel,4,14,10,11); r(white,5,15,3,8);
      b(ink,8,5,22,21,6);b(rose,10,7,18,17,4);b(red,10,7,17,14,4);
      for(let i=0;i<3;i++){
        const x=i===1?21:19, y=4+i*6;
        b(ink,x-2,y,11,9,3);b(rust,x,y+2,7,5);r(orange,x+1,y+2,5,3);r(sun,x+2,y+2,3);
      }
      b(ink,10,15,13,10,3);b(orange,12,17,9,6);r(gold,13,17,6,2);
      l(gold,3,4,6,7,2);r(orange,1,9,4,2);
    },
    blast({p,r}) {
      p(ink,[1,4,12,9,16,0,20,9,31,4,26,14,32,19,23,21,26,31,16,26,6,31,9,21,0,19,6,14]);
      p(red,[5,8,13,12,16,5,19,12,27,8,23,15,28,18,21,20,23,27,16,23,9,27,11,20,4,18,9,15]);
      p(gold,[9,12,14,14,16,8,18,14,24,12,20,16,24,18,19,19,20,24,16,21,11,24,13,19,8,18,12,16]);
      r(white,14,15,5,5);r(orange,2,24,3,3);r(gold,23,2,3,3);
    },
    burn({p,b,r}) {
      p(ink,[3,18,10,7,10,13,15,8,14,0,22,6,25,14,29,10,30,22,24,30,11,31,3,24]);
      p(red,[5,19,8,14,8,18,17,9,17,4,21,8,24,18,28,15,28,22,23,28,11,29,5,23]);
      p(orange,[7,21,11,17,12,20,18,10,21,18,21,21,25,19,24,26,20,29,12,29,7,24]);
      p(gold,[10,22,14,23,17,16,22,24,19,29,13,29]);
      b(sun,14,23,5,6,2);r(white,15,25,2,3);b(orange,4,4,4,5);r(gold,26,5,2,3);
    },
    slow({r,b,l}) {
      const blue='#1281da', cyan='#67eeff';
      for(const size of [5,3]) {
        const a=size===5 ? 13 : 14, col=size===5 ? ink : cyan;
        for(let n=0;n<6;n++) {
          const angle=Math.PI*(n/3-.5),x=Math.cos(angle),y=Math.sin(angle);
          l(col,a,a,a+13*x,a+13*y,size);
          for(const k of [-1,1]) l(col,a+7*x,a+7*y,a+11*x+k*4*y,a+11*y-k*4*x,size);
        }
      }
      r(white,15,3,1,26);
      l(blue,4,9,26,21);l(blue,4,21,26,9);
      b(ink,10,10,12,12,4);b(cyan,12,12,8,8,3);r(white,14,14,4,4);
    },
    poison({b,r}) {
      const purple='#793ecc', lilac='#c789ff';
      b(ink,2,7,28,20,6); b(ink,8,20,16,11,2);
      b(purple,4,9,24,16,5); b(lilac,5,9,21,12,5); r(purple,10,21,12,8);
      for(const x of [7,18]) {b(ink,x,14,7,7,2);r(lime,x+2,16,3,3);}
      b(ink,14,21,4,4);r(white,8,12,4,2);
      for(const x of [11,15,19]) r(white,x,26,2,3);
      b(ink,20,0,8,8,2);b(lime,22,2,4,4);r(white,22,2,2,2);
      b(ink,10,1,5,5);r(grass,11,2,3,3);
    },
    haste({r,p}) {
      for(let i=0;i<3;i++) {
        const x=i===1?13:7, y=3+i*9;
        p(ink,[x,y,x+13,y,x+19,y+4,x+13,y+9,x,y+9]);
        p(orange,[x+2,y+2,x+12,y+2,x+16,y+4,x+12,y+7,x+2,y+7]);
        r(gold,x+2,y+2,9,3);r(white,x+4,y+2,6);
        r(brown,x+3,y+2,1,5);r(rose,x+11,y+2,1,5);
        r(teal,1,y+3,x-2,2);r(navy,x-5,y+6,4);
      }
    },
    leech({p,b,r}) {
      p(ink,[2,6,30,6,30,12,25,23,20,12,12,12,7,23,2,12]);
      r(rose,4,8,24,3);r(red,5,8,21,2);
      for(const x of [7,25]) {
        p(ice,[x-3,11,x+3,11,x,19]);r(white,x-2,11,3,3);
      }
      p(ink,[16,11,23,22,23,27,19,31,13,31,9,27,9,22]);
      p(rose,[16,15,21,22,21,26,18,29,14,29,11,26,11,22]);
      b(red,11,21,8,6,2);r(pink,14,19,4,3);r(white,13,22,2,3);
      r(pink,12,3,8,2);
    },
    reload(d) {
      const {p,b,r}=d;
      b(ink,2,2,28,28,8);b(jade,4,4,24,24,7);b(teal,4,4,23,22,6);
      b(ink,8,8,16,16,5); cartridge(d,11,5);
      p(ink,[18,9,31,2,31,17,19,12]);p(teal,[21,10,29,6,29,14]);
      p(ink,[1,15,13,21,1,30]);p(teal,[3,18,10,21,3,26]);
      r(white,5,10,2,4);r(white,24,17,2,4);
    }
  };
  function icon(id) {
    if (icons[id]) return icons[id];
    if (id==='hero-launcher'||id==='hero-blade') return (icons[id]=heroCard(id==='hero-blade'));
    const runIcon=window.RogueArt && window.RogueArt.icon(id);
    if(runIcon) return (icons[id]=runIcon);
    const c=canvas(32), d=pen(c), {r,b}=d;
    if (Object.prototype.hasOwnProperty.call(upgrades,id)) upgrades[id](d);
    else if (id==='survival'||id==='armor') shieldIcon(d,id==='survival');
    else if (id==='bomb') bombIcon(d);
    else if (id==='bio') infected(d,0,false);
    else if (id==='ammo') {
      cartridge(d,2,8); cartridge(d,12,2); cartridge(d,21,8);
      b(ink,2,22,28,8); r(navy,4,24,24,4); r(steel,5,24,20);
      for (const x of [6,14,22]) {r(gold,x,24,4,4);r(white,x,24,2,2);}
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
    if (id==='crate') {
      b(ink,9,3,14,11,3);b(orange,11,5,10,7,2);r(ink,13,7,6,4);
      b(ink,0,8,32,22,4);b('#542889',2,10,28,18,2);
      b('#a06def',2,10,27,12,2);r('#dac5ff',4,10,24,2);
      r(ink,1,16,30,3);r('#763bc5',4,20,24,5);
      for(const x of [4,24]) {
        r(ink,x-1,9,6,20);r(rust,x,10,4,17);r(gold,x,10,3,16);r(sun,x,10,3,4);
        r(ink,x,17,4,2);r(white,x,11,2,2);
      }
      b(ink,9,12,14,14,4);b('#8434b4',11,14,10,10,3);
      p(white,[16,13,18,17,22,17,19,20,20,24,16,22,12,24,13,20,10,17,14,17]);
      r(sun,2,1,1,6);r(sun,0,3,6,1);r(white,27,3,2,2);
      return;
    }
    if (id==='rocket') {
      p(ink,[0,17,7,15,19,4,24,5,31,11,28,17,17,21,15,29,10,29,11,23,4,27,1,23]);
      p(navy,[2,18,8,16,21,6,27,13,15,21,13,27,12,27,13,20,4,24]);
      l(teal,3,18,6,23,2);l(ice,7,17,20,7,4);l(white,7,17,20,7);
      l(night,11,21,24,11,2); l(orange,10,15,15,20,2);
      p(ink,[16,6,22,3,31,3,31,13,26,17,21,15]);
      p(red,[19,7,23,5,29,5,29,12,26,15,23,13]);
      p(pink,[19,7,23,5,29,5,26,8,21,10]);r(white,22,6,5);
      l(gold,18,8,24,15,2);b(ink,9,5,8,8,2);r(teal,11,7,4,4);r(white,11,7,3);
      l(sun,0,29,3,26,2);r(orange,5,29,2,2);r(white,26,21,1,6);r(white,24,23,5);
      return;
    }
    if (id==='sheriff') {
      p(ink,[1,26,6,15,13,15,10,28,2,28]);
      p(brown,[3,26,7,17,11,17,8,26]); l(rust,5,23,8,17,2);r(gold,5,24,2,2);
      b(ink,10,12,10,11,2);r(navy,13,16,5,5);r(gold,14,16,2,4);
      b(ink,3,8,28,10,2);r(ink,26,5,4,4);r(ink,3,6,4,6);
      r(rust,17,10,12,6);r(gold,17,10,12,4);r(sun,17,10,10,2);r(white,18,10,6);
      r(ink,19,14,8);r(orange,27,7,2,2);r(steel,4,8,3,2);
      b(ink,5,7,15,14,4);b(rust,7,9,11,10,2);b(gold,7,9,10,8,2);
      for(const y of [10,14]) {r(brown,9,y,7,2);r(sun,10,y,5);}
      r(white,8,10,2,4);r(white,21,2,1,5);r(white,19,4,5);
      return;
    }
    if (id==='shorty') {
      p(ink,[0,22,7,12,14,17,10,24,3,28,0,28]);
      p(brown,[1,24,7,16,11,18,7,23,2,26]);l(rust,3,23,8,18,2);
      b(ink,7,10,16,13,3);r(rose,11,16,10,5);r(red,12,17,7,2);
      for (const y of [6,12]) {
        b(ink,10,y,22,7);r(rust,12,y+2,18,3);r(orange,13,y+2,14,2);
        r(sun,14,y+2,11);r(ink,26,y,2,6);r(pink,29,y+2,1,3);
      }
      b(ink,4,8,10,12,2);r(rose,6,10,6,8);r(red,6,10,5,5);r(white,7,10,4);
      b(ink,7,13,5,5);r(gold,8,14,3,3);r(ink,18,7,3,11);r(ice,19,8,1,8);
      return;
    }
    if (id==='smg') {
      // 薄荷护木、折叠枪托与向前倾斜的弹匣。
      p(ink,[0,10,9,11,10,17,0,21]);r(navy,2,12,6,4);r(ice,2,12,5);
      p(ink,[8,15,15,16,12,25,6,25]);l(steel,10,18,8,23,2);
      p(ink,[15,15,22,15,27,26,20,29]);l(navy,17,17,21,25,4);
      l(teal,18,19,22,25);l(white,19,19,21,23);
      b(ink,10,4,11,9,2);r(ice,12,6,7,4);r(teal,17,6,2,4);
      b(ink,6,8,22,12,2);b(ink,26,10,6,8);r(steel,27,12,4,3);r(ink,29,11,1,5);
      r(ice,8,10,18,8);r(white,8,10,15,3);r('#35dfba',8,14,18,4);
      r(navy,10,13,6,3);r(teal,11,13,4);
      for(const x of [18,21,24]) r(night,x,12,1,4);
      return;
    }
    if (id==='frenzy') {
      p(ink,[0,12,6,10,10,11,16,16,11,26,4,26,7,17,0,19]);
      l(navy,9,18,7,23,2);r(steel,2,13,5,2);
      p(ink,[15,16,22,16,25,26,18,28]);l('#8f5eca',17,18,19,25,3);
      l('#ecacff',18,19,19,24);
      b(ink,6,8,21,11,2);r(ink,25,10,7,7);r(teal,26,12,4,3);
      r(ink,9,5,6,4);r(ink,21,6,4,3);r(ice,10,6,4);
      r('#7846bd',8,10,17,7);r('#bd82ff',8,10,13,3);r(white,9,10,9);
      r(night,16,13,9,4);for(const x of [17,20,23]) r(teal,x,13,1,3);
      r(ink,8,14,6,2);r(teal,9,14,3);r(ink,29,9,2,9);
      return;
    }
    if (id==='hmg') {
      b(ink,0,9,10,12,2);r(navy,2,11,6,8);r(steel,2,11,4,2);
      b(ink,7,4,13,7,2);r('#78bf9a',9,6,9,3);r(white,10,6,6);
      b(ink,5,8,20,12,2);r(jade,7,10,16,8);r('#48c190',7,10,13,4);
      r(mint,8,10,10);r(night,10,13,13,4);
      b(ink,22,10,10,8);r(steel,23,12,8,3);r(ice,24,12,7);
      for(const x of [24,27,30]) r(ink,x,10,1,8);
      b(ink,10,16,15,13,2);r(jade,12,18,11,9);r('#429978',13,19,9,6);
      for(const x of [14,18]) {r(night,x,19,2,7);r(lime,x,19,1,5);}
      for(const x of [3,6,9]) {r(ink,x-1,15,4,9);r(orange,x,16,2,7);r(sun,x,16,1,4);}
      r(ink,2,20,10);r(gold,11,17,13);
      return;
    }
    if (id==='launcher') {
      // 红色炮口、四发转轮与上置瞄具，在缩略图上保留首人称的配色。
      p(ink,[0,11,6,11,10,8,22,8,22,10,31,10,31,20,12,20,9,28,3,28,5,19,0,21]);
      b(ink,9,4,11,7,2); r(steel,11,6,6,2); r(teal,17,6,2,2);
      l(navy,7,20,5,25,2); r(steel,7,21,2); r(steel,6,24,2);
      r(navy,1,13,9,4); r(sky,1,13,8); r(red,1,14,3,4);
      b(ink,24,7,8,14); r(red,26,9,4,10); r(rose,26,16,4,3);
      r(pink,26,10,4,2); r(white,27,9,2); r(orange,22,11,2,7);
      r(gold,22,11,2,2); r(ice,9,10,12,3); r(white,10,10,10);
      b(ink,7,12,16,15,4); b(steel,9,13,12,12,3); b(night,10,15,11,10,3);
      for (const x of [10,16]) for (const y of [15,20]) {
        b(rust,x,y,4,4); r(gold,x+1,y,2,3); r(sun,x,y+1,3);
      }
      r(white,14,18,2,3); r(white,13,19,4);
      r(ink,1,5,5); r(ink,3,3,1,5); r(gold,3,5);
      return;
    }
    if (id==='blade') {
      p(ink,[6,21,18,5,32,0,28,13,12,26]);
      p('#1c65c7',[8,21,19,6,30,2,26,12,12,24]);
      p(teal,[8,21,19,6,30,2,21,11,11,23]);
      l(white,11,17,19,7,2); l(white,19,7,28,3);
      l(ice,16,19,26,11); l(teal,16,20,26,12);
      p(night,[8,21,18,12,19,12,24,8,22,12,12,23]);
      l(ice,14,18,17,15); r(white,20,12,2,2);
      p(ink,[0,28,7,21,2,16,1,11,7,13,13,19,21,25,21,31,15,29,11,25,4,32,0,32]);
      p(orange,[4,14,8,16,16,24,19,25,19,29,15,27,4,16]);
      l(sun,5,15,17,26); l(rust,2,28,8,22,2); l(gold,2,28,6,24);
      b(ink,6,18,9,8,2); b(gold,7,19,7,6,2);
      b(navy,8,20,5,4); r(teal,9,21,3,2); r(white,9,21);
      r(teal,8,2,2,8); r(teal,5,5,8,2); r(white,8,5,2,2);
      r(gold,27,20,1,5); r(gold,25,22,5);
      return;
    }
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
    if (pistol) {
      r(ink,8,9,4,2);r(ink,22,9,3,2);r(ink,12,19,5,3);r(ink,16,18,2,3);
      r(teal,9,10,2);r(red,23,10);r(white,9,12,7);r(orange,7,23,4);
      r(ink,23,14,3,4);r(steel,24,14,1,3);
    }
    if (sniper) {
      b(ink,8,6,14,6); r(navy,9,7,11,3); r(teal,19,7,2,3); r(ice,10,7,5);
    } else if (mg) {
      b(ink,7,7,11,6); r(sky,9,9,7,2);
    }
  }

  // 觉醒卡用整幅横向立绘。两只猫朝中间出招，保留战斗图标独立的 32 格方形规格。
  function heroCard(sword) {
    const c=canvas(144,56), g=c.getContext('2d'), d=pen(c), {p,l,r,b}=d;
    if(sword) {g.translate(144,0);g.scale(-1,1);}
    const rim=sword?'#24aff4':orange, shine=sword?'#efffff':sun;
    const flare=(x,y,h)=>{
      r(shine,x-h,y,h*2+1);r(shine,x,y-h,1,h*2+1);
      r(white,x-1,y-1,3,3);
    };
    // 飞掠的光束和展开的围巾。
    p(rim,[3,44,40,31,111,18,142,20,95,28,132,34,51,54]);
    p(shine,[1,45,42,34,113,22,76,35,111,33,48,50]);
    for(const [x,y,n] of [[18,7,4],[5,18,2],[91,7,5],[132,43,3],[111,50,2]])flare(x,y,n);
    p(ink,[5,15,27,20,48,37,58,46,28,43,9,34,19,30]);
    p(rose,[10,19,26,22,49,42,28,41,14,34,22,31]);
    p(red,[10,19,26,22,46,40,30,37,22,31]);
    l(pink,14,21,25,24,2);l(pink,25,24,37,34,2);
    p(ink,[28,56,31,45,43,34,64,35,87,53,87,56]);
    p(navy,[31,56,33,46,45,36,63,37,86,56]);
    p(ink,[27,56,27,49,32,43,47,41,53,49,49,56]);
    p(sword?'#1e69ba':rose,[29,56,29,50,34,45,46,44,50,49,47,56]);
    p(rim,[29,51,34,45,46,44,48,47,35,49,29,54]);
    r(shine,34,46,8); b(ink,36,50,9,6); r(gold,38,52,5,2);
    b(ink,34,34,42,12,4);b(rose,36,36,38,8,3);
    p(red,[31,36,66,40,54,51,39,44]);
    p(pink,[33,37,59,40,45,42]);l(gold,39,43,53,48);
    heroFace(d,sword);
    if(sword) heroSword(d);
    else heroCannon(d);
    return c;
  }
  function heroFace(d,sword) {
    const {p,r,l,b}=d;
    p(ink,[32,26,28,3,32,1,49,9,58,9,72,1,76,3,75,29]);
    p(orange,[34,26,31,4,49,12,58,12,74,4,73,29]);
    p(rose,[36,20,34,8,48,17,63,14,71,8,70,20]);
    p(pink,[37,17,35,10,44,16]);
    b(ink,32,10,46,32,11);b(rust,34,12,42,28,10);b(orange,36,12,39,26,8);
    b(white,40,32,31,8,4); b(white,52,30,16,9,3);
    r(rust,37,27,6,2);r(rust,39,30,5,2);r(rust,72,28,4,2);
    r(pink,47,32,4,2);r(pink,69,32,4,2);
    for(const x of [50,66]) {
      b(ink,x,23,6,9,2); r(white,x+1,24,2,3);
      r(sword?teal:gold,x+2,30,3);
    }
    l(ink,47,21,55,24,2);l(ink,66,24,72,21,2);
    l(ink,31,29,40,32,2);l(ink,31,35,40,35,2);
    l(ink,73,32,80,29,2);l(ink,72,35,79,35,2);
    r(brown,58,31,5,2);r(brown,59,33,3,2);
    r(brown,57,35,3);r(brown,61,35,3);r(pink,59,32,2);
    // 双猫耳护冠和红色飞行帽共用前倾的三分之四脸形。
    if(sword) {
      p(ink,[29,9,45,13,55,4,63,8,75,5,71,16,59,22,45,18,39,28]);
      p(rust,[33,12,46,15,55,7,63,11,72,8,69,15,59,20,44,16,39,24]);
      p(gold,[33,12,46,15,55,7,63,11,72,8,67,14,58,18,43,16,39,20]);
      p(sun,[33,12,51,15,40,16]);l(white,39,14,44,15);
      p(ink,[51,13,58,2,66,12,59,22]);p(gold,[53,13,58,5,64,12,59,20]);
      p('#164d9f',[55,13,58,7,62,12,59,18]);p(teal,[55,12,58,8,61,12,59,16]);
      r(white,57,10,2,3); r(ice,57,13,3);
      b(ink,30,18,12,12,4);b(gold,32,20,8,8,2);b(navy,33,21,6,6);r(teal,35,22,3,4);
      p(ink,[35,20,26,20,20,11,32,13,39,18]);p(gold,[36,19,27,18,24,14,32,15]);
      l(white,26,15,31,16);
    } else {
      b(ink,35,4,38,17,8);b(rose,37,6,34,13,6);b(red,38,6,31,10,5);
      r(pink,44,6,17,2);r(sun,55,6,5,4);
      b(ink,32,12,42,9,2);r(steel,34,14,38,4);
      for(const x of [43,61]) {
        b(ink,x,9,15,12,3);b(rust,x+2,11,11,8,2);b(gold,x+2,11,11,6);
        r(sun,x+3,11,9,2);l(white,x+3,15,x+6,12,2);r(white,x+9,13,2,2);
      }
      b(ink,28,15,14,15,4);b(rose,30,17,10,11,3);
      b(red,30,17,9,8,2);r(gold,32,19,5,5);r(white,32,19,3,2);
    }
  }
  function heroPaw(d,x,y) {
    const {r,b,l}=d;
    b(ink,x,y,16,13,4);b(rust,x+2,y+2,12,9,3);b(orange,x+2,y+2,11,7,2);
    r(gold,x+4,y+2,6,2);l(rust,x+6,y+5,x+5,y+8);l(rust,x+10,y+5,x+9,y+8);
  }
  function heroCannon(d) {
    const {b,r,l,p}=d;
    p(ink,[55,43,76,30,114,24,123,39,80,55,57,55]);
    p(red,[57,44,77,32,115,26,119,37,80,53,57,53]);
    p(rose,[78,43,119,34,119,37,80,53,57,53]);
    b(ink,81,20,18,12,3);b(navy,83,22,14,7,2);r(ice,86,22,8,2);r(teal,94,24,3,4);
    p(ink,[85,28,114,18,121,36,92,47]);
    p(navy,[88,30,114,21,118,35,93,44]);p(steel,[88,30,114,21,117,27,90,37]);
    l(ice,90,30,112,22,2);l(gold,93,40,117,32,2);
    for(const x of [97,103,109]) l(ink,x,29-(x-97)/3,x+2,34-(x-97)/3,2);
    b(ink,109,13,22,27,8);b(rose,111,15,18,23,7);b(red,111,15,16,21,6);
    b(ink,116,16,16,22,6);b(rust,118,18,12,18,4);b(ink,120,20,10,14,3);
    r(sun,115,16,4,2);l(white,112,21,115,18);
    b(ink,65,30,30,26,8);b(steel,67,32,26,22,7);b(night,69,33,23,21,5);
    for(const x of [72,82])for(const y of [35,44]) {
      b(ink,x-1,y-1,9,9,2); b(orange,x,y,7,7,2);b(gold,x,y,7,5);
      r(white,x+1,y+1,3,2);r(rust,x+2,y+3,3,2);
    }
    b(ink,76,40,8,7,2);b(teal,78,41,4,4);r(white,79,42,2);
    heroPaw(d,51,43);heroPaw(d,97,38);
    for(const [x,y,k] of [[133,23,5],[135,29,7],[132,33,4]]) {
      l(orange,x,y,x+k,y+(y-29)/2,2);r(white,x+k,y+(y-29)/2,2);
    }
  }
  function heroSword(d) {
    const {p,l,b,r}=d;
    p(ink,[77,34,104,13,139,2,120,28,88,46]);
    p('#144ca1',[80,34,105,15,134,6,119,26,88,43]);
    p(teal,[80,34,105,15,134,6,104,27,88,39]);
    p(white,[81,34,105,15,134,6,107,18,85,35]);
    p('#70ffff',[106,25,134,6,118,25,91,40]);
    p(navy,[86,35,110,21,123,13,114,23,90,38]);
    l(white,99,30,107,25);l(ice,105,31,117,24);
    l(ink,58,50,81,34,8);l(navy,60,51,81,36,4);
    for(const x of [61,68,75])l(gold,x,51-(x-61)*.71,x+3,55-(x-61)*.71,2);
    p(ink,[73,19,80,22,91,37,93,45,101,53,91,54,83,45,74,30]);
    p(rust,[75,22,79,24,89,37,91,46,97,52,92,52,85,45,76,30]);
    p(gold,[75,22,79,24,89,37,90,46,95,51,89,47,77,30]);
    l(sun,76,24,82,31,2);l(white,89,46,93,50);
    b(ink,74,31,19,17,5);b(gold,76,33,15,13,4);
    b(night,77,34,13,11,3); paw(d,78,35,teal);r(white,82,39,4,2);
    heroPaw(d,60,42);
    for(const [x,y] of [[114,14],[103,43],[129,28]]) {
      r(teal,x-5,y-1,11,3);r(teal,x-1,y-5,3,11);
      r(white,x-5,y,11);r(white,x,y-5,1,11);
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
  // 特种兵共用玩具兵的身体比例，靠背包、头盔、面罩和配色区分。
  const specialistColors={medic:'#11cf97',flamer:'#ff6e1d',elite:gold,toxic:'#b35cfe',frost:'#4de8ff'};
  function tank(d,x,fill,light,shade) {
    const {b,r}=d;
    b(ink,x+2,9,6,6);r(steel,x+3,10,4,2);
    b(ink,x,12,10,20,3);b(shade,x+2,14,6,16,2);
    r(fill,x+2,16,5,12);r(light,x+2,16,2,10);
    for(const y of [17,25]) {r(ink,x+1,y,8,3);r(steel,x+2,y,6);r(white,x+2,y,2);}
  }
  function visor(d,lens) {
    const {b,r,l}=d;
    b(ink,7,12,26,15,5);b(navy,9,13,22,11,3);
    b(night,10,15,20,8,2);r(steel,12,14,16);
    l(lens,12,16,17,18,2);l(lens,21,18,26,16,2);
    r(white,13,16,2);r(white,25,16,2);
    b(ink,15,21,10,6);r(steel,17,22,6);
    for(const x of [17,19,21]) r(navy,x,23,1,2);
  }
  function medic(d) {
    const {b,r}=d, green=specialistColors.medic;
    b(ink,0,13,40,20,4);b(jade,2,15,36,16,3);b(green,2,15,35,12,2);
    for(const x of [2,32]) {
      r(mint,x+1,16,4,2);r(white,x,21,6,2);r(white,x+2,19,2,6);
    }
    visor(d,teal);
    b(ink,6,2,28,15,6);b(ice,8,4,24,10,5);b(white,9,4,20,9,4);
    b(ink,5,11,30,5,2);r(green,7,12,26,2);r(jade,7,14,26);
    b(ink,13,1,14,15,3);b(white,14,2,12,13,2);
    r(jade,15,6,10,4);r(jade,18,3,4,10);
    r(green,15,6,10,3);r(green,18,3,3,9);
    for(const x of [2,32]) {r(white,x,21,6,2);r(white,x+2,19,2,6);}
  }
  function flamer(d) {
    const {b,r,p}=d;
    for(const x of [0,30]) tank(d,x,red,pink,rose);
    visor(d,sun);
    b(ink,7,4,26,12,5);b(rose,9,6,22,8,3);b(red,9,6,20,6,3);
    r(pink,12,7,10,2);r(ink,8,12,24,3);r(orange,10,12,20,2);
    p(ink,[12,11,14,4,16,6,20,0,24,5,26,3,28,11,25,15,15,15]);
    p(orange,[14,11,15,8,17,9,20,3,24,9,25,7,26,11,24,14,16,14]);
    p(sun,[17,12,20,7,23,12,22,14,18,14]);
    for(const x of [8,26]) {
      b(ink,x,20,6,7);r(red,x+1,21,4,4);r(gold,x+1,21,4);
    }
    r(orange,17,23,6,2);r(ink,19,23,2,2);
  }
  function elite(d) {
    const {b,r,p,l}=d;
    visor(d,red);
    b(ink,6,3,28,14,6);b(rust,8,5,24,10,4);b(gold,9,5,20,8,4);
    r(sun,13,5,12,2);r(ink,9,12,22,3);r(orange,11,12,18);
    p(ink,[4,3,15,8,20,2,25,8,36,3,34,13,23,16,20,19,17,16,6,13]);
    p(orange,[6,6,16,10,20,5,24,10,34,6,32,12,22,14,20,17,18,14,8,12]);
    l(sun,7,7,16,11,2);l(sun,22,11,31,7,2);
    p(ink,[20,4,25,10,20,16,15,10]);p(gold,[20,6,23,10,20,14,17,10]);
    r(white,19,8,2,3);
    for(const x of [3,26]) {
      b(ink,x,18,11,14,3);b(rust,x+1,20,9,10,2);b(gold,x+2,20,7,8);
      r(sun,x+2,21,6,2);r(white,x+3,20,3);
      r(brown,x+2,25,7,2);r(orange,x+4,25,3,3);
    }
    l(gold,12,17,17,19,2);l(gold,21,19,26,17,2);
    r(red,17,23,6,2);
  }
  function toxic(d) {
    const {b,r}=d, purple='#623792',orchid=specialistColors.toxic;
    for(const x of [0,30]) tank(d,x,lime,mint,grass);
    b(ink,6,3,28,25,7);b(purple,8,5,24,20,6);b(orchid,9,5,20,12,5);
    r('#e5b8ff',14,6,9,2);r(white,13,7,3);
    b(ink,9,12,22,14,5);
    for(const x of [9,21]) {
      b(ink,x,11,10,11,3);b(steel,x+1,12,8,8,2);b(jade,x+2,13,6,6);
      b(lime,x+2,13,5,5);r(jade,x+4,14,2,3);r(white,x+3,13,2,2);
      b(ink,x+1,20,8,7,2);r(orchid,x+2,21,6,4);r(purple,x+3,22,4,2);
    }
    b(ink,15,18,10,10,3);b(navy,16,19,8,8,2);
    for(const y of [20,22,24]) r(lime,18,y,4);
    b(ink,28,1,5,5);r(lime,29,2,3,3);r(white,29,2,1);
    b(lime,33,5,3,3);
  }
  function frost(d) {
    const {p,b,r,l}=d, blue='#207de3',cyan=specialistColors.frost;
    visor(d,cyan);
    b(ink,7,5,26,12,4);b(blue,9,7,22,8,3);
    for(const x of [6,19,32]) {
      const y=x===19?0:3, offset=x===19?0:x<19?-4:4;
      p(ink,[x+offset,y,x+7,11,x+4,16,x-4,16,x-5,11]);
      p(cyan,[x+offset,y+3,x+5,11,x+3,14,x-3,14,x-3,11]);
      p(blue,[x+offset,y+3,x+5,11,x+3,14,x,14]);
      l(white,x+offset, y+4,x-2,11);
    }
    r(ice,9,12,22,2);r(blue,9,14,22);
    for(const x of [2,27]) {
      p(ink,[x+3,16,x+10,22,x+11,31,x,31,x,24]);
      p(blue,[x+3,19,x+8,23,x+9,29,x+2,29,x+2,24]);
      p(cyan,[x+3,19,x+7,23,x+5,28,x+2,25]);
      l(white,x+3,20,x+3,24);
    }
    for(const x of [16,19,22]) r(cyan,x,22,2,4);
  }
  const specialists={medic,flamer,elite,toxic,frost};
  function specialist(d,kind) {
    const {r,b}=d,col=specialistColors[kind];
    specialists[kind](d);
    carriedGun(d,false,false);
    r(col,15,29,10,2);r(white,17,29,4);
    for (const x of [10,24]) r(col,x+1,31,4,2);
    b(ink,3,26,8,8,2);b(col,4,27,6,6);r(ink,5,29,4,2);
    if(kind==='medic') {r(white,5,29,4,2);r(white,6,28,2,4);}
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
  // 朝向按相机视图分八档。右前、右侧、右后、正后分别绘制，再镜像得到左向。
  // 先绘制远侧附件，再画身体、转向的头盔和靠近镜头的装备，避免背面仍能看到眼睛。
  function boots(d,f,dir,col,big) {
    const {b,r}=d,w=big?12:9,half=dir===2?3:big?7:5;
    const step=[0,1,0,-1][f];
    for(const sign of [1,-1]) {
      const stride=dir===4?0:step*(dir===2?4:2);
      const x=20-Math.floor(w/2)+(half+stride)*sign;
      const y=sign*step===1?31:33;
      b(ink,x,y,w,7);r(navy,x+1,y+1,w-2,5);
      r(col,x+1,y+1,w-2,2);r(steel,x+2,y+4,w-3);
      if(dir===2) {r(ink,x+w-2,y+3,4,4);r(steel,x+w-1,y+4,2);}
    }
  }
  function fieldPack(d,kind,dir,col) {
    const {b,r,l}=d;
    const x=[0,2,3,5,10][dir], w=[0,9,11,16,20][dir], y=dir<3?16:20;
    if(kind==='flamer'||kind==='toxic') {
      const heat=kind==='flamer';
      const first=dir===4?10:x;
      for(let i=0;i<(dir>=3?2:1);i++) {
        tank(d,first+i*9,heat?red:lime,heat?pink:mint,heat?rose:grass);
        r(heat?gold:'#bd73ff',first+i*9+3,21,4,3);
      }
      return;
    }
    b(ink,x,y,w,35-y,2);
    b(navy,x+1,y+2,w-2,31-y);
    const cap=kind==='medic'?white:col;
    r(cap,x+2,y+2,w-4,4);
    r(ink,x+1,y+6,w-2,2);
    r(steel,x+2,y+9,w-4,2);
    if(kind==='medic') {
      r(col,x+1,y+1,w-2,32-y);
      const cx=x+Math.floor(w/2), cy=Math.round((y+34)/2);
      r(white,cx-1,cy-4,3,9);r(white,cx-3,cy-1,7,3);
    } else if(kind==='hero' && dir>=3) {
      paw(d,x+(w>>1)-6,y+2,gold);
    } else if(kind==='elite') {
      const cx=x+Math.floor(w/2);
      l(gold,x+1,y+6,cx,y+10,2);l(gold,cx,y+10,x+w-3,y+6,2);
    } else if(kind==='sniper') {
      r(ink,x+1,y-6,3,12);r(red,x+1,y-7,3,2);
      r(rose,x+2,y+3,w-4,3);
    } else if(kind==='shield') {
      for(let i=2;i<w-3;i+=4) l(gold,x+i,y+10,x+i+2,y+8,2);
    } else {
      r(ink,x+(w>>1)-1,y+4,3,5);r(sky,x+(w>>1)-1,y+5,3,2);
    }
  }
  function turnedShield(d,dir) {
    const {b,r,l}=d;
    const x=[0,19,32,22,4][dir],w=[0,21,6,16,32][dir];
    b(ink,x,14,w,24,2);b(steel,x+1,16,w-2,20);
    r(sky,x+1,17,2,17);
    if(dir===2) {
      r(navy,x+2,17,2,18);
      for(const y of [19,27,32]) r(gold,x+1,y,4,2);
      return;
    }
    r(navy,x+3,17,w-5,18);b(ink,x+3,18,w-6,7);
    r(teal,x+4,19,w-8,4);r(ice,x+4,19,w-9,1);
    if(dir===1) {
      r(ink,x+2,26,w-4,8);
      for(const j of [3,9,15]) l(orange,x+j,30,x+j+2,27,2);
      l(white,x+6,22,x+9,19,1);
    } else {
      for(const i of [x+2,x+w-6]) {
        b(ink,i,25,5,9);r(sky,i+1,27,2,5);r(orange,i+1,25,3,2);
      }
    }
  }
  function sideArm(d,kind,dir,col) {
    const {b,r,l}=d, long=kind==='sniper';
    const tip=dir===1?35:dir===2?37:35,h=dir===1?29:dir===2?27:24;
    const start=dir===1?12:dir===2?14:19;
    b(ink,start,h-2,tip-start+2,7);
    r(steel,start+2,h,tip-start-3,3);r(sky,start+4,h-1,9);
    r(col,start+5,h,7,3);r(ink,start+7,h+1);r(ink,start+9,h+1);
    l(ink,start+6,h+3,start+7,h+6,3);
    if(long) {
      b(ink,20,h-6,12,5);r(steel,21,h-5,8,2);r(red,29,h-5,2,3);
      r(ink,29,h,11,3);r(sky,31,h,6);r(ink,37,h-1,3,5);
    } else {
      b(ink,tip-4,h-3,7,8);r(steel,tip-3,h-2,5,2);
      r(col,tip-3,h+1,4,2);
    }
    if(dir<3) {
      b(ink,start+1,h+1,8,6);r(col,start+2,h+2,5,3);
      b(ink,26,h+1,6,6);r(steel,27,h+2,4,3);
    }
  }
  function catProfile(d,dir,hero) {
    const {p,b,r,l}=d;
    const back=dir>=3, edge=dir===2?35:34;
    p(ink,[6,15,7,0,10,0,16,5,23,5,30,0,33,0,34,16]);
    p(orange,[8,14,9,2,17,9,22,9,31,2,32,13]);
    p(back?rust:rose,[10,12,10,6,15,11,26,11,30,6,30,12]);
    b(ink,7,6,edge-6,21,6);b(orange,9,10,edge-10,15,4);
    b(ink,6,3,28,15,5);b(navy,8,5,24,11,4);r(steel,12,5,14,2);
    r(ink,6,11,28,3);r(hero?gold:teal,8,12,12);
    if(back) {
      b(ink,7,11,dir===4?26:20,11,3);
      r(navy,9,13,dir===4?22:16,6);
      r(steel,12,15,10,2);r(hero?gold:teal,12,18,6);
      for(const x of [13,19,25]) r(rust,x,22,3,3);
    } else {
      const visor=hero?gold:teal;
      b(ink,dir===1?18:24,8,dir===1?17:12,8,2);
      b(visor,dir===1?19:25,9,dir===1?8:10,6);
      l(white,dir===1?20:26,12,dir===1?22:28,10);
      if(dir===1) {r(visor,29,9,4,5);r(white,30,10,2);}
      b(ink,dir===1?21:26,16,4,6);r(white,dir===1?22:27,17);
      if(dir===1) {r(ink,30,16,2,5);r(white,30,17);}
      b(ink,dir===1?23:26,20,11,7);b(white,dir===1?22:25,20,11,5);
      r(brown,dir===1?26:32,20,3,2);
      r(brown,dir===1?27:32,22,1,2);
      r(rust,15,19,4,2);r(pink,19,22,3);
      l(ink,dir===1?18:22,21,dir===1?15:19,20);
    }
    const ear=dir===1?11:dir===2?15:dir===3?24:27;
    b(ink,ear,12,7,10);b(steel,ear+1,13,5,7);r(navy,ear+2,14,3,5);
    if(dir===4) {b(ink,6,12,7,10);b(steel,7,13,5,7);r(navy,8,14,3,5);}
    r(ink,8,25,22,4);r(red,9,26,20,2);
    l(ink,2,23,11,25,5);l(red,3,24,11,26,3);
  }
  function helmet(d,kind,dir,col) {
    const {p,b,r,l}=d;
    const med=kind==='medic',elite=kind==='elite',iceUnit=kind==='frost',tox=kind==='toxic';
    const hood=kind==='sniper',fire=kind==='flamer',back=dir>=3;
    const main=med?white:hood?night:col;
    const shade=med?jade:iceUnit?'#1d72c7':elite?rust:tox?'#6b3aaa':rose;
    const rim=med?col:iceUnit?ice:elite?gold:tox?'#d89fff':fire?gold:pink;
    const x=dir===2?8:6,w=dir===2?25:28;
    if(hood) {
      p(ink,[2,26,7,10,14,2,26,2,33,11,37,26]);
      p(rose,[4,24,9,10,15,4,25,4,31,11,35,24]);
    }
    b(ink,x,4,w,23,6);b(shade,x+2,6,w-4,18,5);
    b(main,x+2,6,w-6,13,4);r(rim,x+6,6,w-13,2);
    r(ink,x+1,13,w-2,3);r(shade,x+2,13,w-4);
    if(back) {
      b(ink,dir===3?7:9,15,dir===3?15:22,9,2);
      r(navy,dir===3?9:11,16,dir===3?11:18,5);
      r(steel,dir===3?10:12,17,8,1);r(col,dir===3?10:12,19,5);
      if(dir===3) {
        b(ink,22,12,9,13,2);b(main,24,14,5,8);
        r(shade,25,16,3,5);r(rim,25,14,3);
        r(ink,31,15,4,7);
      }
    } else {
      const front=dir===1?15:23;
      b(ink,front,13,36-front,12,3);
      b(navy,front+1,15,33-front,8,2);
      const eye=iceUnit||med?teal:elite?red:gold;
      l(eye,front+2,16,front+6,18,2);r(white,front+3,16);
      if(dir===1) l(eye,28,18,31,16,2);
      b(ink,front+4,21,10,6);r(steel,front+5,22,7);
      for(const n of [6,8,10]) r(navy,front+n,23,1,2);
      if(tox||hood) {
        b(ink,front-1,11,12,12,3);b(tox?jade:rose,front+1,13,8,8,2);
        b(tox?lime:red,front+2,14,6,6);r(white,front+3,14,2,2);
        if(tox) {b(ink,front,20,8,7);r(col,front+1,21,6,4);r(shade,front+2,22,4,2);}
      }
      b(ink,front-6,13,7,10);b(main,front-5,14,5,7);r(shade,front-4,17,3,3);
    }
    const center=[0,25,29,12,20][dir];
    if(med) {
      b(ink,center-6,3,12,12,2);r(white,center-5,4,10,10);
      r(col,center-4,7,8,3);r(col,center-2,5,3,8);
    } else if(elite||iceUnit) {
      for(const j of [-1,0,1]) {
        const v=18+j*9, offset=j*4;
        p(ink,[v+offset,1,v+6,10,v+3,15,v-4,15,v-5,10]);
        p(col,[v+offset,4,v+4,10,v+2,13,v-3,13,v-3,10]);
        l(iceUnit?white:sun,v+offset,5,v-2,10);
      }
      r(shade,10,12,20,2);
      if(elite) r(sun,11,12,17);
    } else if(fire) {
      p(ink,[center-8,11,center-6,4,center-4,6,center,0,center+6,10,center+4,14,center-5,14]);
      p(orange,[center-6,11,center-5,8,center-3,9,center,4,center+4,10,center+3,13,center-4,13]);
      r(sun,center-2,9,3,4);
    } else if(!tox && !hood) {
      r(rose,center-3,6,6,7);r(gold,center-2,6,3,7);
    }
  }

  function turnedInfected(d,f,dir,mother) {
    const {b,r,p,l}=d, side=dir===2, back=dir>2;
    const skin=mother?'#92ee32':lime, left=side?8:5;
    // 尾巴向移动方向的反侧摆动，后视角可见爪垫和背部斑纹。
    const tip=[26,24,25,27][f];
    l(ink,2,tip,6,31,5);l(ink,6,31,15,29,5);
    l(skin,3,tip+1,7,32,3);l(grass,7,32,15,30,3);
    b(ink,9,22,22,13,4);r(jade,12,26,16,6);
    if(dir!==4) {
      b(ink,25,dir===3?21:24,14,8,2);r(grass,28,dir===3?23:26,9,4);
    }
    const nearEar=dir===1?8:dir===2?13:dir===3?23:24;
    const farEar=dir===3||dir===4?6:25;
    for(const x of [farEar,nearEar]) {
      p(ink,[x,15,x,2,x+3,2,x+11,12,x+11,15]);
      p(grass,[x+2,14,x+2,4,x+9,12]);
      if(!back) p(rose,[x+3,13,x+3,7,x+8,12]);
    }
    b(ink,left,7,side?28:30,22,6);b(jade,left+2,9,side?24:26,18,5);
    b(grass,left+2,9,side?23:25,16,4);b(skin,left+3,9,side?22:23,13,4);
    r(mint,left+7,9,7,2);
    if(back) {
      const cx=dir===3?15:20;
      for(const x of [cx-5,cx,cx+5]) {
        const n=x===cx?7:5;
        r(grass,x-1,9,3,n);r(jade,x,9,2,n-2);
      }
      l(grass,cx-7,19,cx-4,20,2);l(grass,cx-2,19,cx+1,20,2);
      r(ink,cx-5,25,11,4);r(mother?rose:jade,cx-4,26,9,2);
      if(dir===3) {r(grass,28,15,4,2);r(grass,29,18,3,2);}
    } else {
      const x=side?23:15;
      b(ink,x,14,9,8,2);b(mother?red:gold,x+1,15,7,6);
      r(ink,x+4,15,2,5);r(white,x+1,15,2,2);
      l(ink,x,12,x+6,15,2);
      if(dir===1) {
        b(ink,27,14,6,8);r(mother?red:gold,28,15,4,5);r(ink,29,16,2,4);
        l(ink,27,15,31,12,2);
      }
      b(ink,x+3,21,10,6);r(white,x+4,21,2,3);r(white,x+10,21,2,3);
      r(pink,x+7,24,3,2);
      r(grass,left+3,16,4,2);r(jade,left+5,19,3,2);
    }
    const band=dir===3?25:dir===4?21:11;
    l(ice,band,8,band+4,12,2);l(white,band,12,band+4,8,2);
    if(mother) {
      const x=[0,13,15,10,11][dir];
      p(ink,[x,0,x+6,4,x+9,0,x+12,4,x+18,0,x+16,10,x+2,10]);
      p(gold,[x+2,4,x+7,6,x+9,3,x+11,6,x+16,4,x+15,9,x+3,9]);
      r(rust,x+3,8,12);r(red,x+8,6,3,2);
    }
    for(const i of dir===4?[0,1]:[0]) {
      const x=[0,13,19,21,5][dir]+i*20,y=(f===1?26:27)-i;
      b(ink,x,y,dir===4?10:16,8,2);b(grass,x+2,y+1,dir===4?6:13,6);
      r(skin,x+2,y+1,dir===4?5:11,2);
      for(let j=0;j<3;j++) r(white,x+3+j*2,y+4,1,3);
    }
  }

  function turnedDrone(d,f,dir) {
    const {b,r,l,p}=d;
    const fore=dir===1, side=dir===2, rear=dir===4;
    const span=f%2?4:8;
    const props=rear?[[8,11],[31,11]]:side?[[21,9],[16,15]]:[[29,9],[10,14]];
    for(const [x,y] of props) {
      l(ink,x-1,y+5,18,23,4);
      r(ink,x-2,y,5,11);b(ink,x-5,y+4,11,6);
      r(red,x-4,y+5,9,3);r(pink,x-3,y+5,5);
      r(ink,x-span,y,span*2+1,3);r(ice,x-span+1,y,span*2-1);r(steel,x-1,y+1,3,2);
    }
    if(!rear) {
      p(ink,[1,13,5,13,15,20,17,28,3,26]);
      p(red,[3,16,12,22,13,26,5,24]);r(gold,5,21,4,2);
    }
    b(ink,6,17,29,15,5);b(rose,8,19,25,10,3);b(red,9,19,20,8,2);
    r(pink,12,19,12,2);
    if(fore||side) {
      const x=side?27:22;
      b(ink,x-4,20,37-x,10,2);b(navy,x-2,22,33-x,6);
      b(red,x,21,8,8,2);b(gold,x+1,22,6,6);r(white,x+2,23,3,3);
      r(ink,9,23,7,3);r(orange,10,24,4);
    } else {
      for(const x of rear?[10,22]:[7,16]) {
        b(ink,x,21,9,9,2);r(steel,x+1,23,7,5);r(night,x+2,24,5,3);
        r(teal,x+3,24,3,2);
      }
      if(!rear) {r(ink,27,23,6,4);r(orange,27,24,4);}
    }
    for(const x of rear?[10,24]:[14,25]) {
      b(ink,x,30,7,6);r(steel,x+1,31,5,2);
      if(!rear) r(orange,x+4,33,2,2);
    }
    if(side) {
      b(ink,10,19,12,6);r(red,11,20,10,3);r(gold,12,21,5);
    }
  }

  function turnedMech(d,dir) {
    const {b,r,l}=d,back=dir>2;
    b(ink,6,16,28,19,4);b(rose,8,18,24,14,3);
    if(dir!==4) {
      b(ink,24,9,15,21,4);r(red,26,12,10,13);r(gold,29,14,8,4);
    }
    b(ink,6,2,28,23,5);b(rose,8,4,24,18,4);
    b(red,9,4,21,13,3);r(pink,13,4,11,2);
    if(back) {
      b(ink,dir===3?9:11,9,18,12,2);
      for(let i=0;i<3;i++) r(steel,dir===3?11:13,11+3*i,14,2);
      r(gold,dir===3?11:13,12,7);
    } else {
      const x=dir===1?14:21;
      b(ink,x,9,36-x,12,3);r(navy,x+1,11,33-x,6);
      l(red,x+1,12,x+6,15,3);l(sun,x+2,13,x+6,15,2);
      if(dir===1) {l(red,25,15,30,12,3);l(sun,25,15,30,13,2);}
      b(ink,x+4,18,10,6);r(steel,x+5,19,7);
    }
    for(const x of dir===4?[0,27]:[dir===2?7:1]) {
      b(ink,x,8,13,23,3);b(rose,x+1,10,11,17,2);
      b(red,x+2,10,9,10,2);r(pink,x+3,10,7,2);r(gold,x+1,15,11,3);
      r(ink,x+3,0,6,12);r(orange,x+4,2,4,8);r(sun,x+4,2,2,5);
    }
    if(back) {
      const x=dir===3?6:11;
      b(ink,x,17,18,17,3);b(navy,x+2,19,14,13,2);
      b(ink,x+4,20,10,10,2);b(orange,x+5,21,8,8,2);
      r(sun,x+7,23,4,4);r(white,x+7,23,2,2);
      r(steel,x+4,30,10);
    }
    if(dir!==4) {
      const x=dir===1?5:dir===2?10:22,y=dir===3?18:22;
      b(ink,x,y,39-x,12,3);b(navy,x+2,y+2,35-x,8,2);
      r(steel,x+3,y+2,31-x,2);r(gold,x+4,y+5,7,3);
      for(const a of [27,31]) r(ink,a,y+1,2,10);
      b(ink,dir===1?20:31,y-1,dir===1?14:8,14,2);
      r(steel,dir===1?22:33,y+1,dir===1?10:4,10);
      if(dir===1) {b(ink,23,y+2,8,8,2);r(orange,25,y+4,4,4);r(sun,25,y+4,2,2);}
    }
  }

  function turned(d,g,kind,f,team,dir) {
    const {b,r}=d, ally=team===0, shield=kind==='shield';
    const bio=kind==='zombie'||kind==='mother', big=kind==='boss';
    const col=bio?grass:ally?navy:specialistColors[kind]||red;
    if(kind==='drone') {
      g.translate(0,[2,3,4,3][f]);turnedDrone(d,f,dir);return;
    }
    boots(d,f,dir,col,big);
    g.translate(0,f%2);
    if (bio) {turnedInfected(d,f,dir,kind==='mother');return;}
    if (big) {turnedMech(d,dir);return;}
    if (dir>2) {
      if (shield) turnedShield(d,dir);
      else if(dir===3) sideArm(d,kind,dir,col);
    }
    b(ink,dir===2?11:8,22,dir===2?18:24,13,3);
    b(col,dir===2?13:10,24,dir===2?14:20,9,2);r(night,13,27,14,6);
    if(dir<3) fieldPack(d,kind,dir,col);
    if(ally) catProfile(d,dir,kind==='hero');
    else helmet(d,kind,dir,col);
    const shoulder=dir===1?7:dir===2?11:dir===3?17:7;
    b(ink,shoulder,23,9,11,2);b(col,shoulder+1,25,7,6);
    r(ally?steel:ice,shoulder+2,25,4);
    if(dir>=3) fieldPack(d,kind,dir,col);
    else if(shield) turnedShield(d,dir);
    else sideArm(d,kind,dir,ally?orange:col);
    if(dir===4) {b(ink,27,24,7,10);r(col,28,26,5,4);}
  }

  // 近战兵独立绘制，四帧里改变挥臂、刀锋和围巾的相位，不复用步枪兵的持枪姿势。
  function runnerArm(d,x,y,sign) {
    const {r,b,l,p}=d;
    const tip=x+sign*4;
    p(ink,[x-4,y+1,x+4,y+1,tip+3,y-6,tip,y-12,tip-3,y-6]);
    p(teal,[x-2,y,x+2,y,tip+1,y-6,tip,y-9,tip-1,y-6]);
    l(white,tip,y-8,x,y-1);
    b(ink,x-5,y-2,10,8,2); b('#326d9d',x-3,y,6,4);
    r(ice,x-3,y,6);r(teal,x-2,y+2,4,2); r(ink,x-5,y-3,10,2);r(sun,x-4,y-3,8);
  }
  function runner(d,g,f,dir) {
    const {r,b,l,p}=d, speed='#2ceaba', pine='#00757c';
    const step=[0,1,0,-1][f],sway=[-2,0,2,1][f],front=dir<3;
    boots(d,f,dir,speed,false);
    g.translate(0,f%2);
    const narrow=dir===2, swing=dir>0&&dir<4;
    const cx=[20,22,23,22,20][dir];
    const flutter=dir===4?6:dir===0?3:0;
    p(ink,[cx,20,flutter,12+sway,flutter+3,20+sway,flutter,23+sway,13,28,cx,27]);
    p(rose,[cx,22,flutter+3,16+sway,flutter+6,21+sway,flutter+3,22+sway,14,26,cx,26]);
    l(pink,flutter+4,17+sway,15,22,2);
    if (swing) runnerArm(d,33,26+step*3,1);
    b(ink,9,21,22,14,4);b(pine,11,23,18,10,3);r(night,13,26,14,7);
    r(teal,14,29,10,2);r(ink,18,28,4,5);r(gold,19,29,2,2);
    // 后掠的两只耳翼与一体式反光镜。
    const a=cx-14,w=narrow?26:28;
    p(ink,[a,14,a-2,2,a+2,2,a+11,8,a+w-10,8,a+w-3,2,a+w,2,a+w-1,16]);
    p(pine,[a+2,13,a,4,a+11,11,a+w-10,11,a+w-2,5,a+w-3,16]);
    l(speed,a+1,5,a+8,11,2);l(speed,a+w-3,6,a+w-8,11,2);
    b(ink,a,6,w,20,6);b(navy,a+2,8,w-4,16,4);b(night,a+2,11,w-4,12,4);
    r(steel,a+6,8,w-13,2);r(ice,a+7,8,5);
    const x=[8,15,23,12,9][dir],end=[32,35,37,28,31][dir];
    if(front) {
      b(ink,x-1,12,end-x+2,11,3);b(pine,x+1,14,end-x-2,7,2);
      p(speed,[x+1,14,end-1,14,end-3,18,x+5,18]);
      l(white,x+3,14,x+6,14); l(white,x+7,14,x+4,17);
      l(ink,x+3,16,x+7,18,2);r(mint,x+4,16,3);
      if(!narrow) {l(ink,end-5,16,end-9,18,2);r(mint,end-5,16,3);}
    } else {
      b(ink,x,12,end-x,10,3);r(pine,x+2,14,end-x-4,6);
      for(const k of [0,4]) {l(speed,x+4,14+k,x+8,16+k,2);l(speed,x+8,16+k,end-5,14+k,2);}
    }
    if(swing) {
      const ear=[0,11,18,29][dir];
      b(ink,ear-4,12,9,12,3);b(pine,ear-2,14,5,8,2);
      r(speed,ear-2,15,4,3);r(white,ear-1,15,2);
    }
    b(ink,8,21,25,7,2);r(rose,10,23,21,3);r(red,10,23,15,2);r(pink,12,23,7);
    if(!front) {
      b(ink,13,22,8,6);r(red,14,23,6,3);
      p(ink,[15,24,4,28+sway,3,34+sway,11,32+sway,16,34+sway,19,25]);
      p(red,[15,25,6,29+sway,5,31+sway,12,29+sway,15,31+sway,17,25]);
    }
    if (swing) {
      l(ink,15,24,9+step*3,28,6);l(pine,16,25,10+step*3,28,3);
      runnerArm(d,10+step*3,28-sway,-1);
    } else {
      runnerArm(d,8,28-step*2,-1);runnerArm(d,32,28+step*2,1);
    }
  }
  function timePack(d,cx,y,w) {
    const {r,b,l}=d;
    b(ink,cx-w,y,2*w,14,3);
    for(let x=cx-w+2;x<cx+w-3;x+=5) {
      b(rose,x,y+2,4,10);r(red,x,y+2,3,8);r(pink,x,y+3,1,6);
    }
    r(ink,cx-w,y+5,w*2,4);r(steel,cx-w+1,y+6,w*2-2);
    b(ink,cx-6,y+3,12,8,2);
    for(const dx of [-4,1]) {r(gold,cx+dx,y+5,3,4);r(rose,cx+dx+1,y+6,1,2);}
    l(teal,cx-3,y+10,cx,y+12);l(teal,cx,y+12,cx+4,y+10);
  }
  function bomber(d,g,f,dir) {
    const {r,b,l,p}=d, back=dir>=3, turn=dir>0&&dir<4;
    const step=[0,1,0,-1][f],cx=[20,21,22,21,20][dir], fuse=cx+(turn?-4:0);
    boots(d,f,dir,orange,false);
    g.translate(0,f%2);
    b(ink,4,20,32,15,4);b(rose,6,22,28,11,3);b(rust,8,23,24,8,3);
    for(const side of [-1,1]) {
      const x=15+side*13,y=23+step*side;
      b(ink,x,y,10,11,3);b(navy,x+2,y+2,6,7);r(steel,x+2,y+2,6,2);r(gold,x+3,y+6,4,2);
    }
    // 球形火药头盔、黄黑警示纹和会跳动的引信。
    b(ink,cx-15,6,30,21,7);b(night,cx-13,8,26,17,5);b(navy,cx-12,8,23,12,5);
    r(steel,cx-7,8,13,2);r(ice,cx-7,8,5);r(ice,cx-10,10,3,2);
    b(ink,fuse-5,3,10,6);r(rust,fuse-3,5,6,3);r(gold,fuse-3,5,6);
    l(ink,fuse-1,4,fuse+5,0,3);l(sun,fuse,5,fuse+6,1);
    const tip=fuse+6+step;
    r(red,tip-3,1,7,3);r(gold,tip-1,0,3,5);r(white,tip,1,2,2);r(orange,tip+4,3+(f&2),2,2);
    r(ink,cx-13,11,26,6);r(gold,cx-12,12,24,4);
    for(let x=cx-12;x<cx+11;x+=6) l(ink,x,14,x+3,11,2);
    if(!back) {
      const x=[8,13,23][dir], w=[24,21,13][dir];
      b(ink,x,14,w,11,3);b(rose,x+2,16,w-4,7,2);
      for(const u of dir===2?[x+6]:[x+6,x+w-7]) {
        b(ink,u-3,15,7,9,2);r(red,u-2,17,5,5);r(sun,u-1,17,3,4);r(white,u-1,17,2);
      }
    } else {
      const x=dir===4?20:15;
      b(ink,x-7,15,14,10,2);p(gold,[x,15,x+7,24,x-7,24]);
      r(ink,x-1,18,2,3);r(ink,x-1,22,2);
    }
    if(turn) {
      const x=[0,6,12,26][dir];
      b(ink,x,14,9,11,3);b(steel,x+2,16,5,7);r(orange,x+3,16,3,6);r(sun,x+3,16,3,2);
    }
    timePack(d,[20,24,11,15,20][dir],dir===2?20:23,dir===2?9:11);
    if(dir===2) {b(ink,22,24,11,10,3);b(steel,24,26,7,6);r(orange,25,28,5,2);}
  }

  function heroCrest(d,dir) {
    const {p,b,l,r}=d;
    const x=[20,24,30,16,19][dir];
    const y=dir>2?1:0;
    p(ink,[x-10,y+2,x-4,y+4,x,y,x+4,y+4,x+10,y+2,x+7,y+8,x-7,y+8]);
    p(gold,[x-8,y+4,x-3,y+5,x,y+1,x+3,y+5,x+8,y+4,x+6,y+7,x-6,y+7]);
    r(sun,x-4,y+5,8);b(night,x-2,y+3,5,5);r(teal,x-1,y+4,3,3);r(white,x-1,y+4);
    if(dir>=3) {
      const u=dir===3?9:14;
      b(ink,u-1,16,14,11,3);paw(d,u,17,gold);
    } else {
      l(ink,0,17,7,20,3);l(gold,1,18,7,21);r(red,3,19,3);
    }
  }
  function sprite(kind, frame, team, direction) {
    const f=frame&3, dir=direction&7, key=kind+f+team+':'+dir;
    if (sprites[key]) return sprites[key];
    const c=canvas(40), g=c.getContext('2d'), d=pen(c), {b,r,l}=d;
    if (dir>4) {
      g.translate(40,0);g.scale(-1,1);
      g.drawImage(sprite(kind,f,team,8-dir),0,0);
      return (sprites[key]=c);
    }
    if (kind==='runner'||kind==='bomber') {
      if(kind==='runner') runner(d,g,f,dir);
      else bomber(d,g,f,dir);
      return (sprites[key]=c);
    }
    if (dir) {
      turned(d,g,kind,f,team,dir);
      if(kind==='hero')heroCrest(d,dir);
      return (sprites[key]=c);
    }
    const bio=kind==='zombie'||kind==='mother', ally=team===0, big=kind==='boss';
    const color=bio?grass:ally?navy:specialistColors[kind]||red;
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
    else if (specialists[kind]) specialist(d,kind);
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
        if(kind==='hero')heroCrest(d,0);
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
    const heavy=id==='hmg', mg=id==='mg'||heavy, sniper=id==='sniper';
    const accent=sniper?teal:heavy?lime:mg?gold:orange;
    const trim=sniper||heavy?jade:mg?rust:brown;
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
    if(heavy) {heavyFeed(d,ads);return;}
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
  function angledMag(d,x,y) {
    const {r,l,p}=d;
    p(ink,[x-7,y,x+11,y,x-1,y+40,x-23,y+36]);
    p(navy,[x-6,y+2,x+8,y+2,x-3,y+37,x-20,y+34]);
    p(night,[x+4,y+2,x+8,y+2,x-3,y+37,x-9,y+36]);
    l(steel,x-5,y+3,x-17,y+31,2);l(ice,x-5,y+3,x-11,y+17);
    for(let i=0;i<4;i++) {
      const u=x-6-i*2,v=y+8+i*5;
      l(ink,u,v,u+7,v+1,3);l('#3fe7bc',u+1,v,u+5,v+1);
    }
    p(ink,[x-21,y+30,x+1,y+34,x-1,y+41,x-25,y+37]);
    l(teal,x-21,y+33,x-3,y+36,2);
    r(gold,x-4,y,12,4);r(sun,x-4,y,9,2);
  }
  function smg(d,ads) {
    const {r,l,p,b}=d,mintGreen='#40dfb6',frosted='#b7ffe3',aqua='#188588';
    const x=Math.round(143-23*ads),y=Math.round(84-5*ads);
    const u=Math.round(199-79*ads),v=Math.round(109-8*ads);
    const fore=Math.round(159-42*ads),front=Math.round(93-4*ads);
    sleeve(d,fore-18,front+18,true);sleeve(d,u-1,v+21,false);
    angledMag(d,fore+12,front+10);
    // 短截消焰器和白色护木，低矮方形瞄具与狂怒的双耳照门区分开。
    b(ink,x-9,y-6,19,17,3);b(navy,x-7,y-4,15,12,2);
    r(ice,x-6,y-4,13,2);r(mintGreen,x-6,y,13,4);
    for(const k of [-4,0,4]) r(ink,x+k,y-2,2,7);
    p(ink,[x-3,y+1,x+9,y-4,u+18,v-7,u+21,v+33,u-20,v+30,u-24,v+16,x-3,y+18]);
    p(navy,[x-1,y+3,u-17,v-2,u-20,v+15,x-1,y+16]);
    p(ice,[x-1,y+1,x+10,y-1,u+18,v-5,u-17,v-2]);
    p(white,[x-1,y+1,x+5,y,u-6,v-4,u-17,v-2]);
    p(mintGreen,[x,y+2,u-17,v,u-20,v+11,x,y+9]);
    if(ads<.625) {
      l(ice,x+1,y+2,u-21,v-3,2);
      for(let i=0;i<4;i++) l(night,x+4+i*6,y+6+i*3,x+2+i*6,y+11+i*3,2);
      b(ink,fore+3,front+4,17,10,2);r(steel,fore+5,front+6,12,6);
      r(frosted,fore+6,front+6,9,2);r(ink,fore+11,front+9,4,2);
    }
    b(ink,u-23,v-8,46,33,5);b(aqua,u-21,v-6,42,29,4);
    b(ice,u-21,v-6,42,17,4);r(white,u-16,v-6,32,3);
    b(night,u-17,v+3,34,18,3);r(steel,u-14,v+5,28,3);
    b(ink,u-12,v+8,24,10,2);r(mintGreen,u-10,v+10,20,5);
    for(const i of [-7,-1,5]) r(navy,u+i,v+11,2,4);
    const a=u-Math.round(12*(1-ads)),h=v-15;
    b(ink,a-15,h-8,31,21,4);b(mintGreen,a-13,h-6,27,17,3);
    b(ice,a-12,h-6,25,11,2);r(white,a-9,h-6,18,2);
    b(ink,a-10,h-3,21,11,2);b(navy,a-8,h-1,17,7);
    r(teal,a-7,h+1,4,2);r(teal,a+4,h+1,4,2);r(red,a-1,h,3,3);
    for(const k of [-1,1]) {
      b(ink,u+17*k-2,v-1,5,7);r(steel,u+17*k-1,v,3,3);r(white,u+17*k-1,v,2);
    }
  }
  function frenzy(d,ads) {
    const {b,r,p,l}=d, violet='#7d4bb3', orchid='#ba85ff', pearl='#e7bcff';
    const x=Math.round(142-22*ads),y=Math.round(82-4*ads);
    const u=Math.round(190-70*ads),v=Math.round(108-9*ads);
    sleeve(d,u-29,v+6,true);sleeve(d,u+3,v+25,false);
    p(ink,[u-16,v-3,u+15,v-3,u+21,v+42,u-8,v+42]);
    p(navy,[u-14,v,u+12,v,u+18,v+42,u-6,v+42]);
    for(let k=0;k<4;k++) l(steel,u-7+k*5,v+8,u-4+k*5,v+32,2);
    b(ink,x-9,y-4,18,15,3);b(violet,x-7,y-2,14,11,2);
    r(orchid,x-6,y-2,11,3);r(teal,x-7,y+1,14,4);r(white,x-5,y+1,4);
    p(ink,[x-4,y,x+10,y-2,u+17,v-6,u+17,v+18,u-18,v+18,x-4,y+15]);
    p(violet,[x-2,y+2,u-14,v-4,u-15,v+16,x-2,y+12]);
    p(orchid,[x-2,y+1,x+10,y,u+15,v-4,u-15,v-3]);l(pearl,x-2,y+1,u-15,v-4,2);
    if(ads<.625) {
      l(ink,x-2,y+4,u-19,v+1,7);
      for(let i=0;i<4;i++) {const t=i*.18; l(teal,x+1+34*t,y+5+20*t,x+1+34*t,y+8+20*t,2);}
      l(orchid,x,y+11,u-17,v+12,2);
      b(ink,u-34,v+3,18,13,3);b(orange,u-32,v+5,14,9,3);r(gold,u-29,v+5,8,2);
    }
    b(ink,x-1,y-7,7,9);r(teal,x+1,y-5,3,4);r(white,x+1,y-5,3);
    b(ink,u-17,v-6,35,24,4); b(violet,u-15,v-4,31,20,3);
    b(night,u-13,v,27,14,2);r(pearl,u-11,v-4,23,2);
    for(const k of [-1,1]) {
      const a=u+k*11;
      b(ink,a-5,v-17,11,15,2);b(violet,a-3,v-15,7,11,2);
      r(orchid,a-3,v-14,6,4);r(teal,a-1,v-11,3,5);r(white,a-1,v-11,3);
      r(steel,u+k*11-1,v+5,3,3);
    }
    r(ink,u-6,v-10,13,7);r(pink,u-1,v-8,3,3);
    // 紫色紧凑机匣下方的双色 V 形灯带。
    for(let k=0;k<2;k++) {l(teal,u-7,v+2+k*5,u,v+5+k*5,2);l(teal,u,v+5+k*5,u+7,v+2+k*5,2);}
    r(pearl,u-12,v+19,26,2);
  }
  function ammoBox(d,x,y) {
    const {b,r,l}=d;
    b(ink,x,y,37,33,4);b(jade,x+2,y+2,33,29,3);b('#378e77',x+3,y+4,27,24,2);
    r(ink,x+2,y+7,33,3);r(lime,x+2,y+3,31,4);r(mint,x+5,y+3,22);
    for(const i of [5,12,19,26]) {
      b(ink,x+i,y+12,5,15);r(jade,x+i+1,y+13,3,13);r('#5ad898',x+i+1,y+13,1,11);
    }
    b(ink,x+13,y+5,11,9);r(orange,x+15,y+7,7,5);r(sun,x+16,y+7,4);
    l(white,x+3,y+11,x+3,y+19);r(gold,x+5,y+29,23);
  }
  function heavyFeed(d,ads) {
    const {r,b,l,p}=d;
    const x=Math.round(186-66*ads), y=Math.round(100-6*ads);
    const endX=Math.round(220-100*ads);
    // 肩托加宽，显示单侧外置机匣与折叠提把。供弹链跨过左侧箱盖。
    p(ink,[x-20,y-10,x+16,y-10,endX+31,y+10,endX+31,y+43,endX-27,y+43,x-20,y+16]);
    p(jade,[x-18,y-8,x+15,y-8,endX+29,y+11,endX+29,y+41,endX-25,y+41,x-18,y+15]);
    p('#409579',[x-18,y-8,x+15,y-8,endX+29,y+11,endX-25,y+11]);
    l(mint,x-18,y-8,endX-25,y+11,2);
    b(ink,endX-27,y+9,56,32,5);b(jade,endX-25,y+11,52,28,4);
    r('#61c893',endX-22,y+12,44,4);r(mint,endX-22,y+12,35);
    b(ink,endX-19,y+17,38,17,2);r(navy,endX-17,y+19,34,13);
    for(const i of [-13,-6,1,8]) l(gold,endX+i,y+25,endX+i+4,y+20,3);
    r(steel,endX-14,y+29,28,2);
    b(ink,x-18,y-23,37,30,5);b(jade,x-16,y-21,33,26,4);
    b('#58b887',x-16,y-21,32,18,3);b(ink,x-12,y-17,25,14,3);
    r(ice,x-12,y-21,24,2);r(night,x-10,y-15,21,9);
    r(teal,x-9,y-13,6,3);r(teal,x+4,y-13,6,3);r(red,x-1,y-12,3,4);
    r(ink,x-10,y,21,4);r(lime,x-8,y+1,16,2);
    ammoBox(d,x-53,y+6);
    for(let i=0;i<5;i++) {
      const a=x-42+i*5,t=y+Math.round((i-1)*(i-1)*.65)-3;
      b(ink,a-1,t-2,8,14,2);b(rust,a,t,6,10);r(gold,a,t+1,5,8);r(sun,a+1,t+1,2,6);
      r(night,a-1,t+6,8,3);r(steel,a,t+6,5);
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
    r(gold,u-4,v+11,7,2); r(sun,u-3,v+8,2);
    for(const k of [-12,10]) {
      r(steel,u+k,v+8,3,8); r(ice,u+k,v+8,2,2);
      r(ink,u+k,v+12,3);r(ink,u+k,v+14,3);
    }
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
  // 转轮正对机匣，四个弹位会跟随库存明灭。换弹时左手托起新的整轮弹鼓。
  function cylinder(d,x,y,ammo) {
    const {b,r}=d;
    b(ink,x-22,y-22,45,45,13); b(rust,x-20,y-20,41,41,12);
    b(gold,x-20,y-20,40,37,11); b(navy,x-18,y-18,37,37,11);
    r(white,x-9,y-20,13,2);r(sun,x-18,y-11,2,6);
    b(ink,x-17,y-17,35,35,10); b(night,x-15,y-15,31,31,9);
    r(rose,x-22,y-4,3,9);r(red,x-22,y-4,3,5);r(gold,x-22,y-4,3);
    r(rose,x+20,y-4,3,9);r(red,x+20,y-4,3,5);r(gold,x+20,y-4,3);
    for (let i=0;i<4;i++) {
      const u=x+[-8,8,8,-8][i], v=y+[-8,-8,8,8][i];
      b(ink,u-6,v-6,13,13,4); b(navy,u-5,v-5,11,11,3);
      b(ink,u-4,v-4,9,9,3); r(steel,u-2,v-5,5);
      if (ammo<=i) continue;
      b(rust,u-5,v-5,11,11,3);b(gold,u-5,v-5,10,9,3);
      r(white,u-3,v-4,6);r(sun,u-4,v-3,2,4);
      b(brown,u-2,v-2,5,5);r(orange,u-1,v-1,3,3);r(sun,u-1,v-1,2);
    }
    b(ink,x-6,y-6,13,13,4);b(teal,x-3,y-1,7,5);b(white,x-1,y-2,3,3);
    for(let i=-1;i<=1;i++)r(ice,x+i*3-1,y-5+Math.abs(i),2,2);
  }
  function tube(d,x,y,w,u,v,h,base,side,ridge,light) {
    const {b,r,p,l}=d;
    const edge=(color,k,m,q,z)=>p(color,[x+Math.round(k*w),y+Math.round(m*w),
      u+Math.round(k*h),v+Math.round(m*h),u+Math.round(q*h),v+Math.round(z*h),
      x+Math.round(q*w),y+Math.round(z*w)]);
    b(ink,x-w-2,y-w-2,2*w+5,2*w+5,Math.round(.56*w));
    edge(ink,.57,-1.14,-.47,1.2);
    edge(ink,-1.12,-.5,-1.12,.6);
    edge(ink,-1.12,.5,-.45,1.1);
    b(ink,u-h-2,v-h-2,2*h+5,2*h+5,Math.round(.57*h));
    b(base,x-w,y-w,2*w+1,2*w+1,Math.round(.55*w));
    edge(base,-1,-.49,-.42,1); edge(base,-.42,-1,.44,-1);
    edge(side,-1,-.48,-1,.4);edge(ridge,-1,-.46,-.44,-1);
    edge(light,-.45,-1,.42,-1);
    l(light,x-w,y-Math.round(w*.42),u-h,v-Math.round(h*.42));
    b(base,u-h,v-h,2*h+1,2*h+1,Math.round(.55*h));
  }
  function launcher(d,ads,ammo) {
    const {b,p,r,l}=d;
    const cx=t=>120+Math.round((19+67*t)*(1-ads));
    const cy=t=>Math.round(84+35*t+ads*(2-7*t));
    const rad=t=>10+Math.round(t*13);
    // 圆筒的外壳、上平面和两条切面共用同一组透视截面。
    function band(start,end,lip,base,side,ridge,light) {
      const x=cx(start),u=cx(end),y=cy(start),v=cy(end);
      const w=rad(start)+lip,h=rad(end)+lip;
      tube(d,x,y,w,u,v,h,base,side,ridge,light);
    }
    sleeve(d,cx(.44)-16,cy(.44)+17,true);
    sleeve(d,cx(.91)+6,cy(.91)+18,false);
    band(0,.18,2,rose,red,pink,white);
    band(.17,.25,0,brown,orange,gold,sun);
    band(.25,.54,0,night,navy,steel,sky);
    for(let i=0;i<3;i++) {
      const f=.28+.085*i;
      l(ink,cx(f)-rad(f),cy(f)-5,cx(f)-rad(f)+1,cy(f)+5,3);
      r(teal,cx(f)-rad(f),cy(f)-4,2,5);
    }
    band(.53,.62,4,brown,rust,orange,sun);
    band(.64,.97,1,rose,red,pink,ice);
    const x=cx(1),y=cy(1);
    if(ads<.6) {
      const a=cx(.65)-rad(.65),f=cy(.65);
      p(ink,[a-2,f-8,x-19,y-9,x-19,y+7,a-2,f+4]);
      p(rose,[a,f-5,x-19,y-7,x-19,y+3,a,f+3]);
      p(red,[a,f-5,x-19,y-7,x-19,y-3,a,f]);
      l(gold,a-2,f-3,a+4,f,2);l(gold,a-2,f+2,a+4,f,2);
      b(ink,a-16,f+3,20,13,4); b(orange,a-14,f+5,16,9,3);
      r(gold,a-12,f+5,10,2);r(rust,a-11,f+10,12,3);
    }
    cylinder(d,x,y,ammo);
    // 双色耳形机械照门，中央留出准星与飞行弹的视野。
    const u=cx(.72), v=cy(.72)-21;
    b(ink,u-14,v-5,29,17,4);b(navy,u-12,v-3,25,13,3);
    r(steel,u-9,v+7,19,2);r(ink,u-4,v+7,9,2);
    for (const i of [-1,1]) {
      const e=u+i*11;
      p(ink,[e+i*3,v+3,e+i*3,v-12,e-i*5,v-6,e-i*5,v+3]);
      p(gold,[e+i,v,e+i,v-9,e-i*4,v-4,e-i*4,v]);
      p(red,[e+i,v,e+i,v-6,e-i*3,v-3,e-i*3,v]);
      r(ice,e-2,v-2,5,2);
      r(teal,u+i*8-2,v+2,5,2);
    }
    b(ink,u-5,v-5,11,11,3);r(orange,u-1,v,3,4);r(sun,u-1,v,3,2);
    r(ink,x-8,y-24,17,6);r(steel,x-7,y-24,15);
    for (let i=0;i<4;i++) r(i<ammo?teal:navy,x-7+i*4,y-22,3,2);
  }
  // 金色轮座与六发弹底。轮心的星形警徽在最后一发射出后也会保留。
  function sixChambers(d,x,y,ammo) {
    const {b,r,p}=d;
    b(ink,x-19,y-18,39,37,11);b(brown,x-17,y-16,35,33,10);
    b(gold,x-17,y-16,34,31,9);b(rust,x-15,y-14,31,29,8);
    b(ink,x-14,y-13,29,27,8);b(navy,x-13,y-12,27,25,7);r(white,x-8,y-16,15);
    for(let i=0;i<6;i++) {
      const u=x+[0,9,9,0,-9,-9][i],v=y+[-10,-5,5,10,5,-5][i];
      b(ink,u-4,v-4,9,9,3);r(steel,u-2,v+3,5);
      if(i>=ammo) continue;
      b(orange,u-3,v-3,7,7,2);b(gold,u-3,v-3,6,6,2);
      r(sun,u-2,v-3,5);r(white,u-2,v-2,2,2);r(brown,u-1,v-1,3,3);r(sun,u,v);
    }
    p(ink,[x,y-7,x+3,y-3,x+8,y-2,x+5,y+2,x+6,y+7,x,y+4,x-6,y+7,x-5,y+2,x-8,y-2,x-3,y-3]);
    p(gold,[x,y-5,x+2,y-1,x+6,y-1,x+3,y+1,x+4,y+5,x,y+3,x-4,y+5,x-3,y+1,x-6,y-1,x-2,y-1]);
    r(white,x-1,y-1,3,3);
  }
  function sheriff(d,ads,ammo) {
    const {b,p,l,r}=d;
    const x=Math.round(145-25*ads),y=Math.round(83-2*ads);
    const u=Math.round(182-62*ads),v=Math.round(110-6*ads);
    sleeve(d,u+3,v+20,false);sleeve(d,u-22,v+14,true);
    p(ink,[u-13,v,u+13,v,u+26,v+39,u-6,v+39]);
    p(brown,[u-11,v,u+11,v,u+23,v+37,u-4,v+37]);
    for(let k=0;k<4;k++) l(rust,u+2+k*3,v+18,u+7+k*3,v+31,2);
    // 加长的八角枪管，铜色散热窗，转轮两侧的金属托架。
    p(ink,[x-10,y-3,x+9,y-3,u+16,v-11,u+13,v+12,u-16,v+10,x-10,y+9]);
    p(rust,[x-8,y,u-14,v-10,u-15,v+7,x-8,y+8]);
    p(gold,[x-8,y-1,x+8,y-1,u+14,v-11,u-14,v-9]);
    p(sun,[x-7,y-1,x-2,y-1,u-5,v-11,u-13,v-9]);l(white,x-7,y-1,u-14,v-10);
    l(ink,x-8,y+6,u-16,v+6,2);l(orange,x-8,y+4,u-16,v+3,2);
    for(let i=0;i<3;i++) {
      const k=.14+i*.14,a=x-6+(u-x-8)*k,t=y+1+(v-y-9)*k;
      l(brown,a,t,a,t+3,2);
    }
    b(ink,x-3,y-6,7,6);r(red,x-1,y-4,3,3);r(white,x-1,y-4,2);
    if(ads<.5) {
      l(ink,u-30,v-9,u-12,v-15,10);l(orange,u-29,v-8,u-11,v-14,7);
      l(sun,u-29,v-8,u-11,v-14,2);
      l(brown,u-25,v-5,u-13,v-9,2);
    }
    sixChambers(d,u,v,ammo);
    for(const k of [-1,1]) {
      const a=u+10*k;
      b(ink,a-4,v-23,9,10,2);r(orange,a-2,v-21,5,5);r(white,a-2,v-21,5,2);
    }
    r(ink,u-5,v-20,11,5);r(red,u-1,v-19,3,3);
  }
  function shorty(d,ads,ammo) {
    const {b,p,l,r}=d;
    const x=Math.round(146-26*ads),y=Math.round(85-1*ads);
    const u=Math.round(184-64*ads),v=Math.round(111-7*ads);
    sleeve(d,u+4,v+22,false);sleeve(d,x-1,y+23,true);
    p(ink,[x-13,y+2,u+25,v-1,u+18,v+36,u-8,v+36,u-30,v+7]);
    p(brown,[u-26,v,u+23,v,u+15,v+35,u-6,v+35]);
    // 两支红铜枪管有各自的准星、夹箍与弹壳底座，右管在左管后方。
    for(const k of [1,-1]) {
      const a=x+k*8,q=u+k*13;
      tube(d,a,y,7,q,v,12,rose,brown,rust,orange);
      l(sun,a-4,y-6,q-6,v-11,2); l(white,a-3,y-6,q-6,v-11);
      for(const s of [.12,.48]) {
        const h=Math.round(7+5*s),cx=Math.round(a+(q-a)*s),cy=Math.round(y+(v-y)*s);
        l(ink,cx-h,cy-3,cx-h*.4,cy-h,3);r(ink,cx-h*.4,cy-h,h,3);
        l(steel,cx-h,cy-3,cx-h*.4,cy-h);r(ice,cx-h*.4,cy-h,h);
      }
      b(ink,q-13,v-13,27,27,8);b(rust,q-11,v-11,23,23,7);
      b(red,q-10,v-10,21,21,6);b(ink,q-8,v-8,17,17,5);
      r(pink,q-5,v-10,11);r(white,q-6,v-9,5);
      if(ammo>(k>0?1:0)) {
        b(orange,q-7,v-7,15,15,4);b(gold,q-6,v-6,13,12,4);
        b(brown,q-4,v-4,9,9,2);b(red,q-3,v-3,7,7,2);r(sun,q-1,v-1,3,3);
        r(white,q-3,v-6,7,2);r(white,q-6,v-3,2,4);
      } else {r(steel,q-5,v+5,11);r(rose,q-3,v+4,7);}
    }
    b(ink,x-2,y-10,5,7);r(sun,x-1,y-9,3,3);
    b(ink,u-6,v-14,13,11,3);r(steel,u-4,v-12,9,6);r(red,u-2,v-11,5,3);
    b(ink,u-14,v+10,29,12,3);r(rose,u-12,v+12,25,6);r(pink,u-10,v+12,21);
    for(const k of [-1,1]) r(gold,u+k*9-1,v+14,3,2);
  }
  function rocketTube(d,ads,ammo) {
    const {b,r,p,l}=d;
    const cx=t=>120+Math.round((23+75*t)*(1-ads)),cy=t=>Math.round(90+44*t-ads*t*2);
    const band=(a,z,extra,base,shade,face,light)=>{
      tube(d,cx(a),cy(a),Math.round(11+16*a)+extra,cx(z),cy(z),Math.round(11+16*z)+extra,base,shade,face,light);
    };
    sleeve(d,cx(.39)-20,cy(.39)+12,true);
    sleeve(d,cx(.85),cy(.85)+25,false);
    band(0,.12,3,rose,red,pink,white);
    band(.1,.36,0,navy,steel,ice,white);
    band(.29,.36,1,navy,night,teal,ice);
    band(.37,.69,1,navy,steel,sky,ice);
    band(.67,.76,3,brown,red,orange,sun);
    band(.78,1.45,2,night,navy,steel,ice);
    const u=cx(.75),v=cy(.75)-27;
    // 火箭筒使用展开的支架和开放式瞄具，五格独立灯条显示一次性弹药余量。
    b(ink,u-20,v+2,41,20,4);b(navy,u-18,v+4,37,15,3);
    b(ink,u-15,v+7,31,10,2);r(ice,u-13,v+6,26);
    for(let i=0;i<5;i++) {
      const x=u-12+i*5;
      r(i<ammo?teal:navy,x,v+9,4,6);r(i<ammo?white:steel,x,v+9,4,2);
    }
    for(const k of [-1,1]) {
      const x=u+k*14;
      b(ink,x-5,v-15,11,22,3);b(red,x-3,v-13,7,16,2);r(white,x-3,v-11,7,4);r(rose,x-2,v-6,5,7);
      r(ink,x-(k>0?7:0),v-7,8,4);r(sun,x-(k>0?6:0),v-6,6,2);
      l(ink,u+18*k,v+18,u+22*k,v+34,5);l(sky,u+19*k,v+19,u+23*k,v+32,2);
    }
    const x=cx(.1),y=cy(.1);
    r(ink,x-3,y-17,7,8);r(orange,x-1,y-16,3,5);r(white,x-1,y-16,3,2);
    b(ink,u-7,v+19,15,16,2);p(red,[u-5,v+27,u,v+21,u+5,v+27,u+5,v+32,u,v+29,u-5,v+32]);
    l(sun,u-4,v+27,u,v+23);l(sun,u,v+23,u+4,v+27);
    if(ads<.55) {
      const a=cx(.48)-17,h=cy(.48);
      b(ink,a-7,h-5,21,12,3);b(red,a-5,h-3,17,8,2);
      for(const k of [0,5,10]) l(sun,a-4+k,h+2,a-1+k,h-1,2);
    }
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
  // 重剑的刃尖和握柄分开运动。出招迅速，收剑走下方弧线，避免回程再挡准星。
  const swordPoses = [
    [0,195,104,221,20], [2,183,102,153,22], [4,164,99,92,54],
    [6,132,102,49,91], [8,118,104,30,115], [10,123,112,48,143],
    [13,161,129,107,156], [15,189,125,178,90], [17,190,114,175,42],
    [19,186,105,164,23], [22,186,106,166,26]
  ];
  function swordPose(f) {
    let i=1;
    while(f>swordPoses[i][0]) i++;
    const from=swordPoses[i-1],to=swordPoses[i],u=(f-from[0])/(to[0]-from[0]);
    return from.map((v,k)=>Math.round(v+(to[k]-v)*u));
  }
  function heavyBlade(d,f) {
    const {p,b,l,r}=d;
    const [,x,y,tx,ty]=swordPose(f);
    const vx=tx-x, vy=ty-y, m=Math.hypot(vx,vy);
    const point=(t,w)=>[Math.round(x+vx*t-vy*w/m),Math.round(y+vy*t+vx*w/m)];
    function slice(color,pts) {
      const poly=[];
      for(let i=0;i<pts.length;i+=2) poly.push(...point(pts[i],pts[i+1]));
      p(color,poly);
    }
    const line=(c,a,e,q,z,n)=>l(c,...point(a,e),...point(q,z),n);
    if (f>=2 && f<=9) {
      // 断续的青色拖尾在近处跟手，真正能命中的剑气由战场投影。
      for(let i=0;i<16;i++) {
        const a=swordPose(Math.max(0,f-i*.26)), v=swordPose(Math.max(0,f-(i+1)*.26));
        if(!a[0]) break;
        const edge=(k,h)=>[k[3]+h*.5,k[4]+h];
        const w=Math.round(9-i*.45);
        p('#1188d8',[...edge(a,0),...edge(v,0),...edge(v,w),...edge(a,w+1)]);
        p('#69faff',[...edge(a,1),...edge(v,1),...edge(v,w*.6+1),...edge(a,w*.6+1)]);
        if(i<9) l(white,...edge(a,2),...edge(v,2),2);
      }
    }
    const hand=point(-.21,0);
    slice(ink,[0,-7,0,7,-.38,7,-.38,-7]);
    slice(navy,[0,-5,0,5,-.36,5,-.36,-5]);
    line(gold,-.115,-5,-.135,4,2);
    sleeve(d,hand[0]+3,hand[1]+4,false);
    // 双面蓝晶刃、白色开刃、高亮中脊和深色菱形槽。
    slice(ink,[.02,-11,.17,-15,.72,-12,1,0,.72,12,.17,15,.02,11]);
    slice('#1684db',[.04,-9,.18,-13,.71,-10,.96,0,.71,10,.18,13,.04,9]);
    slice(teal,[.05,-8,.18,-12,.71,-10,.96,0,.13,0]);
    slice(white,[.14,-11,.7,-10,.96,0,.7,-7,.19,-9]);
    slice('#66faff',[.14,-9,.69,-7,.93,0,.61,-3,.24,-4]);
    slice('#4050bf',[.1,0,.94,0,.7,6,.18,9]);
    slice('#7cfbff',[.2,10,.7,7,.94,0,.71,10,.2,12]);
    slice(night,[.06,-6,.38,-4,.76,0,.38,4,.06,6]);
    slice('#4388f0',[.08,1,.3,-2,.65,0,.3,2]);
    slice(white,[.36,0,.48,-2,.65,0,.48,2]);
    for(const t of [.26,.36,.72]) {
      const w=t===.36?2:3;
      slice(ink,[t-.06,0,t,-w,t+.06,0,t,w]);
      slice(t===.72?white:gold,[t-.035,0,t,1-w,t+.035,0,t,w-1]);
    }
    line(gold,.22,-10,.43,-9,1);line(white,.3,9,.51,8,1);
    line(ice,.43,7,.59,5,1);line(white,.68,5,.84,1,1);
    // 缎带从护手末端向后飘，两个金翼护住中央爪印。
    const [sx,sy]=point(.07,19);
    const end=sx+(f<13 ? 40 : 29);
    p(ink,[sx-4,sy-4,sx+14,sy-1,end,sy-6,end-6,sy+2,end+2,sy+7,sx+16,sy+11,sx-4,sy+6]);
    p(rose,[sx-2,sy-2,sx+14,sy+1,end-4,sy-3,end-9,sy+2,end-4,sy+6,sx+16,sy+9,sx-2,sy+5]);
    p(red,[sx-1,sy-1,sx+14,sy+1,end-5,sy-3,end-10,sy+3,sx+16,sy+6,sx,sy+3]);
    l(pink,sx,sy,sx+13,sy+2);l(pink,sx+14,sy+2,end-6,sy-2);
    for(const a of [-1,1]) {
      slice(ink,[-.07,3*a,.14,2*a,.23,12*a,.16,16*a,.19,27*a,.06,24*a,-.01,14*a]);
      slice(rust,[-.04,3*a,.13,3*a,.19,12*a,.13,15*a,.16,24*a,.07,22*a,.02,14*a]);
      slice(gold,[0,7*a,.13,3*a,.19,12*a,.11,15*a,.16,24*a,.08,20*a,.06,13*a]);
      line(sun,.1,8*a,.17,12*a,2);line(white,.09,16*a,.14,21*a);
      line(brown,.03,11*a,.08,15*a,2);
    }
    b(ink,x-12,y-11,25,23,7);b(rust,x-10,y-9,21,19,6);
    b(gold,x-10,y-9,21,16,5);b(sun,x-7,y-9,14,6,2);
    b(night,x-8,y-7,17,15,4);paw(d,x-6,y-4,teal);paw(d,x-6,y-5,ice);
    b(ink,hand[0]-13,hand[1]-6,24,13,4);
    b(orange,hand[0]-11,hand[1]-4,20,9,3);r(gold,hand[0]-8,hand[1]-4,13,2);
    for(const offset of [-3,2]) l(rust,hand[0]+offset,hand[1]-2,hand[0]+offset+1,hand[1]+2,2);
    if(f>=17 || f<=2) {
      const [a,b]=point(.74,-6);
      r(white,a-5,b,11);r(white,a,b-5,1,11);r(white,a-1,b-1,3,3);
    }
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
  const chambers={launcher:4,sheriff:6,shorty:2,rocket:5};
  function weaponLayer(id,ads,ammo) {
    const key=id+ads+(chambers[id]?'/'+ammo:'');
    if (!gunLayers[key]) {
      const c=canvas(240,174), d=pen(c);
      if(id==='blade') heavyBlade(d,ads);
      else if(id==='launcher') launcher(d,ads,ammo);
      else if(id==='knife') blade(d,ads);
      else if(id==='claw') monster(d);
      else if(id==='pistol') pistol(d,ads);
      else if(id==='sheriff') sheriff(d,ads,ammo);
      else if(id==='shorty') shorty(d,ads,ammo);
      else if(id==='smg') smg(d,ads);
      else if(id==='frenzy') frenzy(d,ads);
      else if(id==='rocket') rocketTube(d,ads,ammo);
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
  function reloadWeapon(id,phase,load,filled) {
    const x=Math.round(70+69*phase), y=Math.round(144-51*load);
    if(id==='launcher'||id==='sheriff') {
      const u=Math.round(72+112*phase),v=Math.round(165-65*load);
      sleeve(fx,u-13,v+22,true);
      const wheel=id==='launcher'?cylinder:sixChambers;
      wheel(fx,u,v,phase<.28?0:filled);
    } else if(id==='shorty') {
      sleeve(fx,x+3,y+27,true);
      for(let i=0;i<filled;i++) {
        const u=x+i*13,v=y+i*4;
        fx.b(ink,u-6,v-3,13,29,3);fx.b(rose,u-4,v-1,9,24,2);
        fx.r(red,u-4,v+1,7,18);fx.r(pink,u-3,v+1,2,15);
        fx.r(orange,u-5,v+18,11,6);fx.r(sun,u-4,v+18,9,2);
        fx.b(ink,u-4,v,9,4);fx.r(steel,u-2,v,5,2);
      }
    } else if(id==='hmg') {
      sleeve(fx,x+2,y+35,true);ammoBox(fx,x-7,y);
      for(let i=0;i<5;i++) cartridge(fx,x-5+i*6,y-11+Math.abs(2-i)*2);
    } else if(id==='smg') {
      sleeve(fx,x-9,y+32,true);angledMag(fx,x+9,y-3);
    } else if(id==='frenzy') {
      sleeve(fx,x+9,y+36,true);
      fx.p(ink,[x-4,y-5,x+11,y-5,x+23,y+34,x+5,y+36]);
      fx.l('#8b5dce',x-2,y-2,x+7,y+25,10);fx.l('#cb9dff',x-1,y,x+8,y+29,2);
      for(let i=0;i<4;i++) fx.r(teal,x+1+i*2,y+3+i*6,8,3);
      fx.b(ink,x-5,y-6,17,8);fx.r(gold,x-3,y-4,13,3);fx.r(sun,x-2,y-4,7);
    } else if(id!=='rocket') reloadClip(fx,x,y,id==='mg');
  }
  // 位置对应各枪管口。短炮按刚射出的弹位切换枪焰，重武器使用较长的火舌。
  const muzzles={
    pistol:[29,84,7,12],sheriff:[25,81,2,18],shorty:[26,83,1,18],frenzy:[22,80,4,11],
    smg:[23,81,5,13],mg:[18,78,6,15],hmg:[18,78,6,19],rocket:[23,84,0,23],launcher:[19,79,0,22]
  };
  function muzzlePoint(id,ads,dx,dy,ammo) {
    const [offset,height,lower,size]=muzzles[id]||[18,79,7,12];
    const tubeShift=id==='shorty'?(ammo>0?8:-8):0;
    const x=120+Math.round(offset*(1-ads))+dx+tubeShift,y=Math.round(height+dy-ads*lower);
    return {x,y,size};
  }
  function muzzle(id,ads,dx,dy,ammo) {
    const {x,y,size}=muzzlePoint(id,ads,dx,dy,ammo);
    flash(fx,x,y,size);
    if(id==='shorty'||id==='rocket'||id==='hmg') {
      for(const [a,h] of [[-20,-9],[11,-16],[-7,-21]]) {
        fx.l(gold,x+a,y+h,x+a*.82,y+h*.82,2);fx.r(white,x+a,y+h,2,2);
      }
    }
  }
  function weapon(id,phase,recoil,aim,ammo,reserve) {
    ctx.clearRect(0,0,240,135);
    if(id==='blade') {
      const f=Math.max(0,Math.min(22,Math.round((1-(recoil||0))*22)));
      ctx.drawImage(weaponLayer(id,f),0,0);
      return out;
    }
    if(id==='rocket') phase=0;
    const claw=id==='claw', melee=claw||id==='knife';
    const ads=melee ? 0 : Math.round((aim||0)*8)/8;
    const kick=recoil||0, load=Math.sin((phase||0)*Math.PI);
    const capacity=chambers[id]||0;
    const now=ammo==null?capacity:Math.max(0,Math.min(capacity,ammo|0));
    const filled=reserve==null?capacity:Math.max(now,Math.min(capacity,now+(reserve|0)));
    const shells=phase>.72?filled:phase>.26?0:now;
    const layer=weaponLayer(id,id==='knife'?Math.round(kick*8)/8:ads,shells);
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
    if(kick>.42) muzzle(id,ads,dx,dy,now);
    ctx.drawImage(layer,dx,dy);
    if(load>.15) reloadWeapon(id,phase,load,filled);
    return out;
  }
  window.Art={icon,sprite,weapon,muzzlePoint};
})();
