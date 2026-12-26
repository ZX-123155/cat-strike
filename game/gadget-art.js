// 32 × 32 原创像素图。每样物件先画自己的形体和表情，最后统一描边。
(function () {
  'use strict';
  const cache = Object.create(null);
  const ink = '#0b1937', white = '#fffee8', pink = '#ff838f';
  const gold = ['#b85e17','#ffbf27','#fff28a'], red = ['#aa2c41','#ff515c','#ffbd90'],
    blue = ['#294aaf','#389af4','#a7f3ff'], cyan = ['#117689','#38dbdf','#d6fffd'],
    leaf = ['#107450','#43e490','#cdff98'], lime = ['#547c1c','#abe448','#f7ffae'],
    plum = ['#603294','#ae78fa','#ffd9ff'], rose = ['#ad356a','#ff7fbc','#ffe1df'],
    tin = ['#405174','#91afd0','#e6ffff'], milk = ['#b76a3d','#ffe0a6','#fffde1'],
    night = ['#152240','#324971','#6d90bd'];
  const colors = {跑酷:cyan,枪械:gold,侦察:plum,护卫:blue,救护:leaf,工事:gold,捕猎:red,补给:milk,共鸣:rose};

  // 条件徽记每格 2×2 像素，缩到 16px 后仍各占完整的一像素。白色主体，亮色标出动作方向。
  const signs = {
    Vault:   '..ww../.wwww./wwwwww/..ww../..ww../.++++.',
    Air:     '+....+/.+..+./..ww../.wwww./ww..ww/...+..',
    Sprint:  '....w./++..ww/..ww../++..ww/....w./++++..',
    Blade:   '....ww/...www/..www./+ww.../.++.../w.+...',
    Brake:   'ww..ww/ww..ww/ww..ww/ww..ww/....../++++++',
    Draw:    '...++./w..++./ww...+/wwww../www.../ww....',
    Focus:   '.wwww./ww..ww/w.++.w/w.++.w/ww..ww/.wwww.',
    Spare:   '..++../w.++.w/w....w/www..w/wwwwww/.wwww.',
    Refill:  '+....+/.++++./..++../w....w/w....w/wwwwww',
    Burst:   'ww..ww/ww..ww/..++../..++../ww..ww/ww..ww',
    Flank:   '..w..w/.ww.ww/ww.ww./.ww.ww/..w..w/...+..',
    Siege:   '..++../w....w/w.ww.w/w.ww.w/w....w/..++..',
    Sight:   '..ww../.w..w./w.++.w/wwwwww/....../++++++',
    Alert:   '..ww../.wwww./.wwww./..ww../....../..++..',
    Close:   'ww..ww/ww..ww/ww++ww/ww++ww/ww..ww/ww..ww',
    Rear:    '...w../..ww../.wwwww/wwwwww/.ww.../..w..+',
    Heavy:   'wwwwww/ww++ww/.w++w./..ww../.w..w./+....+',
    Dodge:   '..ww../...www/.+ww../.wwww./ww..w./....ww',
    Crisis:  '.wwww./wwwwww/ww++ww/ww++ww/.wwww./..ww..',
    Recovery:'..+.../..+.../w.+.w./ww+ww./.w+w.w/.w+w.w',
    Fever:   '...+../..++../w.+.w./ww.ww./wwwww./.www..',
    Bare:    'ww..ww/w..+.w/w.+..w/.w+.w./.+ww../+.....',
    Nest:    'w.ww.w/wwwwww/.wwww./.w++w./.w++w./wwwwww',
    Escort:  '...++./..+++./.ww.../wwww../.ww.../w..w..',
    Build:   '.w..w./.w++w./.wwww./..ww../.ww.../ww....',
    Drone:   'ww..ww/..ww../.wwww./ww++ww/.wwww./w....w',
    Far:     'w...w./.w...w/wwwwww/.w...w/w...w./..++..',
    Hunt:    'w....w/.w..w./.w++w./.w++w./.w..w./w....w',
    Giant:   'w.++.w/ww++ww/wwwwww/wwwwww/....../.wwww.',
    Head:    '.wwww./w.++.w/w.++.w/.wwww./..ww../.wwww.',
    Twin:    'w..w../ww.ww./ww.ww./ww.ww./ww.ww./.+..+.',
    Start:   'w....w/.w..w./..ww../..ww../.+..+./+....+',
    Dry:     '...w../..www./..www./..www./..www./..+++.',
    Loot:    '.wwww./w....w/wwwwww/..++../.w..w./w....w',
    First:   'w++++w/wwwwww/.wwww./..ww../..ww../.wwww.',
    Crit:    '..++../w.++.w/.wwww./.wwww./w.++.w/..++..',
    Talent:  '.w..w./.w..w./w.++.w/..++../.wwww./.wwww.',
    Frost:   'w.ww.w/.wwww./ww++ww/ww++ww/.wwww./w.ww.w',
    Ember:   'w...+./ww.++./.w.+.+/ww.+++/ww.+++/ww.++.',
    Relay:   '...w../wwwww./...w../..+.../.+++++/..+...'
  };

  function icon(id) {
    if (typeof id !== 'string' || !window.Gadgets || !window.Gadgets.defs[id]) return null;
    if (cache[id]) return cache[id];
    const item = window.Gadgets.defs[id];
    const pal = colors[item.family], [d,c,h] = pal;
    const px = Array(1024);
    function r(x,y,w,k,color) {
      for (let j = Math.max(1,y); j < Math.min(30,y+k); j++) {
        for (let i = Math.max(1,x); i < Math.min(31,x+w); i++) px[j*32+i] = color;
      }
    }
    function b(x,y,w,k,color) {
      r(x+1,y,w-2,k,color);
      r(x,y+1,w,k-2,color);
    }
    function o(x,y,u,v,color) {
      for (let i = -v; i <= v; i++) {
        const w = Math.floor((u+.35)*Math.sqrt(1-i*i/((v+.35)*(v+.35))));
        r(x-w,y+i,2*w+1,1,color);
      }
    }
    function line(x,y,X,Y,k,color) {
      const n = Math.max(1,Math.abs(X-x),Math.abs(Y-y));
      for (let j = 0; j <= n; j++) {
        r(x+Math.round((X-x)*j/n)-(k>>1),y+Math.round((Y-y)*j/n)-(k>>1),k,k,color);
      }
    }
    function rod(x,y,X,Y,w,p=pal) {
      line(x,y,X,Y,w,ink);
      line(x,y,X,Y,w-2,p[0]);
      line(x,y-1,X,Y-1,w-3,p[1]);
    }
    function plate(x,y,w,k,p=pal) {
      b(x,y,w,k,ink);b(x+1,y+1,w-2,k-2,p[0]);b(x+1,y+1,w-2,k-4,p[1]);
      r(x+3,y+1,w-6,2,p[2]);
    }
    function orb(x,y,k,p=pal) {
      o(x,y,k,k,ink);o(x,y,k-1,k-1,p[0]);o(x,y-1,k-1,k-2,p[1]);
      r(x-(k>>1),y-(k>>1)-1,Math.max(2,k>>1),2,p[2]);
    }
    function star(x,y,color=gold[2]) {
      r(x-1,y-4,3,9,color);r(x-4,y-1,9,3,color);r(x-1,y-1,3,3,white);
    }
    function plus(x,y,color=white) {
      r(x-1,y-5,3,11,color);r(x-5,y-1,11,3,color);
    }
    function face(x,y,w=4) {
      for (const s of [-1,1]) {
        r(x+w*s-1,y,3,4,ink);r(x+w*s-1,y,1,1,white);
        r(x+(w+1)*s-1,y+4,3,1,pink);
      }
      r(x-1,y+3,3,2,ink);
    }
    function ears(x,y,w,p=pal) {
      for (const side of [-1,1]) {
        const u = x+side*w;
        for (let k=0; k<7; k++) {
          const z = side<0 ? u : u-k-2;
          r(z,y+k,k+3,1,ink);
          if (k>0) r(z+1,y+k,k+1,1,p[1]);
          if (k>2) r(z+2,y+k,k-2,1,pink);
        }
      }
    }
    function heart(x,y,p=red) {
      for (const i of [-3,3]) b(x+i-3,y-5,7,7,p[1]);
      for (let i=0;i<6;i++) r(x-5+i,y+1+i,11-i*2,1,p[0]);
      b(x-4,y-1,9,4,p[1]);r(x-4,y-4,3,2,p[2]);
    }
    function bolt(x,y,color=gold[2]) {
      line(x+2,y-6,x-3,y,3,color);r(x-3,y-1,7,3,color);line(x+3,y,x-2,y+6,3,color);
    }
    function coin(x,y) {
      orb(x,y,6,gold);r(x-1,y-3,3,7,gold[0]);r(x-2,y-2,3,5,gold[2]);
    }
    function bottle(p) {
      plate(10,1,12,7,tin);plate(11,7,10,7,p);b(6,11,20,18,ink);
      b(7,12,18,16,p[0]);b(7,12,18,13,p[1]);r(9,13,3,6,p[2]);
    }

    // 左下物件按战斗效果绘制。右上留给触发徽记，图案主体落在左侧和底部。
    function gadget(part) {
      switch (part) {
        case 'Chain':
          for (const [x,y] of [[18,23],[10,16],[6,9]]) {
            orb(x,y,6,cyan);o(x,y,3,3,night[0]);
          }
          bolt(12,17);r(24,23,5,2,gold[1]);break;
        case 'Darts':
          for (const [x,y] of [[2,6],[12,16]]) {
            rod(x+2,y+10,x+10,y+2,5,tin);
            r(x+5,y,8,3,red[1]);r(x+10,y,3,8,red[1]);
            r(x,y+7,3,6,gold[1]);r(x,y+10,6,3,gold[1]);
          }
          star(6,24);break;
        case 'Saw':
          for (const [x,y] of [[5,11],[11,7],[21,17],[17,24],[6,23],[3,17]]) {
            line(x,y,x+4,y-2,5,tin[2]);
          }
          orb(12,18,10,tin);orb(12,18,7,red);orb(12,18,3,night);
          r(21,24,8,2,red[1]);break;
        case 'Wheel':
          for (const [x,y] of [[5,11],[18,25]]) {
            orb(x,y,4,gold);orb(x,y,2,red);
          }
          orb(12,18,10,plum);orb(12,18,7,night);
          for (const [x,y] of [[8,11],[18,21],[6,22]])line(12,18,x,y,3,cyan[1]);
          orb(12,18,4,cyan);break;
        case 'Maul':
          rod(8,13,22,26,7,milk);plate(2,5,13,17,tin);plate(2,4,13,6,plum);
          plate(2,18,13,6,plum);r(6,11,5,5,gold[1]);star(24,21);break;
        case 'Falcon':
          for (let i=0;i<5;i++)line(3,6+i*3,13,14+i*2,3, i%2 ? milk[2] : milk[1]);
          o(13,20,9,7,milk[0]);o(14,19,8,6,white);r(19,20,8,4,gold[1]);r(19,23,4,3,gold[0]);
          r(13,16,4,5,ink);line(9,14,16,17,2,red[1]);break;
        case 'File':
          rod(4,25,13,14,8,milk);rod(10,16,15,7,10,tin);
          for (let j=0;j<3;j++)line(8+j*2,13-j*3,14+j*2,16-j*3,2,night[1]);
          plate(13,20,14,8,blue);r(18,19,3,6,ink);r(16,24,4,3,ink);star(25,18);break;
        case 'Lance':
          rod(5,25,18,12,7,plum);rod(4,18,12,26,5,gold);
          for(let j=0;j<10;j++)r(8+Math.floor(j/2),16-j,Math.floor(8-j/2),2,j%3?cyan[1]:white);
          star(6,8);r(18,21,10,2,cyan[2]);r(15,25,8,2,plum[1]);break;
        case 'Snow':
          for (const [x,y] of [[12,6],[12,28],[3,12],[3,24],[22,24],[22,12]]) {
            rod(12,18,x,y,5,cyan);orb(x,y,3,blue);
          }
          orb(12,18,6,cyan);star(12,18,white);break;
        case 'Chime':
          orb(11,7,5,red);orb(12,25,4,gold);o(12,16,8,9,gold[0]);
          o(11,16,7,8,gold[1]);r(5,13,12,8,gold[1]);r(7,11,3,6,gold[2]);
          plate(2,20,21,6,gold);r(25,18,3,5,white);r(24,25,5,2,red[1]);break;
        case 'Swarm':
          orb(6,11,5,cyan);orb(14,12,5,cyan);line(5,21,2,23,3,white);
          o(12,20,10,7,ink);o(12,19,9,6,gold[1]);
          for (const x of [7,12])r(x,14,2,11,ink);
          r(17,17,3,4,ink);r(17,17,1,1,white);r(21,21,6,2,white);break;
        case 'Spikes':
          plate(2,21,25,7,milk);
          for (const [x,y] of [[6,12],[13,6],[21,16]]) {
            for(let k=y;k<23;k++) {
              const w = Math.floor((k-y)*4/(23-y));r(x-w,k,2*w+1,1,tin[0]);r(x,k,w+1,1,tin[2]);
            }
            r(x-2,23,5,2,red[1]);
          }
          break;
        case 'Orbit':
          o(13,22,12,6,red[0]);o(13,21,12,5,red[1]);o(13,21,9,3,night[0]);
          for(const [x,y] of [[6,16],[12,12],[19,23]]) {
            line(x,y,x+1,y-6,3,red[1]);orb(x,y,5,red);o(x,y+1,2,3,gold[2]);
          }
          break;
        case 'Storm':
          for (const [x,y] of [[7,15],[10,10],[16,16]])orb(x,y,6,blue);
          b(4,13,16,6,blue[1]);r(6,9,6,3,cyan[2]);bolt(12,22);
          line(5,21,3,26,2,cyan[1]);line(22,21,20,26,2,cyan[1]);break;
        case 'Return':
          rod(6,7,4,24,8,red);rod(4,24,22,19,8,red);
          r(2,10,7,3,gold[1]);line(16,18,18,24,3,gold[1]);star(5,23);
          r(11,9,2,7,white);r(21,25,7,2,red[2]);break;
        case 'Ward':
          for(let y=0;y<22;y++) {
            const w = y<13 ? 10 : 22-y;
            r(12-w,7+y,2*w+1,1,blue[0]);r(14-w,8+y,2*w-3,1,blue[1]);
          }
          o(10,16,6,7,milk[2]);o(13,14,5,6,blue[1]);star(19,19);break;
        case 'Drum':
          plate(2,14,21,14,red);o(12,15,10,5,gold[1]);o(12,14,9,4,milk[2]);
          for (const x of [6,12,18])line(x,20,x+2,24,2,gold[1]);
          rod(4,6,13,14,4,milk);orb(4,6,4,gold);r(25,19,3,4,white);break;
        case 'Wing':
          for(let i=0;i<5;i++)rod(4+i,5+5*i,17+i*2,20+i,6,i%2 ? cyan : tin);
          orb(19,22,6,blue);star(19,22);break;
        case 'Tonic':
          plate(5,3,10,6,milk);plate(6,8,8,8,tin);orb(11,20,10,leaf);
          plus(11,19);orb(23,23,4,cyan);break;
        case 'Vial':
          rod(4,26,10,20,4,tin);rod(8,22,17,13,11,leaf);
          rod(12,11,20,19,5,tin);line(6,17,13,24,2,white);
          o(23,24,3,4,cyan[1]);r(22,19,2,4,cyan[2]);break;
        case 'Plate':
          plate(2,6,12,19,tin);plate(7,11,14,17,blue);
          for(const y of [17,22])line(10,y,18,y-2,3,cyan[2]);
          orb(23,22,5,leaf);r(20,21,7,2,white);r(23,19,2,7,white);break;
        case 'Magnet':
          plate(2,10,21,18,red);r(8,8,9,13,ink);r(9,8,7,12,night[0]);
          for (const x of [2,16])plate(x,8,7,8,tin);
          bolt(11,11);r(5,20,2,4,white);break;
        case 'Clip':
          plate(3,8,13,20,night);plate(5,4,9,7,gold);
          for (const y of [12,16,20]) r(6,y,7,2,tin[1]);
          plate(15,18,11,11,blue);r(18,20,5,3,white);r(18,24,5,2,white);break;
        case 'Pack':
          for(const [x,y] of [[3,8],[10,5],[17,13]]) {
            plate(x,y,7,13,gold);r(x+2,y,3,5,red[2]);
          }
          plate(2,16,24,13,milk);plate(8,18,11,8,red);r(12,19,3,5,gold[2]);break;
        case 'Coin':
          b(5,5,10,7,milk[1]);r(4,10,13,3,red[1]);o(11,20,10,8,milk[0]);o(10,19,9,7,milk[1]);
          coin(12,20);coin(22,23);break;
        case 'Fish':
          plate(3,12,20,16,milk);r(6,18,14,2,milk[0]);r(6,22,14,2,milk[0]);
          o(9,11,7,5,cyan[1]);o(6,10,2,2,ink);r(11,8,2,6,cyan[0]);
          rod(18,19,25,26,4,blue);rod(18,26,25,19,4,blue);break;
        case 'Tool':
          rod(6,6,13,18,7,tin);rod(13,6,8,18,6,tin);orb(10,17,4,gold);
          rod(8,19,4,26,6,red);rod(13,19,20,26,6,red);star(23,20);break;
        case 'Cell':
          plate(5,3,8,7,tin);plate(2,7,15,21,night);
          for (const y of [12,16,20,24]) r(5,y,9,2,leaf[1]);
          bolt(18,20);r(24,20,4,2,white);break;
        case 'Scout':
          for(let i=0;i<20;i++){
            const w = i<8 ? i : Math.floor((20-i)*.7);
            r(10-w,4+i,w*2+1,1,red[1]);r(10,4+i,w+1,1,gold[1]);
          }
          r(9,5,2,19,milk[2]);r(4,11,13,2,milk[2]);
          line(10,23,15,26,2,white);line(15,26,22,21,2,white);orb(23,20,4,red);break;
        case 'Burst':
          for (const [x,y] of [[3,14],[10,9],[17,17]]) {
            plate(x,y,8,12,red);r(x+2,y+3,4,6,gold[1]);r(x+3,y+4,2,4,gold[2]);
          }
          star(6,7);star(24,19,white);break;
        case 'Fang':
          for(let y=0;y<21;y++) {
            const w = 13-Math.floor(y*.6);
            r(3+Math.floor(y*.6),7+y,w,1,milk[0]);
            r(5+Math.floor(y*.6),7+y,w-2,1,milk[2]);
          }
          plate(2,5,14,8,red);r(5,7,8,2,gold[1]);
          o(21,24,4,4,red[1]);r(20,18,3,5,red[1]);r(20,22,2,2,white);break;
        case 'Needle':
          for(const [x,y] of [[3,17],[5,24],[11,28]]) {
            rod(x,y,x+10,y-11,4,tin);line(x,y,x+3,y-3,3,rose[1]);
          }
          star(24,23,cyan[2]);break;
      }
    }
    function sign(key) {
      b(15,1,16,16,ink);
      b(16,2,14,14,d);
      r(17,2,12,1,c);
      r(16,4,1,9,c);
      const rows = signs[key].split('/');
      for (let j=0;j<6;j++) for (let i=0;i<6;i++) {
        const pixel = rows[j][i];
        if (pixel!=='.') r(17+i*2,3+j*2,2,2,pixel==='w' ? white : c);
      }
    }
    if (item.effect) {
      gadget(item.effect);
      sign(item.trigger);
    } else switch (id.slice(2)) {
      // 跑酷。鞋跟、羽翼和动态线条给出运动方向。
      case 'Boot':
        r(2,14,9,3,gold[1]);r(5,10,7,2,white);r(3,20,9,2,red[1]);
        plate(10,5,13,19);plate(8,17,22,11);
        r(12,10,9,10,c);r(11,23,18,2,white);r(16,10,7,2,ink);r(16,14,7,2,ink);
        line(5,18,13,14,3,gold[1]);star(26,7);break;
      case 'Kite':
        line(17,17,12,25,2,white);line(12,25,22,28,2,white);
        for(let i=0;i<18;i++){
          const k=i<6?i*2+1:18-i;
          r(16-k,2+i,2*k+1,1,ink);r(17-k,2+i,k-1,1,c);r(17,2+i,k-1,1,red[1]);
        }
        r(8,8,17,2,h);r(15,4,2,12,white);b(7,21,5,6,gold[1]);b(14,21,5,6,gold[1]);break;
      case 'Hammer':
        rod(14,14,24,26,8,milk);plate(3,5,23,15);plate(2,4,7,17,plum);plate(21,4,7,17,plum);
        face(14,10,3);r(5,26,8,2,gold[1]);r(8,23,3,3,white);break;
      case 'Beads':
        for (let j=0;j<9;j++) {
          const a=j*Math.PI*2/9;
          orb(16+Math.round(Math.cos(a)*10),15+Math.round(Math.sin(a)*10),4,j%3?pal:gold);
        }
        star(16,15);break;
      case 'Skates':
        orb(9,25,4,gold);orb(23,25,4,gold);plate(4,14,25,9);plate(6,5,12,14);
        r(7,13,10,6,c);r(11,9,8,2,white);r(11,12,9,2,d);r(5,19,22,2,rose[1]);
        r(21,7,7,2,h);r(20,11,10,2,c);break;
      case 'Scarf':
        for(let i=0;i<11;i++)r(4+i,15+i,8,2,red[0]);
        plate(13,10,10,19,red);r(14,21,8,3,gold[1]);r(14,26,8,2,milk[2]);
        plate(3,4,26,12);r(7,8,19,3,d);r(6,9,18,2,h);orb(24,13,5,gold);break;
      case 'Rotor':
        rod(16,8,16,19,5,milk);plate(2,4,28,7,leaf);orb(16,7,5,gold);
        ears(16,12,9);plate(6,16,20,13);face(16,20);break;
      case 'Pillow':
        for(const x of [6,25])for(const y of [8,24])orb(x,y,4);
        plate(4,6,24,21);o(16,19,6,4,rose[1]);
        for(const x of [9,14,19,24])o(x,x===9||x===24?14:11,2,3,rose[2]);break;
      case 'Ribbon':
        for (const u of [8,23]) {
          rod(16,13,u,26,7,red);r(u-2,24,5,2,h);
        }
        orb(16,12,10);orb(16,12,7,gold);star(16,12);break;
      case 'Tail':
        for(const [x,y,k,p] of [[9,23,5,pal],[15,22,6,pal],[21,17,7,pal],[21,11,7,tin],[15,8,7,milk]])
          orb(x,y,k,p);
        line(15,19,18,24,3,d);line(19,14,25,15,3,d);star(5,12);break;

      case 'Case':
        plate(10,2,12,9,tin);r(13,5,6,4,ink);plate(2,8,28,20);
        for(const x of [6,22])plate(x,8,5,19,tin);
        plate(11,14,10,9,night);r(15,16,2,5,white);break;
      case 'Clutch':
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4;
          b(13+Math.round(Math.cos(a)*11),12+Math.round(Math.sin(a)*11),7,7,tin[1]);
        }
        orb(16,15,11);orb(16,15,7,night);bolt(16,15);break;
      case 'Pouch':
        for(const x of [10,19])plate(x,2,6,11,red);
        o(16,18,11,10,d);o(16,17,11,8,c);plate(7,7,18,6,milk);
        line(6,18,12,12,2,h);line(21,12,26,17,2,h);face(16,16);break;
      case 'Fan':
        orb(16,15,14,tin);o(16,15,11,11,night[0]);
        for(const [x,y] of [[10,10],[21,9],[22,20],[11,21]]) {
          o(x,y,4,4,c);r(x-2,y-2,4,2,h);line(x,y,16,15,4,c);
        }
        orb(16,15,4,red);break;
      case 'Gyro':
        rod(16,5,16,26,6,tin);o(16,17,11,7,d);o(16,14,11,6,c);o(16,13,7,3,h);
        r(12,12,9,2,red[1]);r(3,22,7,2,cyan[1]);r(24,9,6,2,cyan[1]);break;
      case 'Satchel':
        plate(4,9,24,14,milk);plate(7,4,18,23);b(11,8,10,15,ink);
        r(14,9,4,13,tin[1]);r(13,14,10,3,white);r(4,11,4,8,red[0]);break;
      case 'Shell':
        for(const [x,y] of [[6,11],[16,6],[24,13]]) {
          plate(x-4,y,9,16);r(x-3,y+3,7,8,red[1]);r(x-2,y+3,2,7,red[2]);r(x-3,y+11,7,2,ink);
        }
        star(7,5);star(25,6,rose[2]);break;
      case 'Clamp':
        plate(4,5,24,22,red);r(10,4,12,16,ink);r(11,4,10,13,night[1]);
        for(const x of [4,22])plate(x,3,6,9,tin);
        r(6,16,2,6,red[2]);bolt(16,13);break;
      case 'Spool':
        plate(8,6,16,19,night);
        for(const y of [8,12,16,20])line(8,y+1,24,y-1,3,c);
        plate(3,3,26,7,tin);plate(3,22,26,7,tin);bolt(15,15,cyan[2]);break;
      case 'Clip':
        plate(6,3,17,25,night);plate(9,1,12,7);plate(5,23,20,6,tin);
        for(const y of [10,14,18])r(10,y,9,2,tin[1]);
        orb(22,19,7,red);r(21,14,3,6,white);r(21,21,3,2,white);break;

      case 'Radar':
        for(const x of [10,22]){plate(x-4,1,8,16);r(x-1,4,3,8,pink);}
        plate(4,12,24,16);b(7,15,18,9,night[1]);o(16,20,3,3,leaf[1]);
        line(16,20,22,15,2,white);r(9,19,3,2,h);break;
      case 'Net':
        rod(9,21,4,27,6,milk);orb(18,12,11);o(18,12,8,8,night[1]);
        for(const x of [13,18,23]){r(x,6,1,13,h);r(11,x-6,15,1,h);}
        star(26,23,cyan[2]);break;
      case 'Saw':
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5,x=16+Math.round(Math.cos(a)*11),y=15+Math.round(Math.sin(a)*11);
          line(x,y,x+Math.round(Math.sin(a)*3),y-Math.round(Math.cos(a)*3),4,tin[2]);
        }
        orb(16,15,11,tin);orb(16,15,8);orb(16,15,4,night);break;
      case 'Owl':
        ears(16,2,12);o(16,17,12,11,d);o(16,19,8,8,milk[1]);
        for(const x of [10,22]){orb(x,13,7);orb(x,13,5,gold);o(x,13,2,3,ink);r(x-1,11,1,1,white);}
        line(14,18,16,21,3,gold[1]);line(16,21,18,18,3,gold[1]);break;
      case 'Lamp':
        plate(7,23,18,6,night);rod(15,11,15,23,6,tin);rod(7,16,20,10,13);
        orb(21,10,8,gold);o(21,10,5,5,white);r(4,15,4,5,h);r(24,21,5,2,c);break;
      case 'Trap':
        plate(3,21,26,7,tin);plate(3,5,26,6);
        for(const x of [5,11,17,23]){r(x,11,4,2,white);r(x+1,13,2,2,white);r(x,19,4,2,white);r(x+1,17,2,2,white);}
        orb(16,16,4,red);r(2,10,2,12,d);r(28,10,2,12,d);break;
      case 'Hush':
        orb(16,7,5);orb(16,25,4,rose);plate(7,8,18,14);plate(4,18,24,6,gold);
        line(5,27,27,5,5,ink);line(5,27,27,5,3,red[1]);break;
      case 'Flare':
        for (const x of [4,12,20,28])line(16,16,x,4+Math.abs(x-16)/2,2,gold[1]);
        plate(10,13,12,16,red);r(12,18,8,5,white);star(16,9);break;
      case 'Sand':
        plate(5,2,22,6,gold);plate(5,23,22,6,gold);
        for (let y=7;y<=23;y++){
          const k=1+Math.abs(y-15);
          r(16-k,y,k*2+1,1,d);r(17-k,y,k*2-1,1,h);
          if (y>8 && y<15 || y>18)r(18-k,y,k*2-3,1,gold[1]);
        }
        r(16,14,1,7,gold[1]);break;
      case 'Prism':
        for(let i=0;i<22;i++){
          const k=Math.floor(i*.55);
          r(16-k,4+i,2*k+1,1,d);r(16-k,4+i,k+1,1,c);
        }
        line(16,5,5,24,2,h);line(2,15,19,15,3,white);line(19,15,29,10,2,red[1]);
        line(19,15,30,15,2,gold[1]);line(19,15,29,20,2,cyan[1]);break;

      case 'Visor':
        plate(2,7,28,18);plate(4,10,24,11,night);
        for(const x of [8,21])line(x+3,12,x,17,3,h);
        r(13,19,6,4,c);r(5,23,6,2,d);r(22,23,5,2,d);break;
      case 'Vest':
        for(const x of [7,20])plate(x,2,6,12,tin);
        plate(4,10,24,18);r(14,11,4,16,d);
        for(const x of [6,18]){plate(x,15,8,10,tin);r(x+2,18,4,3,d);}
        r(12,11,8,3,gold[1]);break;
      case 'Fist':
        plate(8,18,16,11);plate(5,4,21,18,red);plate(3,12,9,10,red);
        for (const x of [12,18])r(x,6,2,5,red[0]);
        r(13,23,6,3,white);star(25,6);break;
      case 'Mirror':
        rod(18,18,26,26,7);orb(13,12,11,gold);orb(13,12,8,cyan);
        line(10,16,15,8,3,white);r(16,14,2,3,h);star(25,6,h);break;
      case 'Shellback':
        for(const x of [8,23])for(const y of [8,23])orb(x,y,5,leaf);
        orb(16,15,12);orb(16,15,8,leaf);
        for(const y of [10,17])r(11,y,11,2,leaf[0]);r(15,12,2,5,leaf[0]);break;
      case 'Whistle':
        orb(8,21,6,gold);orb(13,16,10);plate(16,8,14,11);
        r(13,12,9,5,c);r(22,10,4,3,ink);o(12,17,4,4,night[1]);r(10,14,3,2,h);star(25,25);break;
      case 'Tin':
        ears(16,1,12,tin);o(16,16,12,10,milk[1]);o(16,13,13,10,tin[1]);
        plate(2,12,28,6);r(7,18,18,6,milk[1]);face(16,19);r(12,7,8,3,tin[2]);break;
      case 'Spikes':
        for (const x of [6,16,26]){
          for(let i=0;i<8;i++){const u=i>>1;r(x-u,4+i,2*u+1,1,i<4?white:tin[1]);}
        }
        plate(2,11,28,15,night);for (const x of [8,16,24])orb(x,18,4);break;
      case 'Crab':
        for(const x of [6,26]){
          orb(x,9,5,red);r(x-1,4,2,5,ink);r(x-1,12,3,10,d);
          line(x,21,16,16,3,c);line(x,25,16,19,3,c);
        }
        plate(7,12,18,14,red);face(16,15);break;
      case 'Float':
        orb(16,15,13,red);r(12,3,9,24,white);r(4,11,25,9,white);orb(16,15,7,night);
        heart(16,15,rose);break;

      case 'Soda':
        plate(8,4,16,24);r(9,6,14,3,tin[2]);r(9,24,14,2,tin[1]);
        bolt(16,16);orb(26,8,3,cyan);orb(7,4,3,cyan);break;
      case 'Filter':
        plate(2,10,28,11,night);plate(7,6,18,18);plate(11,17,10,11,tin);
        for(const x of [6,26])orb(x,20,5,cyan);
        r(10,10,12,5,d);r(12,11,3,2,h);r(18,11,3,2,h);break;
      case 'Mug':
        plate(18,12,12,13,milk);r(22,15,5,7,ink);plate(4,10,20,19);
        r(6,11,16,3,milk[0]);face(14,17);
        for(const x of [9,16]){r(x,3,2,5,white);r(x+2,1,2,4,tin[1]);}break;
      case 'Donut':
        orb(16,16,13,milk);o(16,14,12,10,rose[1]);orb(16,15,5,night);
        for(const [x,y] of [[9,8],[17,6],[23,9],[7,15],[10,20],[19,21],[25,16]])
          line(x,y,x+1,y+1,2,x%2?gold[2]:h);
        break;
      case 'Tent':
        for(let y=0;y<20;y++){
          const k=Math.round(y*.64);
          r(16-k,7+y,2*k+1,1,d);r(16-k,7+y,k+1,1,c);
          if(y>10)r(16-((y-10)>>1),7+y,y-10,1,night[0]);
        }
        r(15,2,2,8,white);r(17,2,8,5,red[1]);r(2,26,28,2,milk[0]);break;
      case 'Dagger':
        rod(6,25,20,11,7,milk);rod(14,17,26,5,9,tin);line(14,16,26,4,2,white);
        rod(7,11,21,25,6);star(7,6);break;
      case 'Heart':
        for(const x of [10,22])orb(x,12,8,tin);
        for(let i=0;i<=11;i++)r(4+i,15+i,25-2*i,2,i<9?tin[1]:tin[0]);
        heart(16,15);r(4,13,6,2,white);r(22,13,6,2,white);break;
      case 'Box':
        plate(2,5,28,22,red);plate(4,7,15,16,milk);b(6,8,11,12,white);o(11,14,3,3,red[1]);
        for(const y of [10,17])orb(23,y,4,y===10?leaf:gold);
        r(6,24,19,2,red[2]);break;
      case 'Straw':
        rod(16,17,21,4,5,rose);rod(21,4,28,4,5,rose);plate(6,12,18,17);
        r(5,11,20,4,white);heart(15,21);orb(6,6,3,red);break;
      case 'Seal':
        orb(16,8,7);plate(10,10,12,11);plate(4,16,24,10,gold);
        r(7,26,18,3,red[1]);r(10,20,12,2,gold[0]);break;

      case 'Drill':
        plate(6,12,10,16,night);plate(2,6,18,14);plate(17,8,7,10,tin);
        for(let j=0;j<4;j++)line(23+j*2,9+j,22+j*2,16-j,2,j%2?tin[1]:white);
        r(6,11,7,3,ink);break;
      case 'Tape':
        plate(12,16,18,10);orb(13,14,11);orb(13,14,6,milk);o(13,14,3,3,ink);
        for(const x of [21,25])line(x,24,x+3,18,2,d);break;
      case 'Relay':
        for(const [x,y,p] of [[10,19,cyan],[22,11,gold]]){
          ears(x,y-10,8,p);plate(x-8,y-5,16,14,p);face(x,y-1,3);
        }
        r(23,24,6,2,c);r(26,21,2,6,c);break;
      case 'Battery':
        for(const [x,p] of [[3,leaf],[16,pal]]){
          r(x+3,3,6,5,tin[1]);plate(x,6,13,22,p);r(x+2,20,9,4,p[0]);
        }
        bolt(16,14,white);break;
      case 'Caltrop':
        for(const [x,y] of [[16,11],[8,22],[24,22]]){
          for(const i of [-1,1])line(x,y,x+5*i,y+5,3,tin[1]);
          line(x,y,x,y-7,3,cyan[2]);orb(x,y,4,blue);
        }
        star(5,7,h);break;
      case 'Horn':
        rod(13,17,11,26,6,night);plate(2,10,13,10,red);
        for(let i=0;i<13;i++){const k=4+(i>>1);r(10+i,15-k,1,k*2+1,i>8?red[1]:white);}
        plate(21,4,5,23);r(27,13,4,3,h);r(26,6,3,2,h);r(26,21,3,2,h);break;
      case 'Beacon':
        orb(16,12,10,red);r(7,12,19,9,red[1]);plus(16,13);plate(3,21,26,7,tin);
        r(1,7,4,2,c);r(27,7,4,2,c);break;
      case 'Plug':
        for(const x of [10,21])rod(x,4,x,12,5,tin);
        rod(16,18,16,27,5,night);plate(7,10,18,14);plate(5,9,22,6,blue);face(16,16);break;
      case 'Alarm':
        for(const x of [7,25]){rod(16,16,x,26,5,tin);orb(x,7,5,red);}
        orb(16,16,11);o(16,16,8,8,white);line(16,16,16,10,3,ink);line(16,16,21,19,3,ink);break;
      case 'Gauge':
        plate(10,18,12,11,tin);orb(16,14,12,night);o(16,14,9,9,h);
        for(const [x,y] of [[9,13],[11,9],[16,7],[21,9],[23,13]])r(x-1,y,3,3,d);
        line(16,17,22,10,3,red[1]);orb(16,17,3,night);break;

      case 'Hook':
        orb(19,6,5,gold);rod(19,11,19,22,6,tin);rod(19,22,12,26,6,tin);
        rod(12,26,6,20,6,tin);line(6,20,8,12,4,white);r(16,10,8,5,c);star(25,15);break;
      case 'Dart':
        rod(5,26,25,6,6,tin);r(16,4,12,4,c);r(24,4,4,12,c);
        r(4,15,4,12,c);r(4,23,12,4,c);line(9,23,23,9,2,white);star(7,6);break;
      case 'Fang':
        for(let j=0;j<9;j++){
          const t=j*Math.PI/8;
          orb(16+Math.round(Math.cos(t)*11),6+Math.round(Math.sin(t)*10),3,j%2?gold:pal);
        }
        for(let i=0;i<12;i++)r(11+(i>>1),17+i,11-2*(i>>1),1,i<8?white:milk[1]);
        break;
      case 'Drum':
        plate(4,9,24,18);o(16,10,12,5,gold[1]);o(16,9,10,4,white);
        for(const x of [6,14,22])line(x,16,x+3,24,2,h);
        for (const x of [4,28]){line(x,3,16,10,2,milk[0]);orb(x,4,3,gold);}break;
      case 'Dice':
        plate(5,4,23,24);b(7,6,18,17,white);
        for(const x of [11,21])for(const y of [10,19])o(x,y,2,2,ink);
        o(16,14,3,3,c);star(26,6);break;
      case 'Anvil':
        plate(9,12,14,13,night);plate(5,21,22,7,tin);plate(9,6,20,12,tin);
        for(let j=0;j<8;j++)r(2+j,7+j,9-j,2,tin[1]);
        r(12,10,15,2,night[1]);star(8,6);break;
      case 'Pin':
        rod(16,9,7,26,5,tin);orb(17,13,11,gold);orb(17,13,8);star(17,12,white);r(21,23,6,2,h);break;
      case 'Mask':
        ears(16,2,13,pal);o(16,16,13,10,c);o(16,20,10,6,milk[2]);
        for(const i of [-1,1]){line(16+4*i,18,16+9*i,14,3,ink);line(16+4*i,12,16+7*i,9,2,white);}
        b(13,21,6,4,ink);break;
      case 'Bola':
        for(const [x,y] of [[7,21],[24,22],[17,8]]){
          line(x,y,16,16,3,milk[1]);orb(x,y,6,tin);r(x-4,y+1,9,2,c);
        }
        orb(16,16,3,gold);break;
      case 'Dynamite':
        line(15,12,15,4,3,milk[0]);line(15,4,24,4,3,milk[1]);star(25,5);
        for(const x of [5,13,21])plate(x,9,8,19);
        plate(4,14,25,9,night);r(10,17,13,2,gold[1]);r(15,16,3,5,white);break;

      case 'Pig':
        ears(16,5,12,rose);o(16,17,13,10,rose[1]);coin(16,7);r(10,11,13,2,ink);
        for (const x of [9,23]){r(x-1,15,3,4,ink);r(x-1,24,4,4,rose[0]);}
        b(10,18,12,6,rose[2]);r(13,20,2,3,rose[0]);r(18,20,2,3,rose[0]);break;
      case 'Wallet':
        plate(4,7,24,19);plate(7,5,18,8,leaf);plate(3,11,25,17,milk);plate(17,15,13,9,red);
        r(21,18,4,3,gold[2]);r(7,16,5,7,d);break;
      case 'Train':
        plate(4,5,13,18,red);plate(13,13,15,11,leaf);plate(2,3,16,6,red);
        r(7,9,7,7,cyan[2]);plate(20,6,6,9,night);r(4,20,26,4,gold[1]);
        for(const x of [9,23])orb(x,24,5,night);break;
      case 'Parcel':
        for(const x of [11,21])orb(x,8,5,red);
        plate(4,13,24,15);plate(2,9,28,8,gold);r(14,9,5,18,red[1]);r(14,11,2,14,red[2]);break;
      case 'Tag':
        orb(16,5,4,tin);plate(6,7,20,22,night);ears(16,10,8,milk);
        plate(9,14,14,11);face(16,17,3);r(12,26,8,2,gold[1]);break;
      case 'Lottery':
        orb(16,12,11,cyan);o(16,12,8,8,cyan[2]);
        for(const [x,y,p] of [[11,14,blue],[17,15,gold],[21,11,leaf],[14,9,rose]])orb(x,y,3,p);
        plate(5,18,22,11,red);plate(10,22,12,6,night);r(14,20,5,2,white);break;
      case 'Clock':
        plate(11,1,10,6,tin);orb(16,16,12,blue);o(16,16,9,9,white);
        line(16,16,10,13,3,ink);r(15,9,3,9,ink);line(7,24,15,26,3,leaf[1]);r(5,20,3,6,leaf[1]);break;
      case 'Icebox':
        plate(4,10,24,18,blue);plate(2,6,28,8,cyan);plate(9,2,14,6,tin);
        plus(16,20);r(7,16,2,7,h);r(24,16,2,7,h);break;
      case 'Rod':
        rod(5,26,14,8,5,leaf);rod(14,8,24,5,5,leaf);r(24,6,2,16,white);
        orb(10,20,5,gold);o(23,23,5,4,red[1]);r(19,22,9,2,white);break;
      case 'Radio':
        rod(8,11,17,3,4,tin);plate(3,9,26,19,leaf);plate(6,13,13,11,night);
        for(const y of [15,18,21])r(8,y,9,1,tin[1]);
        orb(23,15,4,gold);r(21,21,5,3,white);star(25,5);break;

      case 'Coal':
        plate(5,8,22,19,night);plate(3,5,26,7,tin);plate(8,12,16,13,red);
        r(10,16,12,7,ink);r(12,18,8,5,gold[1]);r(16,15,3,8,red[2]);r(8,2,5,5,tin[1]);break;
      case 'Vial':
        bottle(blue);o(16,21,8,6,cyan[1]);plus(16,20);
        orb(25,9,4,leaf);r(4,4,4,4,cyan[2]);break;
      case 'Pick':
        rod(6,26,21,10,7,milk);rod(7,5,23,10,6,cyan);rod(23,10,27,20,6,cyan);
        orb(19,9,4,tin);star(20,24,cyan[2]);break;
      case 'Snowman':
        orb(16,21,8,tin);o(16,21,7,6,white);orb(16,11,8,cyan);
        o(16,11,7,6,white);plate(8,15,16,5,red);face(16,9,3);r(15,22,3,3,ink);
        r(6,4,20,3,blue[0]);r(11,1,11,4,blue[1]);break;
      case 'Key':
        rod(5,25,20,10,7,gold);orb(21,10,9);orb(21,10,5,night);
        line(6,24,11,28,3,gold[1]);line(11,19,16,23,3,gold[1]);star(6,6);break;
      case 'Bell':
        r(15,1,2,26,red[1]);o(16,14,10,10,c);r(6,14,21,5,c);plate(4,17,25,6,plum);
        face(16,9);b(12,23,8,6,gold[1]);star(25,6);break;
      case 'Crown':
        for(let j=0;j<13;j++){
          const w=j>>1;
          r(16-w,5+j,2*w+1,1,c);r(5,8+j,w+2,1,c);r(26-w,8+j,w+2,1,c);
        }
        r(7,15,18,5,c);plate(5,19,22,8,gold);star(16,14);
        for(const x of [5,16,27])orb(x,x===16?5:8,3,gold);break;
      case 'Comet':
        for (const [x,y,p] of [[29,10,red],[26,4,gold],[19,3,rose]])line(x,y,12,19,5,p[1]);
        orb(12,19,10);star(12,19);star(5,6,cyan[2]);break;
      case 'Cheese':
        for(let i=0;i<11;i++)r(5,6+i,3+2*i,1,gold[2]);
        plate(4,15,25,12,gold);o(10,20,3,3,milk[0]);o(17,24,2,2,d);o(23,20,3,2,milk[0]);
        o(10,12,3,2,gold[1]);r(22,7,5,4,white);break;
      case 'Baton':
        rod(6,26,23,9,6,plum);orb(22,10,8,gold);star(22,10);
        for (const [x,y] of [[7,8],[23,23]]){o(x,y,3,2,c);r(x+2,y-6,2,6,c);r(x+2,y-6,4,2,h);}break;
      default: return null;
    }
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const ctx = cv.getContext('2d');
    for (let i = 0; i < px.length; i++) {
      const x = i%32, y = i>>5;
      if (px[i]) ctx.fillStyle = px[i];
      else if ((x && px[i-1]) || (x<31 && px[i+1]) || px[i-32] || px[i+32] || px[i-64]) ctx.fillStyle = ink;
      else continue;
      ctx.fillRect(x,y,1,1);
    }
    cache[id] = cv;
    return cv;
  }
  window.GadgetArt = {icon};
}());
