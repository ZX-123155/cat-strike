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
    return {r,b,l,p,ctx:g};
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
  // 爆头击杀章。盾尖、猫耳和额头红晶同轴，保持 24 像素仍可辨认。
  function headMedal(d) {
    const {r,p,b}=d;
    const pair=(color,x,y,w,h)=>{r(color,x,y,w,h);r(color,32-x-w,y,w,h);};
    const mirror=(color,points)=>{
      p(color,points);p(color,points.map((v,i)=>i%2?v:32-v));
    };
    p(ink,[16,0,29,8,32,16,29,23,16,32,3,23,0,16,3,8]);
    p(rust,[16,2,28,9,30,16,27,22,16,30,5,22,2,16,4,9]);
    p(gold,[16,2,29,11,27,21,16,28,5,21,3,11]);
    p(rose,[16,4,28,12,25,21,16,27,7,21,4,12]);
    mirror(ink,[4,16,3,1,7,1,16,8,13,15]);
    mirror(gold,[6,13,5,3,7,3,14,9,13,13]);
    mirror(red,[7,13,7,6,12,11]);
    pair(white,5,3,2,3);
    b(ink,4,8,24,16,4);b(ink,9,20,14,7,2);
    b(sky,6,10,20,12,3);b(ice,11,19,10,6,1);
    b(white,6,9,20,11,3);b(white,10,15,12,8,2);
    mirror(ink,[7,12,15,15,14,19,10,19,7,17]);
    pair(red,9,15,4,2);pair(pink,10,16,2,2);pair(white,12,15,1,1);
    pair(ink,4,18,5,2);pair(ice,4,18,4,1);
    pair(ink,13,22,2,3);
    r(ink,14,19,4,2);r(ink,15,21,2,1);
    p(ink,[16,2,21,8,16,14,11,8]);p(gold,[16,4,20,8,16,12,12,8]);
    p(red,[16,5,18,8,16,11,14,8]);r(white,15,6,2,2);
    pair(sun,2,15,2,3);r(sun,15,27,2,2);
  }
  function icon(id) {
    if (icons[id]) return icons[id];
    if (id==='hero-launcher'||id==='hero-blade') return (icons[id]=heroCard(id==='hero-blade'));
    const runIcon=window.RogueArt && window.RogueArt.icon(id);
    if(runIcon) return (icons[id]=runIcon);
    const c=canvas(32), d=pen(c), {r,b}=d;
    if (Object.prototype.hasOwnProperty.call(upgrades,id)) upgrades[id](d);
    else if (id==='headMedal') headMedal(d);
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
      p(ink,[0,26,10,16,7,12,10,9,14,12,22,4,32,0,30,11,20,20,23,23,20,26,16,22,6,32]);
      p('#598bb0',[14,14,23,6,30,2,27,11,19,19]);
      p(white,[15,14,23,6,30,2,27,7,17,16]);
      l(teal,20,13,25,8);l(ice,22,15,27,10);
      l(navy,3,26,12,17,3);l(teal,5,26,8,23);
      l(orange,9,11,20,22,3);l(sun,10,11,20,21);
      b(ink,12,14,7,7,2);b(teal,14,16,3,3);r(white,14,16);
      return;
    }
    if (id==='claw') {
      b(ink,4,12,24,18,6);b('#147066',6,13,20,15,5);
      const toes=[[0,11],[6,5],[15,5],[22,10]];
      for(const [x,y] of toes){
        p(ink,[x+1,y+3,x+2,y-2,x,y-5,x+5,y-4,x+8,y,x+8,y+4]);
        p(ice,[x+3,y+2,x+4,y-2,x+3,y-3,x+6,y-1,x+6,y+3]);
        b(ink,x,y,10,11,4);
      }
      for(const [x,y] of toes){
        b('#55e39c',x+2,y+1,6,8,2);
        b('#113c4e',x+3,y+3,5,6);
        b('#b287dc',x+4,y+3,3,4);
      }
      b('#19ad79',7,16,18,10,3);b('#113c4e',9,19,13,6,2);
      b('#574780',10,20,11,4);b('#574780',13,17,6,6,2);r('#b287dc',14,18,3,2);
      p(ink,[5,23,14,26,26,21,24,30,13,32,8,30]);
      p('#147066',[9,26,15,28,23,24,21,29,13,30]);
      l('#b0fc53',23,16,19,21,2);l('#b0fc53',19,21,21,23,2);l('#b0fc53',21,23,14,29,2);
      return;
    }
    sideView(d,id);
  }

  // 商店和快捷栏共用这套侧视轮廓。枪管、握把之间留空，让侧视缩小到 20 格时仍能分清类别。
  function sideView(d,id){
    const {p,b,r,l}=d;
    function shell(x,y,w,h,c,k=2){
      b(ink,x,y,w,h,k);b(c[0],x+2,y+2,w-4,h-4,k-1);
      b(c[1],x+2,y+2,w-5,h-6,k-1);
      r(c[2],x+k,y+2,w-2*k,2);r(c[3],x+k+1,y+2,Math.ceil((w-2*k)*.67));
    }
    function grip(x,y,c){
      p(ink,[x,y,x+9,y,x+5,y+12,x-4,y+12]);
      p(c[0],[x+1,y+2,x+6,y+2,x+3,y+10,x-1,y+10]);
      l(c[1],x+2,y+2,x,y+8,2);r(c[2],x,y+8,4);
    }
    function butt(c){
      p(ink,[0,10,11,12,11,18,0,23]);
      p(c[0],[2,12,9,13,9,17,2,20]);r(c[1],2,13,5,3);r(c[2],2,12,5);
    }
    function muzzle(x,y,c){
      b(ink,x,y,32-x,9);r(c[1],x+1,y+2,30-x,5);r(c[2],x+1,y+2,30-x,2);
      r(ink,29,y,1,9);
    }
    function tab(x,y,c){
      p(ink,[x,y+7,x,y,x+2,y,x+7,y+5,x+7,y+7]);p(c,[x+1,y+6,x+1,y+2,x+5,y+6]);
    }
    if(id==='pistol'){
      grip(7,17,silver);
      b(ink,11,14,11,10,2);r(sky,14,18,6,4);r(ink,15,18,2,3);
      tab(3,4,orange);r(ink,24,5,4,5);r(red,25,6,2,2);
      shell(2,8,28,12,silver);
      r(orange,13,13,14,5);r(gold,13,13,14);r(ink,26,13,2,5);
      for(const x of [15,19,23])l(brown,x,14,x-1,17);
      b(ink,4,11,9,7);r(gold,6,13,2,3);r(gold,10,13,2,3);
      r(orange,3,25,8,2);
      return;
    }
    if(id==='sheriff'){
      grip(5,17,amber);r(gold,4,24,2,2);
      b(ink,11,15,10,9,2);r(brass[1],14,18,5,4);r(ink,15,18,2,3);
      tab(2,5,gold);r(ink,26,5,4,5);r(red,27,6,2,2);
      shell(9,8,23,11,brass);r(sun,18,11,11,2);r(brown,20,14,7,2);r(ink,27,10,1,7);
      b(ink,4,6,16,16,5);b(rust,6,8,12,12,4);b(gold,6,8,12,10,3);
      b(brown,7,9,10,10,3);
      p(sun,[12,9,14,12,17,12,15,15,15,18,12,16,9,18,10,15,7,12,11,12]);r(white,11,12,3,2);
      r(white,19,3,5);r(white,21,1,1,5);
      return;
    }
    if(id==='shorty'){
      p(ink,[0,22,8,13,17,17,9,26,3,29,0,29]);l(brown,3,23,9,16,5);l(rust,2,24,8,18,2);
      b(ink,8,15,15,9,3);r(rose,11,19,9,3);
      for(const y of [5,12]){
        shell(8,y,24,9,scarlet);r(orange,14,y+3,8,3);r(sun,14,y+3,7);r(ink,27,y,2,8);
      }
      shell(4,7,10,15,scarlet);r(ink,20,6,4,14);r(sky,21,7,2,12);r(white,21,7,2,4);
      b(ink,5,13,8,8,2);b(orange,6,14,6,6,2);r(sun,7,15,3,2);r(brown,8,16,2,2);
      return;
    }
    if(id==='frenzy'){
      grip(8,16,plum);
      p(ink,[15,16,23,16,27,27,19,29]);l(plum[1],17,18,20,25,4);l(plum[2],18,19,20,25);
      r(teal,20,24,4,2);muzzle(24,10,plum);
      p(ink,[1,11,0,2,5,4,12,11]);p(plum[2],[3,10,2,5,8,10]);r(teal,3,7,2,3);
      tab(10,5,teal);shell(1,8,26,12,plum);r(plum[2],3,11,19,2);
      b(ink,6,13,18,5);for(const x of [13,17,21])l(teal,x,14,x-1,16,2);
      r(white,4,10,9);r(teal,4,14,4,2);r(plum[2],17,7,4);
      return;
    }
    if(id==='smg'){
      butt(silver);grip(10,16,silver);
      p(ink,[15,16,23,16,28,27,20,30]);l(aqua[0],17,18,21,26,4);l(aqua[2],17,18,21,26,2);
      r(ice,19,21,3);muzzle(24,10,gunmetal);
      shell(9,3,12,10,porcelain);r(aqua[1],12,6,7,4);r(aqua[2],16,6,3,3);r(white,13,6,3);
      shell(5,9,22,12,porcelain);r(white,7,11,15,3);r(aqua[2],7,15,18,4);
      for(const x of [16,19,22])r(night,x,13,2,5);
      r(ink,8,14,6,3);r(teal,9,14,4);
      return;
    }
    if(id==='launcher'){
      butt(scarlet);grip(7,16,silver);
      shell(7,4,13,11,scarlet);r(ink,9,7,9,5);r(teal,12,8,5,2);
      shell(5,10,22,11,silver);shell(22,7,10,16,scarlet);r(orange,23,9,2,12);r(white,26,9,3,2);
      b(ink,6,11,17,17,5);b(gold,8,13,13,13,4);b(night,9,14,11,11,3);
      for(const x of [10,16])for(const y of [15,21]){
        b(orange,x,y,4,4);r(sun,x+1,y,2,2);r(white,x,y+1,2);
      }
      r(white,13,19,3);r(teal,14,18,1,3);
      return;
    }
    if(id==='rocket'){
      p(ink,[0,17,9,13,21,3,30,12,21,21,18,22,15,30,9,30,10,24,5,28,0,28]);
      l(navy,5,20,18,8,7);l(sky,4,19,17,8,5);l(white,5,19,18,8,2);l(steel,14,20,11,27,2);
      l(ink,7,15,14,22,3);l(cobalt[2],7,16,13,22,2);
      p(ink,[14,7,21,2,32,2,32,12,25,19,20,15]);
      p(rose,[17,8,22,4,30,4,30,11,25,16]);p(red,[17,8,22,4,30,4,26,10,21,12]);
      l(gold,17,8,24,15,2);r(pink,22,5,6,2);r(white,22,5,4);
      b(ink,6,5,9,9,2);r(steel,8,7,5,5);r(teal,8,7,5,3);r(white,9,7,3);
      l(ink,1,18,7,25,3);l(red,1,19,7,25,2);l(gold,1,29,4,26,2);
      return;
    }
    longIcon(d,id,{shell,butt,grip,muzzle,tab});
  }
  function longIcon(d,id,{shell,butt,grip,muzzle,tab}){
    const {b,l,r,p}=d;
    const sniper=id==='sniper',heavy=id==='hmg';
    butt(heavy?pine:gunmetal);grip(10,16,gunmetal);
    r(ink,18,12,14,6);r(steel,21,14,10,2);
    muzzle(sniper?27:25,10,silver);
    if(sniper){
      r(ink,13,17,8,8);r(steel,15,20,4,3);r(teal,15,20,4);
      l(ink,20,16,26,23,3);l(steel,22,18,26,23);
      shell(5,11,18,10,porcelain);r(aqua[1],9,15,12,4);r(aqua[2],9,15,11);
      shell(6,4,18,10,cobalt);r(teal,12,6,3,5);r(white,12,6,3);
      b(ink,15,2,11,12,3);b(cobalt[1],17,4,7,8,2);
      l(cobalt[2],17,8,21,4,2);l(white,17,7,20,4);r(teal,20,9,3,2);
      return;
    }
    if(id==='mg'||heavy){
      const c=heavy?pine:brass;
      shell(6,3,15,10,c);r(ink,9,7,9,4);r(steel,10,7,7,2);
      shell(4,9,22,13,c);r(ink,10,13,13,5);r(c[3],11,14,9,2);
      for(const x of [3,7,11]){
        b(ink,x-1,13,6,11);r(rust,x,15,3,7);r(gold,x,15,2,7);r(sun,x,15,1,4);r(ink,x,19,4);
      }
      if(heavy){
        shell(11,15,15,14,pine);r(lime,13,17,10,2);
        for(const x of [14,18,22])l(gold,x,24,x+2,21);
        r(ink,26,10,1,8);r(lime,27,12,2,2);
      }else{
        b(ink,11,14,15,15,5);b(rust,13,16,11,11,3);b(gold,13,16,10,9,3);
        b(night,15,18,7,7,2);r(orange,17,20,3,3);r(sun,17,20,2);r(white,15,16,6);
      }
      return;
    }
    p(ink,[12,17,20,17,24,27,17,29]);l(navy,15,18,18,25,4);l(steel,15,19,18,25,2);
    r(orange,18,24,4,2);tab(6,4,orange);shell(8,5,11,10,gunmetal);r(cobalt[2],12,8,5,3);r(white,12,8,3);
    shell(5,10,20,11,gunmetal);r(ice,7,12,7);r(orange,14,12,10,7);r(sun,14,12,10);
    for(const x of [16,19,22])r(ink,x,14,1,4);
    r(steel,7,15,5,3);r(white,8,15,3);r(red,25,8,2,3);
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

  function turned(d,g,kind,f,team,dir,gear) {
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
      else if(gear) heroArm(d,dir,gear);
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
    else if(gear) heroArm(d,dir,gear);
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
  // 遥望英雄也能从武器轮廓判断威胁。转身时手柄和炮口随肩膀移动，背向时藏到背包后面。
  function heroArm(d,dir,gear) {
    const {b,l,p,r}=d;
    const front=dir===0, far=dir>2;
    const x=[21,23,22,26,24][dir], y=far?21:front?27:26;
    if(gear==='launcher'){
      const end=front?x+6:dir===2?x+13:x+10;
      b(ink,x-10,y-6,end-x+13,13,3);b(rust,x-8,y-4,end-x+9,9,2);
      r(gold,x-7,y-4,end-x+6,4);r(sun,x-6,y-4,6);
      b(ink,x-4,y-9,8,5);r(teal,x-2,y-8,4,2);
      for(let k=x-3;k<end-4;k+=5)r(navy,k,y-4,2,8);
      const half=front?7:dir===2?3:5;
      b(ink,end-half,y-7,2*half+1,14,2);b(steel,end-half+1,y-6,2*half-1,12);
      r(ice,end-half+2,y-6,2*half-3,2);
      if(dir!==2){
        b(ink,end-half+2,y-4,2*half-3,9);r(orange,end-2,y-2,4,5);r(sun,end-1,y-1,2,3);
      }else r(orange,end,y-3,2,7);
    }else{
      const power=gear==='power', cold=power?orange:teal,shine=power?sun:ice;
      const tx=power?x+8:38,ty=power?1:dir===2?11:5;
      l(ink,x-7,y+5,x+4,y-4,4);l(gold,x-6,y+6,x+5,y-4,2);
      p(ink,[x-1,y-5,tx-6,ty+3,tx,ty,tx+1,ty+7,x+7,y+1]);
      p(cold,[x+1,y-5,tx-5,ty+5,tx-1,ty+3,tx-1,ty+7,x+6,y]);
      l(shine,x+2,y-4,tx-2,ty+4,2);l(white,x+2,y-4,tx-3,ty+5);
      l(ink,x-3,y-9,x+8,y+1,4);l(gold,x-2,y-8,x+9,y+2,2);
      b(ink,x,y-6,7,7,2);r(cold,x+2,y-4,3,3);r(white,x+2,y-4,2);
    }
    b(ink,x-8,y,10,9,2);b(orange,x-6,y+2,6,5);r(sun,x-5,y+2,4,2);
  }
  function sprite(kind, frame, team, direction, gear) {
    if(kind!=='hero'||!['blade','power','launcher'].includes(gear))gear='';
    const f=frame&3, dir=direction&7, key=kind+f+team+':'+dir+gear;
    if (sprites[key]) return sprites[key];
    const c=canvas(40), g=c.getContext('2d'), d=pen(c), {b,r,l}=d;
    if (dir>4) {
      g.translate(40,0);g.scale(-1,1);
      g.drawImage(sprite(kind,f,team,8-dir,gear),0,0);
      return (sprites[key]=c);
    }
    if (kind==='runner'||kind==='bomber') {
      if(kind==='runner') runner(d,g,f,dir);
      else bomber(d,g,f,dir);
      return (sprites[key]=c);
    }
    if (dir) {
      turned(d,g,kind,f,team,dir,gear);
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
      else if(gear) heroArm(d,dir,gear);
      else carriedGun(d,kind==='sniper',ally);
    }
    return (sprites[key]=c);
  }

  // 枪身沿纵深分段，枪管、照门与枪托共用消失点。缓存静态层，逐帧只合成位移与枪焰。
  const gunLayers=new Map(),rests=new WeakMap();
  const out=canvas(240,135), ctx=out.getContext('2d'), fx=pen(out);
  // 材质色阶从背光到高光。斜切面留一束反光，侧面用大色块，避免在 20 像素的小图里混成灰色。
  const gunmetal=[night,navy,steel,ice],silver=[navy,steel,sky,white],porcelain=[steel,sky,ice,white];
  const amber=[brown,rust,orange,sun],brass=['#97412e','#e07a22',gold,'#fffbbd'];
  const scarlet=['#7e2240','#d7373a','#ff6650','#ffd78c'],plum=['#392565','#7241b1','#b477ff','#ffd5fb'];
  const aqua=['#115671','#168e93','#39e0bb','#dbfff6'],pine=['#153e4d','#166557','#43ab70','#c7ff8b'];
  const round=Math.round;

  // 两个八边形截面沿枪轴连接。开镜时有些侧面会翻到背面，按投影方向筛选可见面。
  function jacket(d,x,y,w,h,u,v,r,t,paint,cut=.48) {
    const {p,b}=d;
    function ring(x,y,w,h,k){
      return [[x-w+k,y-h],[x+w+1-k,y-h],[x+w+1,y-h+k],[x+w+1,y+h+1-k],
        [x+w+1-k,y+h+1],[x-w+k,y+h+1],[x-w,y+h+1-k],[x-w,y-h+k]];
    }
    function shell(lip,colors){
      const k=round(Math.min(w,h)*cut)+lip,m=round(Math.min(r,t)*cut)+lip;
      const a=ring(x,y,w+lip,h+lip,k),z=ring(u,v,r+lip,t+lip,m);
      b(colors[0],x-w-lip,y-h-lip,2*(w+lip)+1,2*(h+lip)+1,k);
      for(let i=0;i<8;i++){
        const j=(i+1)%8,[ax,ay]=a[i],[bx,by]=a[j],[cx,cy]=z[i];
        if((bx-ax)*(cy-ay)>(by-ay)*(cx-ax))p(colors[[2,1,0,0,0,0,1,3][i]],[ax,ay,bx,by,...z[j],cx,cy]);
      }
      b(colors[0],u-r-lip,v-t-lip,2*(r+lip)+1,2*(t+lip)+1,m);
    }
    shell(2,[ink,ink,ink,ink]);shell(0,paint);
  }
  // 闭锁盖、转轴和镜圈共用统一的上方来光；下边缘比顶边多两像素厚。
  function plate(d,x,y,w,h,k,paint){
    const {r,b}=d;
    b(ink,x-w,y-h,2*w+1,2*h+1,k);
    b(paint[0],x-w+2,y-h+2,2*w-3,2*h-3,k-1);
    b(paint[1],x-w+2,y-h+2,2*w-4,2*h-6,k-1);
    r(paint[2],x-w+k+1,y-h+2,2*(w-k),3);
    r(paint[3],x-w+k+1,y-h+2,w-k+2);
  }
  function axis(d,id,a,end,height,aimHeight){
    const [offset,base,lift]=muzzles[id];
    const x=120+round(offset*(1-a)),y=round(base-a*lift);
    const u=120+round((end-120)*(1-a)),v=round(height+(aimHeight-height)*a);
    const X=t=>round(x+t*(u-x)),Y=t=>round(y+t*(v-y));
    function part(start,stop,w,h,r,t,paint,cut,dy=0){
      jacket(d,X(start),Y(start)+dy,w,h,X(stop),Y(stop)+dy,r,t,paint,cut);
    }
    return {x,y,u,v,X,Y,part};
  }
  function sleeve(d,x,y,left) {
    if(left&&d.released){d.support=[x,y];return;}
    const {b,p,r,l}=d,dx=left?-18:21;
    p(ink,[x-10,y,x+10,y,x+25+dx,y+62,x-27+dx,y+62]);
    p(navy,[x-8,y,x+8,y,x+22+dx,y+62,x-24+dx,y+62]);
    p(steel,[x-8,y+4,x-4,y+8,x-15+dx,y+62,x-24+dx,y+62]);
    p(night,[x+1,y+13,x+8,y+10,x+21+dx,y+62,x+3+dx,y+62]);
    b(ink,x-12,y-10,25,25,6);b(brown,x-10,y-8,21,20,5);
    b(rust,x-10,y-8,19,17,4);b(orange,x-10,y-8,17,13,4);
    r(gold,x-7,y-8,11,3);r(sun,x-6,y-8,5);
    l(rust,x-8,y-3,x-4,y,2);l(rust,x-3,y-4,x,y-2,2);
    b(ink,x-13,y+7,26,12,3);b(night,x-11,y+9,22,8);
    r(steel,x-10,y+9,17,2);r(ice,x-9,y+9,7);
    r(rose,x-11,y+12,21,4);r(red,x-10,y+12,14,3);r(pink,x-10,y+12,10);
    r(ink,x+2,y+9,6,8);r(orange,x+3,y+11,4,4);r(sun,x+3,y+11,3,2);
  }
  function thumb(d,x,y){
    if(d.released)return;
    const {b,r,l}=d;
    b(ink,x-9,y-5,20,13,5);b(brown,x-7,y-3,16,9,4);
    b(rust,x-7,y-3,15,8,3);b(orange,x-7,y-3,14,6,3);
    r(gold,x-5,y-3,9,2);r(sun,x-4,y-3,4);
    l(rust,x-4,y,x-1,y+1,2);
  }
  function handle(d,u,v,wood){
    const {p,l}=d;
    sleeve(d,u+9,v+24,false);
    p(ink,[u-14,v,u+12,v,u+23,v+41,u-7,v+41]);
    p(wood?brown:night,[u-11,v,u+10,v,u+20,v+39,u-5,v+39]);
    l(wood?rust:navy,u-5,v+8,u+1,v+36,6);
    for(let k=0;k<3;k++)l(wood?rust:steel,u+3+k*2,v+13+k*5,u+10+k*2,v+11+k*5,2);
  }
  function ears(d,x,y,w,paint,inside){
    const {p,r}=d;
    for(const k of [-1,1]){
      const t=x+k*w;
      p(ink,[t+2*k,y+3,t+2*k,y-11,t-2*k,y-11,t-10*k,y-3,t-10*k,y+3]);
      p(paint[2],[t,y+1,t,y-9,t-8*k,y-2,t-8*k,y+1]);
      p(inside,[t-k,y+1,t-k,y-5,t-6*k,y+1]);
      r(paint[3],t-(k===1?1:0),y-8,2,3);
    }
  }
  function catFace(d,x,y,color,angry){
    const {r,l}=d;
    for(const k of [-1,1]){
      if(angry)l(color,x+k*7-1,y-3,x+k*4-1,y,3);
      else r(color,x+6*k-1,y-3,3,5);
      r(white,x+6*k-1,y-3,2);
      r(color,x+2*k-1,y+3,3);
    }
    r(pink,x-1,y,3,2);r(white,x,y+2);
  }
  function pistol(d,ads){
    const {b,r,l}=d,{x,y,u,v,X,Y,part}=axis(d,'pistol',ads,185,108,104);
    handle(d,u,v,false);sleeve(d,u-21,v+15,true);
    part(.12,.93,8,5,13,8,gunmetal,.32,7);
    part(0,.24,8,6,9,7,silver,.45);
    part(.19,.83,9,7,14,10,amber,.5);
    part(.24,.97,7,3,11,4,silver,.45,-5);
    if(ads<.625){
      for(const t of [.43,.58,.73]){
        const a=X(t)-round(7+5*t),z=Y(t);
        l(brown,a,z,a-2,z+5,2);l(sun,a+2,z,a,z+4);
      }
    }
    b(ink,x-3,y-10,7,7);r(red,x-1,y-8,3,4);r(white,x-1,y-8,3);
    ears(d,u,v-8,14,amber,pink);
    plate(d,u,v,17,13,5,silver);
    b(ink,u-12,v-6,25,17,4);
    b(night,u-10,v-5,21,13,3);
    catFace(d,u,v+1,gold,false);
    for(const k of [-1,1]){r(orange,u+14*k-1,v-3,2,7);r(sun,u+14*k-1,v-3,2,2);}
    b(ink,u-6,v-14,13,5);r(red,u-1,v-13,3,3);r(white,u-1,v-13,3);
    thumb(d,u-21,v+7);
  }
  function handguard(d,q,paint,ads){
    const {l,b,r}=d,{X,Y,part}=q;
    part(.23,.66,8,8,13,12,paint,.4);
    part(.28,.75,5,2,8,3,gunmetal,.4,-9);
    if(ads<.625){
      for(const t of [.28,.37,.46]){
        const a=X(t)-round(4+10*t),z=Y(t)-3;
        l(paint[3],a+1,z+1,a,z+6,3);l(ink,a,z,a-1,z+5,3);
      }
    }
    const a=X(.42),z=Y(.42)-13;
    b(ink,a-5,z-3,11,7);r(steel,a-3,z-2,7,2);r(white,a-2,z-2,4);
  }
  function shoulder(d,q,paint){
    const {l,r,b}=d,{u,v,X,Y,part}=q;
    part(.52,1,13,12,19,15,gunmetal,.37);
    part(.58,.91,13,3,18,4,paint,.32,-8);
    part(1,1.38,13,9,17,12,gunmetal,.31,10);
    plate(d,u,v,20,13,6,silver);
    b(ink,u-16,v-7,33,14,3);b(night,u-14,v-5,29,10,2);
    for(const k of [-1,1]){
      const t=u+11*k;
      r(steel,t-1,v-2,3,4);r(ice,t-1,v-2,2,2);
    }
    r(paint[0],u-7,v-3,15,6);r(paint[2],u-7,v-3,15,4);r(paint[3],u-6,v-3,8);
    l(ice,X(1.1)-8,Y(1.1)+10,X(1.1)+8,Y(1.1)+10,2);
  }
  const cobalt=['#202964','#2458ab','#4cbafa','#b7ffff'];
  function rifle(d,ads){
    const q=axis(d,'rifle',ads,207,118,113),{u,v,X,Y,part}=q,{l,r,b}=d;
    sleeve(d,X(.44)-18,Y(.44)+16,true);handle(d,u-3,v,false);
    part(0,.37,5,5,7,7,silver);
    part(.04,.15,6,6,7,7,gunmetal);
    part(.13,.17,6,6,7,7,amber);
    handguard(d,q,amber,ads);shoulder(d,q,amber);
    if(ads<.625){
      const a=X(.53)-13,z=Y(.53);
      l(ink,a,z,a+14,z+8,6);l(sky,a+1,z+1,a+13,z+8,3);l(white,a+1,z+1,a+6,z+3);
      b(ink,a+9,z+3,10,8);r(orange,a+11,z+5,6,4);r(sun,a+11,z+5,4);
      thumb(d,X(.47)-17,Y(.47)+9);
    }
    const x=X(.81),y=Y(.81)-15;
    ears(d,x,y-6,11,amber,pink);
    optic(d,x,y,14,11,gunmetal,cobalt);
  }
  function sniper(d,ads){
    const q=axis(d,'sniper',ads,209,121,116),{X,Y,u,v,part}=q,{r,b,l,p}=d;
    sleeve(d,X(.46)-16,Y(.46)+17,true);handle(d,u-2,v,false);
    part(0,.47,4,4,6,6,gunmetal);
    part(.01,.19,6,6,7,7,silver);
    part(.15,.2,6,6,7,7,aqua);
    part(.36,.77,8,8,13,12,porcelain);
    shoulder(d,q,aqua);
    if(ads<.55){
      thumb(d,X(.49)-15,Y(.49)+9);
      const a=X(.62)-15,z=Y(.62)+1;
      l(night,a,z,a+9,z+5,5);l(teal,a,z,a+8,z+4,2);
      b(ink,a+5,z+3,13,10,3);r(ice,a+7,z+5,9,3);r(white,a+7,z+5,5);
    }
    const drop=round(7*ads),x=X(.86),y=Y(.86)-19+drop;
    part(.45,.91,8,6,10,10,gunmetal,.62,-15+drop);
    part(.44,.56,10,10,11,11,porcelain,.6,-15+drop);
    part(.55,.77,8,8,11,11,cobalt,.6,-16+drop);
    part(.7,.79,12,12,13,13,aqua,.6,-17+drop);
    b(ink,x-6,y-23,13,9,2);r(steel,x-4,y-21,9,5);r(ice,x-3,y-21,6);
    plate(d,x,y,18,18,11,porcelain);
    b(ink,x-14,y-14,29,29,9);b(cobalt[0],x-12,y-12,25,25,7);
    b(cobalt[1],x-10,y-11,22,21,7);
    p('#2588ce',[x-11,y-3,x+6,y-9,x+10,y-5,x+8,y+1,x-8,y+6]);
    p(teal,[x-6,y+8,x+10,y-2,x+9,y+4,x+4,y+9,x-3,y+10]);
    l(ice,x-10,y-2,x-3,y-9,3);l(white,x-9,y-3,x-4,y-8,2);r(white,x+5,y+4,3,2);
    r(ink,x-11,y,23);r(ink,x,y-11,1,23);b(ink,x-3,y-3,7,7,2);
    r(red,x-1,y-1,3,3);r(sun,x-1,y-1,2);
  }
  function belt(d,x,y,count){
    const {b,r}=d;
    for(let i=count-1;i>=0;i--){
      const a=x-i*6,z=y+round(i*i*.8);
      b(ink,a-2,z-2,10,19,3);b(rust,a,z,6,15,2);r(gold,a,z+3,5,10);
      r(sun,a+1,z+2,2,9);r(white,a+1,z+3,2,4);
      r(night,a-1,z+8,8,4);r(steel,a,z+8,5,2);r(ice,a,z+8,2);
    }
  }
  function machineGun(d,ads,heavy){
    const q=axis(d,heavy?'hmg':'mg',ads,heavy?205:202,117,112);
    const {b,l,r}=d,{u,v,X,Y,part}=q,paint=heavy?pine:brass;
    sleeve(d,X(.39)-18,Y(.39)+16,true);handle(d,u,v,false);
    part(0,.33,6,6,9,8,gunmetal,.58);
    part(.04,.13,heavy?8:6,heavy?8:6,heavy?9:7,heavy?9:7,paint,.56);
    handguard(d,q,paint,ads);
    part(.44,1.28,13,11,26,23,gunmetal,.37);
    part(.45,.97,14,7,21,12,paint,.38,-4);
    if(heavy){
      plate(d,u,v,24,17,7,pine);
      b(ink,u-18,v-10,37,18,4);r(night,u-15,v-7,31,12);
      for(const t of [-12,-5,2,9])l(gold,u+t-2,v+1,u+t+2,v-5,3);
      r(steel,u-14,v+5,29,2);
      ammoBox(d,X(.63)-48,Y(.63)+1);
      belt(d,X(.66)-15,Y(.66)-9,5);
      const x=X(.76),y=Y(.76)-13;
      optic(d,x,y,18,13,pine,gunmetal);
      r(lime,x-10,y+14,21,2);
    }else{
      plate(d,u,v,19,16,6,brass);
      b(ink,u-15,v-9,31,19,4);b(gunmetal[0],u-13,v-7,27,14,3);
      for(const k of [-1,1])l(gold,u+12*k,v-3,u+8*k,v+1,2);
      paw(d,u-6,v-5,gold);r(white,u-3,v-5,2,2);
      belt(d,X(.72)-14,Y(.72)-2,5);
      const x=X(.8),y=Y(.8)-16;
      b(ink,x-19,y-9,39,20,5);b(silver[1],x-17,y-7,35,16,4);
      r(ice,x-13,y-7,26,3);r(white,x-12,y-7,14);
      b(ink,x-13,y-3,27,11,2);r(night,x-11,y-1,23,7);
      for(const k of [-1,1])r(gold,x+8*k-2,y+1,5,3);
      r(red,x-1,y,3,5);r(white,x-1,y,3);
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
  function optic(d,x,y,w,h,paint,lens){
    const {b,l,r,p}=d;
    b(ink,x-w+4,y+h-4,w*2-7,10,2);r(steel,x-w+6,y+h+1,w*2-12,2);
    plate(d,x,y,w,h,round(h*.58),paint);
    const a=w-5,t=h-4;
    b(ink,x-a-1,y-t,2*a+3,2*t+1,round(t*.52));
    b(lens[0],x-a+1,y-t+2,2*a-1,2*t-3,round(t*.47));
    p(lens[1],[x-a+1,y,x+a,y-2,x+a,y+t-4,x+a-2,y+t-2,x-a+3,y+t-2,x-a+1,y+t-4]);
    l(lens[2],x-a+2,y+1,x-a+6,y-3,2);r(white,x-a+5,y-3,2);
    r(ink,x-2,y-2,5,5);r(red,x-1,y-1,3,3);r(sun,x-1,y-1,2);
    for(const k of [-1,1])r(ice,x+k*(a-3)-1,y+1,3);
  }
  function smg(d,ads){
    const {b,l,r}=d,{u,v,X,Y,part}=axis(d,'smg',ads,199,112,108);
    sleeve(d,X(.32)-19,Y(.32)+19,true);handle(d,u,v,false);
    angledMag(d,X(.62),Y(.62)+9);
    part(0,.3,7,6,8,7,gunmetal);
    part(.05,.15,8,7,9,8,aqua);
    part(.26,1,10,10,20,16,aqua,.32);
    part(.23,.91,10,5,18,7,porcelain,.46,-5);
    if(ads<.5){
      for(const t of [.36,.49,.62]){
        const x=X(t)-round(7+12*t),y=Y(t)-4;
        l(ink,x,y,x-2,y+5,3);l(mint,x+3,y,x+1,y+5);
      }
      thumb(d,X(.42)-19,Y(.42)+11);
    }
    plate(d,u,v,22,16,6,aqua);
    b(ice,u-20,v-14,41,15,4);r(white,u-16,v-14,30,3);
    b(ink,u-13,v-5,27,17,4);b(night,u-11,v-3,23,13,3);
    paw(d,u-6,v-1,aqua[2]);r(white,u-3,v-1,2,2);
    for(const k of [-1,1]){
      const t=u+17*k;
      b(ink,t-2,v-5,5,9);r(sky,t-1,v-4,3,4);r(white,t-1,v-4,2,2);
    }
    optic(d,X(.8),Y(.8)-13,15,11,porcelain,aqua);
  }
  function frenzy(d,ads){
    const {p,r,b,l}=d,{x,y,u,v,X,Y,part}=axis(d,'frenzy',ads,191,109,103);
    handle(d,u,v,false);sleeve(d,u-27,v+10,true);
    part(0,.3,7,6,9,7,gunmetal,.32);
    part(.03,.13,7,7,8,7,plum,.33);
    part(.19,.96,9,8,15,12,plum,.44);
    part(.29,.81,6,2,9,3,gunmetal,.38,-7);
    if(ads<.5){
      const a=X(.22)-9,z=Y(.22)-2,t=X(.77)-14,h=Y(.77)-3;
      p(ink,[a,z,t,h,t,h+9,a,z+6]);
      for(const f of [.32,.46,.6]){
        const m=X(f)-round(4+12*f),n=Y(f)-1;
        l(teal,m,n,m-2,n+4,2);r(white,m,n,2);
      }
      thumb(d,u-26,v+4);
    }
    b(ink,x-3,y-10,7,9);r(teal,x-1,y-8,3,5);r(white,x-1,y-8,3);
    // 狂怒的大耳兼作准星护片，与标配小耳照门区分。
    for(const k of [-1,1]){
      const a=u+k*13;
      p(ink,[a-10*k,v-9,a+7*k,v-25,a+8*k,v-11,a+4*k,v-1]);
      p(plum[2],[a-5*k,v-9,a+5*k,v-20,a+6*k,v-12,a+2*k,v-5]);
      p(teal,[a-k,v-9,a+4*k,v-16,a+3*k,v-9]);l(white,a+4*k,v-19,a-3*k,v-12);
    }
    plate(d,u,v,18,13,6,plum);
    b(ink,u-14,v-7,29,16,5);b(plum[0],u-12,v-5,25,12,3);catFace(d,u,v,teal,true);
    r(ink,u-5,v-15,11,5);r(pink,u-1,v-14,3,3);
    l(plum[2],u-10,v+12,u,v+16,2);l(plum[2],u,v+16,u+10,v+12,2);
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
  function launcher(d,ads,ammo){
    const {r,b,l}=d,{u,v,X,Y,part}=axis(d,'launcher',ads,202,113,109);
    sleeve(d,X(.38)-16,Y(.38)+20,true);sleeve(d,u+3,v+24,false);
    part(0,.27,11,11,13,13,scarlet,.59);
    part(.14,.32,11,11,14,14,brass,.58);
    part(.24,.6,12,12,16,16,gunmetal,.61);
    part(.52,.95,17,17,21,20,scarlet,.6);
    if(ads<.55){
      const a=X(.36)-10,z=Y(.36)-5;
      for(const k of [0,6]){l(ink,a+k,z,a+k-1,z+6,4);r(teal,a+k+1,z+1,2,4);}
      thumb(d,X(.48)-19,Y(.48)+10);
    }
    const a=X(.72),z=Y(.72)-15;
    ears(d,a,z-4,14,brass,red);plate(d,a,z,16,10,5,scarlet);
    b(ink,a-11,z-6,23,13,4);
    catFace(d,a,z-1,teal,true);
    cylinder(d,u,v,ammo);
    b(ink,u-10,v-22,21,7,2);
    for(let k=0;k<4;k++){
      const x=u-7+k*4;
      r(k<ammo?teal:navy,x,v-20,3,3);r(k<ammo?white:steel,x,v-20,3);
    }
  }
  // 正义的六个弹位环绕警星，装填时抽出的整轮弹鼓使用同一张面板。
  function sixChambers(d,x,y,ammo) {
    const {b,r,p,l}=d;
    plate(d,x,y,20,20,12,brass);
    b(ink,x-16,y-16,33,33,10);b(navy,x-14,y-14,29,29,8);
    l(sun,x-17,y-9,x-10,y-16,2);l(white,x-16,y-10,x-11,y-15);
    l(rust,x+17,y+8,x+10,y+15,2);
    for(let i=0;i<6;i++) {
      const u=x+[0,10,10,0,-10,-10][i],v=y+[-11,-6,6,11,6,-6][i];
      b(ink,u-5,v-5,11,11,3);r(steel,u-2,v+4,5);
      if(i>=ammo)continue;
      b(rust,u-4,v-4,9,9,3);b(gold,u-4,v-4,8,7,2);
      r(sun,u-2,v-4,5,2);r(white,u-3,v-3,2,2);
      b(brown,u-2,v-2,5,5);r(orange,u-1,v-1,3,3);r(sun,u-1,v-1,2);
    }
    p(ink,[x,y-9,x+4,y-4,x+10,y-3,x+6,y+2,x+7,y+9,x,y+5,x-7,y+9,x-6,y+2,x-10,y-3,x-4,y-4]);
    p(gold,[x,y-6,x+2,y-2,x+7,y-2,x+4,y+1,x+5,y+6,x,y+3,x-5,y+6,x-4,y+1,x-7,y-2,x-2,y-2]);
    p(white,[x,y-5,x+1,y-1,x-4,y+3]);r(sun,x-3,y-1,5,2);
  }
  function sheriff(d,ads,ammo){
    const {b,r,l}=d,{x,y,u,v,X,Y,part}=axis(d,'sheriff',ads,186,111,106);
    handle(d,u,v,true);sleeve(d,u-24,v+11,true);
    part(0,.64,7,7,11,10,brass,.5);
    part(.14,.59,5,3,7,4,gunmetal,.3,-5);
    part(.02,.13,8,7,8,7,brass);
    b(ink,x-3,y-10,7,6);r(red,x-1,y-8,3,4);r(sun,x-1,y-8,3);
    part(.45,.96,13,12,19,17,amber,.6);
    part(.48,.82,11,9,16,13,brass,.6,-5);
    if(ads<.625){
      const a=X(.44)-12,t=Y(.44)-4;
      l(brown,a,t,a+9,t+6,4);l(gold,a,t+4,a+8,t+10,2);
      l(sun,x-6,y-6,a,t-4,2);l(white,x-6,y-6,a,t-4);
      l(ink,x-7,y+3,a,t+4,3);l(orange,x-7,y+2,a,t+3);
    }
    thumb(d,u-25,v+2);
    ears(d,u,v-15,13,brass,red);
    sixChambers(d,u,v,ammo);
    b(ink,u-8,v-22,17,7,2);r(rust,u-6,v-20,13,3);
    for(const k of [-1,1])r(white,u+5*k-1,v-20,3,2);
    r(red,u-1,v-21,3,4);
  }
  function shorty(d,ads,ammo){
    const {b,r,l,p}=d,{x,y,u,v,X,Y}=axis(d,'shorty',ads,185,111,105);
    sleeve(d,X(.44)-21,Y(.44)+16,true);handle(d,u,v,true);
    jacket(d,x,y+6,11,6,u,v+10,21,11,scarlet);
    // 两根管各自沿轴线加装厚箍，近端间距大于远端，交接处由左管遮住右管。
    for(const k of [1,-1]){
      const a=x+8*k,q=u+14*k;
      const band=(t,s,w,h,c)=>jacket(d,round(a+(q-a)*t),Y(t),w,w,round(a+(q-a)*s),Y(s),h,h,c,.61);
      band(0,.3,6,7,gunmetal);
      band(.06,.17,7,8,scarlet);
      band(.21,.62,7,9,amber);
      band(.5,.62,10,11,silver);
      band(.64,.99,10,12,scarlet);
      if(ads>=.75){
        const t=round(a+(q-a)*.4);
        r(scarlet[1],t-5,y-6,11,3);r(pink,t-4,y-6,8);r(white,t-4,y-6,4);
        r(steel,t-6,y-2,13,2);r(ice,t-5,y-2,8);
      }
      plate(d,q,v,14,14,8,scarlet);
      b(ink,q-10,v-10,21,21,6);l(white,q-10,v-5,q-5,v-10);
      if(ammo>(k>0?1:0)){
        b(rust,q-8,v-8,17,17,5);b(gold,q-8,v-8,16,14,5);
        b(brown,q-5,v-5,11,11,3);b(red,q-4,v-4,9,9,3);
        b(orange,q-3,v-3,6,6,2);r(sun,q-1,v-1,3,3);
        r(white,q-4,v-8,8,2);r(white,q-8,v-4,2,5);
      }else{
        b(night,q-8,v-7,17,16,5);b(ink,q-7,v-7,15,13,4);r(steel,q-4,v+7,9);
      }
    }
    b(ink,x-2,y-11,5,7);r(sun,x-1,y-9,3,3);
    plate(d,u,v-9,6,7,3,silver);r(red,u-2,v-12,5,4);r(white,u-1,v-12,3);
    p(ink,[u-15,v+9,u,v+13,u+15,v+9,u+13,v+19,u,v+23,u-13,v+19]);
    p(scarlet[1],[u-12,v+12,u,v+15,u+12,v+12,u+10,v+17,u,v+20,u-10,v+17]);
    for(const k of [-1,1])l(gold,u+10*k,v+13,u+4*k,v+15,2);
    b(ink,u-3,v+8,7,5);r(pink,u-2,v+9,5,2);
    if(ads<.5)thumb(d,X(.55)-22,Y(.55)+10);
  }
  function rocketTube(d,ads,ammo){
    const {p,b,l,r}=d,{u,v,X,Y,part}=axis(d,'rocket',ads,203,117,113);
    sleeve(d,X(.41)-20,Y(.41)+17,true);sleeve(d,u+3,v+21,false);
    part(0,.21,12,12,14,14,scarlet,.58);
    part(.18,.48,13,13,16,16,porcelain,.58);
    part(.42,.57,16,16,17,17,cobalt,.58);
    part(.53,1.55,16,16,30,30,silver,.58);
    part(.63,.81,19,18,22,20,scarlet,.58);
    if(ads<.55){
      const x=X(.45)-12,y=Y(.45)-3;
      l(ink,x,y,x+12,y+6,8);
      for(let i=0;i<3;i++)l(sun,x+1+i*5,y+5+i*2,x+4+i*5,y+1+i*2,2);
      thumb(d,X(.45)-20,Y(.45)+11);
    }
    // 机匣两侧的红白折叠翼越过肩托，中央蓝色氧化镜框下方保留五格余弹表。
    const a=X(.87),z=Y(.87)-13;
    for(const k of [-1,1]){
      const t=u+20*k;
      p(ink,[u+k*13,v-4,t+k*8,v-14,t+k*10,v+10,t,v+24,u+k*11,v+19]);
      p(scarlet[1],[u+k*15,v-3,t+k*6,v-10,t+k*8,v+9,t,v+20,u+k*13,v+17]);
      l(white,t+k*5,v-5,t-k*3,v+3,3);l(pink,t+k*6,v+3,t-k*3,v+12,2);
    }
    plate(d,u,v+2,19,16,7,porcelain);
    b(ink,u-15,v-7,31,13,3);
    for(let i=0;i<5;i++){
      const x=u-12+i*5;
      r(i<ammo?teal:navy,x,v-5,4,8);r(i<ammo?white:steel,x,v-5,4,2);
      if(i<ammo)r(cobalt[1],x,v+1,4,2);
    }
    for(const k of [-1,1])l(red,u+7*k,v+12,u,v+8,3);
    b(ink,a-16,z-2,33,8,2);r(steel,a-13,z,27,3);
    for(const k of [-1,1]){
      const x=a+k*12;
      b(ink,x-5,z-14,11,18,3);b(scarlet[1],x-3,z-12,7,14,2);
      r(white,x-3,z-10,7,3);r(gold,k===1?x-6:x-1,z-5,8,2);
    }
    b(ink,a-3,z-7,7,8);r(orange,a-1,z-5,3,5);r(sun,a-1,z-5,3,2);
  }
  // 出手时，轨迹和刀尖取同一圆心、半径与时钟。回腕时只插值握点和朝向，刀身不伸缩。
  function poseAt(path,f) {
    let i=1;
    while(i<path.length-1&&f>path[i][0])i++;
    const a=path[i-1],b=path[i],before=path[i-2]||a,after=path[i+1]||b;
    const dt=b[0]-a[0],u=Math.max(0,Math.min(1,(f-a[0])/dt));
    return a.map((v,k)=>{
      const m=i>1?(b[k]-before[k])*dt/(b[0]-before[0]):0;
      const n=i+1<path.length?(after[k]-v)*dt/(after[0]-a[0]):0;
      return v+(b[k]-v)*u*u*(3-2*u)+u*(1-u)*(m*(1-u)-n*u);
    });
  }
  const knifeCut={x:131,y:147,r:111,from:-1.47,to:-3.14,offset:.54,len:67.6,last:7,
    back:[[9,103,118,-3.81],[11,147,120,-3.54],[14,190,114,-2.59],[16,182,105,-2.27],[18,178,101,-2.241]]};
  // 进化刀柄上的飞轮和月牙更宽，从准星下方回旋，给准星留出完整视野。
  const evoCut={x:52,y:-13,r:132,from:.47,to:1.91,turn:t=>-2.24-1.03*t*(2-t),len:61,last:7,
    back:[[9,100,113,-3.52],[11,148,115,-3.49],[14,190,114,-2.59],[16,182,106,-2.27],[18,178,102,-2.241]]};
  const slamCut={x:169,y:159,r:150,from:-1.24,to:-2.97,offset:.045,roll:.47,len:81.4,last:10,
    back:[[12,109,118,-3.86],[15,164,121,-3.44],[18,195,113,-2.12],[20,185,104,-1.87],[22,186,106,-1.816]]};
  const pawCut={x:171,y:184,r:81,from:-1.39,to:-2.49,last:7};
  function sweepAngle(cut,f) {
    const t=Math.max(0,Math.min(1,f/cut.last));
    return cut.from+(cut.to-cut.from)*(.36*t+.64*t*t*(3-2*t));
  }
  function cutPose(cut,f) {
    const {last,len}=cut,theta=sweepAngle(cut,f);
    const t=(theta-cut.from)/(cut.to-cut.from);
    let angle=cut.turn?cut.turn(t):theta-cut.offset-(cut.roll||0)*t;
    let x=cut.x+cut.r*Math.cos(theta)-Math.cos(angle)*len;
    let y=cut.y+cut.r*Math.sin(theta)-Math.sin(angle)*len;
    if(f>last) [,x,y,angle]=poseAt([[last,x,y,angle],...cut.back],f);
    return [f,x,y,x+len*Math.cos(angle),y+len*Math.sin(angle)];
  }
  // 亚像素步长采样同心弧带，末梢收尖，刃后只保留一小段残光。
  function sweepArc(d,cut,f,width,colors,radius=cut.r,lag=0) {
    f-=lag;
    if(f<=0||f>=cut.last+3)return;
    const fade=Math.min(1,(cut.last+3-f)/3),end=sweepAngle(cut,f);
    const tail=sweepAngle(cut,f-cut.last*.71);
    const start=end+(tail-end)*fade;
    const span=end-start;
    if(Math.abs(span)*radius<1.2)return;
    const n=Math.max(12,Math.ceil(Math.abs(span)*radius*1.1));
    const band=(color,outer,inner)=>{
      const arc=[],edge=[];
      for(let j=0;j<=n;j++) {
        const u=j/n,a=start+span*u,dx=Math.cos(a),dy=Math.sin(a);
        const w=width*fade*Math.sqrt(u)*(1.1-.26*u);
        const rr=radius+outer*w,ri=radius+inner*w;
        arc.push(cut.x+rr*dx,cut.y+rr*dy);
        edge.push(cut.y+ri*dy,cut.x+ri*dx);
      }
      d.p(color,arc.concat(edge.reverse()));
    };
    band(colors[0],.12,-1);
    band(colors[1],.07,-.76);
    band(colors[2],.01,-.33);
  }
  // 残光先单独绘制并淡化，再叠实心兵器。只在生成姿势缓存时做一次遮罩。
  function fadeTrail(d,opacity) {
    if(!d.ctx)return;
    const g=d.ctx;
    g.save();
    g.globalCompositeOperation='destination-in';
    g.globalAlpha=opacity;
    g.fillStyle=ink;
    g.fillRect(0,0,240,174);
    g.restore();
  }
  function clearAim(d) {
    // 第一人称视野中央保留目标轮廓。远离准星时立即恢复原有像素颜色。
    const g=d.ctx,mask=g.createRadialGradient(120,69,0,120,69,24);
    mask.addColorStop(0,'rgba(0,0,0,0.14)');
    mask.addColorStop(.43,'rgba(0,0,0,0.26)');
    mask.addColorStop(.83,'rgba(0,0,0,0.88)');
    mask.addColorStop(1,'#000');
    g.save();
    g.globalCompositeOperation='destination-in';g.fillStyle=mask;
    g.fillRect(0,0,240,174);
    g.restore();
  }
  const iceTrail=['#187cc0','#66edff','#f7ffff'],violetTrail=['#7440cf','#c694ff','#fffaff'];
  function knifePose(d,f,evolved=false,colors=iceTrail){
    const cut=evolved?evoCut:knifeCut;
    sweepArc(d,cut,f,evolved?4.5:5.5,colors);
    if(!evolved&&f&&f<10)fadeTrail(d,.52);
    return cutPose(cut,f);
  }
  function blade(d,f) {
    const {p,b,l,r}=d;
    const [,x,y,tx,ty]=knifePose(d,f),len=Math.hypot(tx-x,ty-y);
    const ux=(tx-x)/len,uy=(ty-y)/len;
    const pt=(s,t)=>[Math.round(x+s*ux-t*uy),Math.round(y+s*uy+t*ux)];
    const poly=(col,v)=>{
      const points=[];
      for(let i=0;i<v.length;i+=2)points.push(...pt(v[i],v[i+1]));
      p(col,points);
    };
    const line=(col,a,v,s,t,k)=>l(col,...pt(a,v),...pt(s,t),k);
    // 外侧护臂、带棱线的编织刀柄、刀尾吊孔。
    const [hx,hy]=pt(-19,0);
    p(ink,[hx-14,hy+3,hx-1,hy-12,hx+15,hy-7,229,158,174,162]);
    p(night,[hx-10,hy+4,hx,hy-8,hx+13,hy-4,223,160,181,160]);
    p(navy,[hx-8,hy+3,hx,hy-5,hx+6,hy+4,197,160,181,160]);
    poly(ink,[3,-10,3,10,-30,10,-36,5,-36,-7,-31,-10]);
    poly(steel,[0,-7,0,7,-29,7,-33,3,-33,-5,-29,-7]);
    poly(night,[-1,-6,-1,5,-28,5,-30,1,-30,-4]);
    for(let i=6;i<29;i+=5)line(navy,-i,-5,3-i,4,2);
    line(orange,-28,-5,-28,5,2);
    b(ink,...pt(-32,0),4,4);
    // 短切尖刀。冷色刀背和银白开刃各自保持单独的剪影。
    poly(ink,[-4,-10,22,-12,43,-11,60,-6,len+2,1,len-12,8,30,9,29,6,25,6,23,9,3,10,-4,7]);
    poly('#365377',[0,-8,20,-10,43,-9,58,-4,len-2,1,len-13,6,32,7,30,4,24,4,22,7,0,7]);
    poly('#759dbb',[0,-7,39,-8,len-2,1,len-13,5,32,5,21,3,0,4]);
    poly('#baf6ff',[3,-8,24,-10,42,-9,58,-4,len-2,1,41,-3,9,-4]);
    poly('#ffffef',[3,-8,24,-10,42,-9,58,-4,len-2,1,41,-6,17,-7,3,-6]);
    poly('#eefeff',[30,-6,36,-6,45,2,39,2]);
    poly(ice,[37,-6,40,-5,49,2,46,2]);
    poly(night,[5,-3,24,-3,31,1,26,3,5,3]);
    poly(teal,[9,-2,21,-2,26,1,10,1]);
    line(white,10,-2,19,-2);
    for(const t of [8,14,20])line(ink,t+1,6,t+3,9,2);
    line(orange,31,5,48,4,2);line(sun,36,5,45,4);
    // 橙色护手嵌蓝宝石，后方的手指环绕柄身。
    poly(ink,[4,-13,-2,-18,-9,-14,-6,-6,-6,8,-12,14,-8,19,-2,17,4,9]);
    poly(rust,[2,-12,-2,-15,-6,-13,-4,7,-9,14,-7,16,-3,15,2,9]);
    poly(orange,[2,-12,-2,-15,-4,-12,-1,8,-7,14,-4,14,2,8]);
    line(sun,0,-12,1,3,2);
    const [gx,gy]=pt(-2,0);
    b(ink,gx-5,gy-5,11,11,3);b(steel,gx-3,gy-3,7,7,2);
    b(teal,gx-3,gy-3,6,5);r(white,gx-1,gy-3,3,2);
    b(ink,hx-15,hy-10,31,25,7);b(brown,hx-13,hy-8,27,20,5);
    b(rust,hx-11,hy-8,25,16,5);b(orange,hx-9,hy-8,22,12,4);
    for(let j=0;j<3;j++){
      const a=hx-11+j*6,v=hy-4+j*2;
      b(brown,a-1,v+1,8,9,3);b(orange,a,v,6,8,2);
      r(gold,a+1,v,4,2);r(white,a+2,v+7,3,2);
    }
    b(ink,hx-5,hy-10,17,10,4);b(orange,hx-3,hy-8,13,6,2);
    l(gold,hx-1,hy-8,hx+6,hy-8,2);r(white,hx-3,hy-6,4,3);
    l(rust,hx+8,hy-4,hx+11,hy,2);
    if(f>14||f===1){
      const [a,z]=pt(len-15,-5);
      r(white,a-4,z,9);r(white,a,z-4,1,9);b('#e0fcff',a-1,z-1,3,3);
    }
  }
  // 轻斩横扫和重斩下劈共享握柄坐标，蓄力末帧恰好是双手重击起势。
  const windPoses = [
    [0,186,106,166,26],[4,192,105,192,23],[8,198,100,214,20],[10,195,95,218,17]
  ];
  // 蓄力中途松手，圆弧从当前刀尖开始，所有轻斩都收到左下同一点。
  const swordCuts=Array.from({length:11},(_,i)=>{
    const [,gx,gy,tx,ty]=poseAt(windPoses,i);
    const ex=11,ey=150,y=153;
    const x=(tx+ex)/2+((ty-y)**2-(ey-y)**2)/(2*(tx-ex));
    const from=Math.atan2(ty-y,tx-x),to=Math.atan2(ey-y,ex-x);
    const offset=from-Math.atan2(ty-gy,tx-gx);
    return {x,y,r:Math.hypot(tx-x,ty-y),from,to,offset,roll:.43-offset,len:82.46,last:8,
      back:[[10,95,119,-3.86],[13,153,121,-3.53],[16,197,113,-2.36],[19,184,104,-1.87],[22,186,106,-1.816]]};
  });
  function heavyBlade(d,frame,wind) {
    const {p,b,l,r}=d;
    const heavy=frame>=33,charging=frame>=23&&!heavy;
    const f=heavy?frame-33:charging?frame-22:frame;
    const cut=heavy?slamCut:swordCuts[wind];
    const [,x,y,tx,ty]=(charging?poseAt(windPoses,f):cutPose(cut,f)).map(Math.round);
    const vx=tx-x, vy=ty-y, m=Math.hypot(vx,vy);
    const point=(t,w)=>[Math.round(x+vx*t-vy*w/m),Math.round(y+vy*t+vx*w/m)];
    function slice(color,pts) {
      const poly=[];
      for(let i=0;i<pts.length;i+=2) poly.push(...point(pts[i],pts[i+1]));
      p(color,poly);
    }
    const line=(c,a,e,q,z,n)=>l(c,...point(a,e),...point(q,z),n);
    if(!charging&&f>0&&f<cut.last+3){
      sweepArc(d,cut,f,heavy?8.5:6,violetTrail);
      fadeTrail(d,heavy?.54:.46);
    }
    const hand=point(-.21,0);
    const early=wind>=3&&f<4;
    const two=(heavy&&f<17)||(charging&&f>=3)||early;
    if(two) {
      const [ax,ay]=point(-.43,0);
      const away=charging?Math.max(0,7-f)*6:early?Math.max(0,7-wind)*6+f*13:Math.max(0,f-13)*10;
      const u=ax-5-away,v=ay+away;
      // 左臂从下方托住剑柄，收招后再松手。
      p(ink,[u-12,v-5,u+10,v-8,u+14,v+12,u-26,168,u-72,168]);
      p(navy,[u-10,v,u+8,v-4,u+11,v+10,u-29,168,u-65,168]);
      l(steel,u-7,v+6,u-37,v+37,4);
      b(ink,u-14,v-7,28,20,6);b(rust,u-12,v-5,24,16,5);
      b(orange,u-12,v-5,20,12,4);r(gold,u-8,v-5,12,2);
      for(let j=0;j<3;j++)l(brown,u-6+j*5,v+1,u-8+j*5,v+5,2);
    }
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
    if(charging || (heavy&&f<13)) {
      slice('#6724b9',[.05,-10,.17,-14,.72,-11,1,0,.68,-7,.16,-10]);
      slice('#d999ff',[.1,-10,.22,-13,.7,-10,.98,0,.68,-8,.18,-11]);
      slice('#fffaff',[.18,-12,.65,-10,.97,0,.68,-9]);
      slice('#c68aff',[.09,1,.26,-3,.73,0,.27,4]);
      line('#fff4ff',.2,0,.7,0,2);
      line('#bb82fb',.24,11,.72,8,2);
      for(let j=0;j<6;j++){
        const phase=((j*7+f)%11)/11;
        const [a,h]=point(.19+phase*.67,(j%2?1:-1)*(19-phase*5+j));
        r('#b772ff',a-1,h-1,3,3);r('#fff5ff',a,h,2,2);
      }
    }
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
  // 四个短趾保留猫掌轮廓。玉色甲壳沿掌心裂开，攻击时露出更亮的荧光。
  function monster(d,f) {
    const {p,r,l}=d;
    const dark='#113c4e',scale='#147066',jade='#19ad79',light='#55e39c';
    const toxin='#a2f05a',core='#e3ff98',pad='#574780',bean='#b287dc';
    function hand(x,y,angle,open,flip) {
      const cos=Math.cos(angle),sin=Math.sin(angle);
      const point=(u,v)=>{
        const px=x+cos*u-sin*v;
        return [Math.round(flip?240-px:px),Math.round(y+sin*u+cos*v)];
      };
      function oval(color,u,v,rx,ry=rx) {
        const [cx,cy]=point(u,v);
        for(let i=-ry;i<=ry;i++){
          const half=Math.round(rx*Math.sqrt(1-(i/(ry+.36))**2));
          r(color,cx-half,cy+i,half*2+1);
        }
      }
      function patch(color,pts){
        const out=[];
        for(let j=0;j<pts.length;j+=2)out.push(...point(pts[j],pts[j+1]));
        p(color,out);
      }
      const stroke=(color,a,b,i,j,w=1)=>l(color,...point(a,b),...point(i,j),w);
      const arm=(u,v)=>[flip?240-u:u,v];
      p(ink,[...point(-13,7),...point(13,2),...arm(230,160),...arm(185,166)]);
      p(dark,[...point(-11,8),...point(11,4),...arm(226,160),...arm(189,166)]);
      p(scale,[...point(-10,7),...point(3,5),...arm(209,162),...arm(191,166)]);
      const toes=[[-18-open*2,-7,8,5],[-8-open,-17-open*2,9,8],[7+open,-18-open*2,9,9],[18+open*2,-9,8,6]];
      // 弯钩只伸出趾垫一小段，内侧为薄荷色，外侧为骨白色。
      for(const [u,v,k,h] of toes){
        const j=v-k+1,q=j-h-Math.round(open*2);
        patch(ink,[u-6,j+4,u-5,q+4,u-9,q-1,u-1,q,u+4,q+4,u+6,j+4]);
        patch('#749aba',[u-4,j+3,u-3,q+4,u-5,q+1,u,q+2,u+3,q+5,u+4,j+3]);
        patch('#effff2',[u-4,q+1,u,q+2,u+3,q+5,u+2,j+1,u-1,j+1,u-1,q+4]);
      }
      oval(ink,0,1,23,20);
      for(const [u,v,k] of toes)oval(ink,u,v,k);
      oval(dark,0,1,21,18);oval(scale,0,0,19,16);
      for(const [u,v,k] of toes){
        oval(jade,u,v,k-2);
        oval(light,u-1,v-1,k-4);
        oval(dark,u,v+1,k-4,k-3);
        oval(pad,u,v+1,k-5,k-4);
        oval(bean,u-1,v,k-6,k-5);
        stroke('#dfceff',u-2,v-2,u,v-2);
      }
      // 掌缘的甲片和小肉垫。裂隙贯穿腕甲，亮点沿斜线向外分叉。
      patch(jade,[-21,-3,-14,-2,-10,-8,5,-9,15,-6,21,0,15,10,3,14,-12,11,-18,8]);
      patch(light,[-20,-2,-14,-2,-11,-7,1,-9,-9,-4,-13,3,-16,6,-19,3]);
      patch(scale,[7,-8,16,-4,19,0,12,9,4,12,9,3]);
      for(const [color,k,v] of [[dark,2,1],[pad,0,0]]){
        oval(color,0,v-1,6+k,5+k);oval(color,-5,v+4,5+k,4+k);oval(color,5,v+4,5+k,4+k);
        oval(color,0,v+4,5+k,3+k);
      }
      oval(bean,-2,-2,3,2);oval(bean,-6,3,3,2);
      stroke('#e8affb',-4,-3,-3,-3);
      patch(ink,[-18,10,-8,13,4,12,13,8,22,10,18,19,23,22,14,25,5,24,-3,27,-12,24]);
      patch(scale,[-15,13,-6,16,4,14,14,10,19,11,15,19,19,21,13,23,4,21,-3,24,-10,22]);
      patch(dark,[-10,15,-4,18,3,15,11,14,7,21,-3,24,-8,20]);
      patch(jade,[11,13,18,11,13,17,15,20,7,17]);
      // 变异裂纹从指根一直延伸到前臂。
      for(const [a,b,c,e] of [[13,-5,9,1],[9,1,13,3],[13,3,7,7],[7,7,9,10],[9,10,2,14],[2,14,4,18],[4,18,-3,24],[10,5,16,6]]){
        stroke(dark,a,b,c,e,3);
        stroke(toxin,a,b,c,e,2);
        if(open>.35)stroke(core,a,b,c,e);
      }
      patch(toxin,[-17,3,-14,4,-13,9,-10,11,-16,9]);
      stroke(core,-17,2,-16,6);
      r(core,...point(14,-4),2,2);
      r(toxin,...point(-8,16),2,2);r(light,...point(-11,18),2);
    }
    const a=sweepAngle(pawCut,f),t=Math.min(1,f/pawCut.last);
    let x=pawCut.x+pawCut.r*Math.cos(a),y=pawCut.y+pawCut.r*Math.sin(a);
    let tilt=-.26-.75*t,open=Math.sin(Math.PI*t);
    if(f>pawCut.last) [,x,y,tilt,open]=poseAt([[7,x,y,tilt,0],[9,121,132,-.84,-.16],
      [12,159,124,-.46,0],[15,189,105,-.19,.16],[18,186,106,-.26,0]],f);
    const tuck=Math.max(0,Math.min(1,(186-x)/76));
    for(const [n,w] of [[0,3.5],[1,3],[2,2.3]]) {
      sweepArc(d,pawCut,f,w,['#32baa6','#97ffbf','#e8ffd7'],pawCut.r+29-9*n,n*.27);
    }
    if(f&&f<11)fadeTrail(d,.60);
    hand(186+tuck*10,106+tuck*16,-.26+tuck*.20,0,true);
    hand(x,y,tilt,open,false);
  }
  const chambers={launcher:4,sheriff:6,shorty:2,rocket:5};
  function weaponLayer(id,ads,ammo,released,wind=0) {
    const key=id+ads+(chambers[id]?'/'+ammo:'')+(released?'/free':'')+(wind?'/wind'+wind:'');
    if(!gunLayers.has(key)){
      // 开镜、转轮和松手姿势按需生成。上限约 10.2 MiB，切枪时复用最早的空位。
      let c;
      if(gunLayers.size===64){
        const first=gunLayers.keys().next().value;
        c=gunLayers.get(first);gunLayers.delete(first);
        c.getContext('2d').clearRect(0,0,240,174);
      }else c=canvas(240,174);
      const d=pen(c);d.released=released;
      if(id==='blade') heavyBlade(d,ads,wind);
      else if(id==='launcher') launcher(d,ads,ammo);
      else if(id==='knife') blade(d,ads);
      else if(id==='claw') monster(d,ads);
      else if(id==='pistol') pistol(d,ads);
      else if(id==='sheriff') sheriff(d,ads,ammo);
      else if(id==='shorty') shorty(d,ads,ammo);
      else if(id==='smg') smg(d,ads);
      else if(id==='frenzy') frenzy(d,ads);
      else if(id==='rocket') rocketTube(d,ads,ammo);
      else if(id==='sniper') sniper(d,ads);
      else if(id==='mg'||id==='hmg') machineGun(d,ads,id==='hmg');
      else rifle(d,ads);
      const crosses=id==='blade'&&(ads<20||ads>=33)||id==='knife'&&ads<15||id==='claw'&&ads<11;
      if(crosses)clearAim(d);
      if(released)rests.set(c,d.support);
      gunLayers.set(key,c);
    }
    return gunLayers.get(key);
  }
  // 装填时先松开护木，左手托着装填件从下方入画。连同手套一起缓存，逐帧只移位置。
  const reloadParts=Object.create(null);
  function reloadPart(id,filled){
    const key=id+'/'+filled;
    if(reloadParts[key])return reloadParts[key];
    const c=canvas(96,104),d=pen(c),{b,r,l,p}=d,x=46,y=20;
    if(id==='launcher'||id==='sheriff'){
      sleeve(d,x-12,y+35,true);
      const wheel=id==='launcher'?cylinder:sixChambers;
      wheel(d,x,y+13,filled);
    }else if(id==='shorty'){
      sleeve(d,x+3,y+26,true);
      for(let i=0;i<filled;i++){
        const u=x-5+i*13,v=y+i*4;
        b(ink,u-6,v-3,13,29,3);b(rose,u-4,v-1,9,24,2);
        r(red,u-4,v+1,7,18);r(pink,u-3,v+1,2,15);
        r(orange,u-5,v+18,11,6);r(sun,u-4,v+18,9,2);
        b(ink,u-4,v,9,4);r(steel,u-2,v,5,2);
      }
    }else if(id==='hmg'){
      sleeve(d,x-5,y+35,true);ammoBox(d,x-16,y);
      for(let i=0;i<5;i++)cartridge(d,x-14+i*6,y-11+Math.abs(2-i)*2);
    }else if(id==='mg'){
      sleeve(d,x-8,y+32,true);
      plate(d,x,y+12,20,19,11,brass);b(ink,x-15,y-2,31,29,9);
      b(navy,x-13,y,27,25,8);b(ink,x-9,y+3,19,18,6);paw(d,x-6,y+7,gold);
      belt(d,x-2,y-6,3);
    }else if(id==='smg'){
      sleeve(d,x-9,y+32,true);angledMag(d,x+5,y-3);
    }else if(id==='frenzy'){
      sleeve(d,x+6,y+34,true);
      p(ink,[x-9,y-5,x+6,y-5,x+18,y+34,x,y+36]);
      l(plum[1],x-7,y-2,x+2,y+25,10);l(plum[3],x-6,y,x+3,y+29,2);
      for(let i=0;i<4;i++)r(teal,x-4+i*2,y+3+i*6,8,3);
      b(ink,x-10,y-6,17,8);r(gold,x-8,y-4,13,3);r(sun,x-7,y-4,7);
    }else{
      const rifle=id==='rifle',sniper=id==='sniper',w=rifle?12:sniper?11:8;
      sleeve(d,x-6,y+32,true);
      jacket(d,x,y+2,w-2,4,x+(rifle?6:0),y+26,w,9,gunmetal,.3);
      b(ink,x-w,y-4,2*w+1,10,2);r(rust,x-w+2,y-2,2*w-3,6);
      r(gold,x-w+2,y-2,2*w-3,4);r(sun,x-w+3,y-2,w,2);
      for(const k of [-1,1])l(night,x+3*k,y+7,x+4*k+(rifle?6:0),y+22,2);
      r(sniper?teal:orange,x-w+3,y+12,w*2-4,4);
      thumb(d,x-7,y+24);
    }
    reloadParts[key]=c;
    return c;
  }
  const sockets={pistol:[178,119],sheriff:[186,98],shorty:[180,103],frenzy:[184,113],smg:[176,110],
    rifle:[179,111],mg:[182,101],hmg:[166,100],sniper:[181,117],launcher:[202,100]};
  function supportingPaw(id,layer,phase,dx,dy){
    const [a,z]=rests.get(layer);
    if(phase<.18){
      const t=(phase-.04)/.14;
      sleeve(fx,a+dx-round(22*t),z+dy+round(44*t*t),true);
    }else if(phase>.73){
      const [x,y]=sockets[id],t=(phase-.73)/.21;
      const u=round(a*t+(x-13)*(1-t)),v=round(z*t+(y+16)*(1-t)+9*Math.sin(Math.PI*t));
      sleeve(fx,u+dx,v+dy,true);
    }
  }
  function reloadWeapon(id,phase,dx,dy,filled){
    const [x,y]=sockets[id];
    const lift=Math.min(1,(phase-.18)/.29),seat=Math.max(0,Math.min(1,(phase-.47)/.26));
    const reach=seat*seat*(3-2*seat);
    const u=round(76+lift*32+(x+dx-108)*reach);
    const v=round(153-60*lift*(2-lift)+(y+dy-93)*reach);
    ctx.drawImage(reloadPart(id,filled),u-46,v-20);
  }
  // 枪身和曳光共用远端中心，依次是横向偏移、腰射高度、开镜升幅和火焰长度。
  const muzzles={
    pistol:[29,86,-5,13],sheriff:[25,85,-6,18],shorty:[26,87,-4,19],frenzy:[23,85,-6,12],
    smg:[23,85,-6,14],rifle:[18,82,-9,16],mg:[18,83,-8,17],hmg:[19,84,-9,21],
    sniper:[18,81,-9,18],rocket:[23,91,-6,24],launcher:[19,89,-7,22]
  };
  function muzzlePoint(id,ads,dx,dy,ammo) {
    const [offset,height,lift,size]=muzzles[id]||muzzles.rifle;
    const tubeShift=id==='shorty'?(ammo>0?8:-8):0;
    const x=120+round(offset*(1-ads))+dx+tubeShift,y=round(height+dy-ads*lift);
    return {x,y,size};
  }
  function muzzle(id,ads,dx,dy,ammo) {
    const {x,y,size}=muzzlePoint(id,ads,dx,dy,ammo);
    const {p,r,l}=fx;
    // 正对照门时朝外排焰，枪口尚在中线右侧就不画向内的第二道火舌。
    for(const k of [-1,1]){
      if(k<0&&x>128&&x-size-7<126)continue;
      if(k>0&&x<115)continue;
      const m=k<0&&x<=128?Math.min(114,x):k>0?Math.max(126,x):x;
      const u=m+k*size,v=y-size;
      p(orange,[m,y+3,m+k*2,y-7,u-k*2,v-3,u-k*4,v+6,u+k*5,v+3,
        u-k*3,y-3,u+k*7,y,m+k*4,y+2]);
      p(sun,[m,y,m+k*4,y-6,u-k*5,v+4,u-k*6,y-5,u+k*1,y-2,m+k*7,y+2]);
      l(white,m,y-1,m+k*9,y-7,2);
      r(gold,u+k*4,v-3,3,3);r(white,u+k*4,v-3,2);
      if(size>=17){l(gold,m+7*k,v+3,m+5*k,v-5,2);r(white,m+5*k,v-5,2,2);}
    }
    if(x>=132) {
      p(gold,[x-4,y,x+1,y-size-4,x+4,y-6,x+8,y-10,x+4,y+2]);
      l(white,x,y-1,x+1,y-size+5,2);
    }
  }
  function weapon(id,phase,recoil,aim,ammo,reserve,gesture) {
    ctx.clearRect(0,0,240,135);
    if(id==='blade'||id==='knife'||id==='claw'){
      const sword=id==='blade',length=sword?22:18;
      let f=Math.max(0,Math.min(length,Math.round((1-(recoil||0))*length)));
      let wind=0;
      if(sword&&gesture){
        if(gesture.charge)f=23+Math.round(gesture.charge*9);
        else if(gesture.heavy&&f<22)f+=33;
        else if(gesture.wind&&f<8)wind=1+Math.round(gesture.wind*9);
      }
      const left=id==='claw' && f<length && gesture && gesture.left;
      if(left){ctx.save();ctx.translate(240,0);ctx.scale(-1,1);}
      ctx.drawImage(weaponLayer(id,f,0,false,wind),0,0);
      if(left)ctx.restore();
      return out;
    }
    if(id==='rocket') phase=0;
    const ads=Math.round((aim||0)*8)/8;
    const kick=recoil||0, load=Math.sin((phase||0)*Math.PI);
    const capacity=chambers[id]||0;
    const now=ammo==null?capacity:Math.max(0,Math.min(capacity,ammo|0));
    const filled=reserve==null?capacity:Math.max(now,Math.min(capacity,now+(reserve|0)));
    const shells=phase>.72?filled:phase>.26?0:now;
    const released=phase>.04&&phase<.94;
    const layer=weaponLayer(id,ads,shells,released);
    const dx=Math.round(kick*4*(1-ads)+load*10), dy=Math.round(-kick*6+load*22+ads*6);
    if(kick>.42&&!phase)muzzle(id,ads,dx,dy,now);
    if(released)supportingPaw(id,layer,phase,dx,dy);
    ctx.drawImage(layer,dx,dy);
    if(phase>=.18&&phase<=.73)reloadWeapon(id,phase,dx,dy,filled);
    return out;
  }
  // 一阶在未裁切的基础枪身上加装附件，换弹件由进化层绘制。
  function drawFitted(g,id,ads,ammo,released){
    g.drawImage(weaponLayer(id,ads,ammo,released),0,round(ads*6));
  }
  window.Art={icon,sprite,weapon,muzzlePoint,drawFitted,knifePose};
})();
