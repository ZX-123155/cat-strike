// 原创 32px 徽章与 48px 工程单位。离散朝向和炮口帧只绘制一次。
(function(){
  'use strict';
  const cache=Object.create(null);
  const ink='#0a1636',steel='#425375',light='#a8c6e2',white='#fffde9',night='#172c52',
    gold='#ffcb31',cream='#ffef90',red='#ef4052',orange='#fb8421',rust='#af372e',
    aqua='#24d4ec',ice='#b4fffa',blue='#1265b9',mint='#2eeaa0',jade='#11836f',
    grape='#734ad8',purple='#d594ff',lime='#acea49';
  const palettes={gun:[blue,aqua,ice],medic:[jade,mint,ice],gas:['#4d881f',lime,'#f7ffa7'],
    flame:[rust,orange,cream],orbiter:[grape,purple,'#ffe3ff']};
  function sheet(n){
    const cv=document.createElement('canvas');cv.width=cv.height=n;
    const c=cv.getContext('2d');
    function r(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
    function b(x,y,w,h,color,k=2){
      r(x+k,y,w-2*k,h,color);r(x,y+k,w,h-2*k,color);
      if(k>2)r(x+1,y+1,w-2,h-2,color);
    }
    function plate(x,y,w,h,m,g,d=night){
      b(x,y,w,h,ink,3);b(x+2,y+2,w-4,h-4,d);b(x+2,y+2,w-4,h-7,m);
      r(x+4,y+2,w-8,2,g);
    }
    function line(x,y,X,Y,n,color){
      const steps=Math.max(1,Math.round(Math.max(Math.abs(X-x),Math.abs(Y-y))));
      for(let j=0;j<=steps;j++)r(x+(X-x)*j/steps-(n>>1),y+(Y-y)*j/steps-(n>>1),n,n,color);
    }
    function plus(x,y,w,col){
      r(x-w,y-1,w*2+1,3,col);r(x-1,y-w,3,w*2+1,col);
    }
    function ring(x,y,n,color,thick=2) {
      for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++) {
        const d=i*i+j*j;
        if(d<=(n+.45)**2&&d>=(n-thick+.45)**2)r(x+i,y+j,1,1,color);
      }
    }
    function circle(x,y,n,c){ring(x,y,n,c,n+1);r(x,y,1,1,c);}
    function star(x,y,n,col) {plus(x,y,n,col);r(x-2,y-2,5,5,col);r(x-1,y-1,3,3,white);}
    return {cv,r,b,plate,line,plus,ring,circle,star};
  }
  function badge(id,d){
    const {r,b,plate,line,plus,ring,circle,star}=d;
    switch(id){
      case 'ambush':
      case 'hunt':
      case 'core':{
        const c=id==='hunt'?orange:id==='ambush'?aqua:purple;
        circle(15,16,12,ink);circle(15,16,10,steel);circle(15,16,8,night);
        ring(15,16,10,c);r(10,8,4,2,white);r(8,10,2,3,white);
        if(id==='core'){
          b(8,12,15,9,gold);b(10,11,11,11,cream);r(14,11,3,11,ink);r(14,12,2,2,white);
          star(25,6,4,cream);
        } else {
          plus(15,16,15,ink);r(14,2,3,9,c);r(14,22,3,9,c);r(1,15,9,3,c);r(21,15,9,3,c);
          b(13,14,5,5,red,1);
          if(id==='hunt'){line(14,17,26,5,6,ink);line(14,17,26,5,3,gold);r(20,3,9,3,gold);r(26,3,3,9,gold);}
        }
        break;
      }
      case 'triple':
        for(let i=0;i<3;i++){
          const x=2+i*9,y=9-i*3;
          b(x,y,9,20,ink);r(x+2,y+2,5,5,red);r(x+2,y+7,5,10,gold);
          r(x+2,y+8,2,7,white);r(x+2,y+15,5,2,orange);r(x,y+18,9,2,ink);
        }
        break;
      case 'skate':
        r(2,13,11,2,blue);r(5,17,9,2,aqua);r(1,21,7,2,blue);
        b(10,6,12,18,ink);b(6,16,24,12,ink);r(10,14,14,9,aqua);r(12,8,8,10,blue);
        r(12,9,8,3,ice);r(8,22,20,3,white);r(20,17,7,5,blue);r(11,19,6,3,blue);
        line(12,22,19,16,3,gold);r(17,12,6,2,white);star(26,7,4,cream);
        break;
      case 'refit':
      case 'recycle':
        plate(7,5,15,22,id==='refit'?steel:jade,light);
        for(let y=11;y<23;y+=4)r(11,y,7,2,ink);
        r(8,4,13,4,ink);r(10,3,9,3,gold);
        line(25,23,25,8,6,ink);line(25,23,25,8,3,mint);
        line(20,13,25,8,3,mint);line(29,12,25,8,3,mint);
        if(id==='recycle'){r(10,26,15,3,mint);r(24,21,3,6,mint);r(9,24,3,7,mint);r(7,26,4,3,mint);}
        else star(6,22,5,cream);
        break;
      case 'rescue':
      case 'guard':
      case 'shell':
        b(4,4,24,19,ink,3);b(8,17,16,10,ink);b(12,21,8,9,ink);
        b(6,6,20,14,id==='rescue'?red:blue);b(10,16,12,9,id==='rescue'?rust:aqua);
        r(14,19,4,8,id==='rescue'?red:blue);r(8,6,16,2,ice);
        if(id==='rescue')plus(15,15,6,white);
        if(id==='guard'){r(9,12,14,4,cream);r(14,10,4,12,gold);}
        if(id==='shell'){b(12,14,8,6,cream,1);for(const x of [9,14,19])r(x,x===14?9:11,3,3,gold);}
        break;
      case 'bounce':
        for(const [n,col] of [[7,ink],[4,gold]]){
          line(5,7,14,23,n,col);line(14,23,25,6,n,col);
          line(17,6,25,6,n,col);line(25,6,26,14,n,col);
        }
        r(6,26,17,3,blue);star(14,22,4,white);
        break;
      case 'ice':
        for(let i=0;i<3;i++){
          const x=1+8*i,y=11-i*4;
          line(x+1,y+13,x+8,y,6,ink);line(x+1,y+12,x+8,y,4,blue);
          line(x+2,y+9,x+8,y,2,ice);
        }
        star(23,23,6,aqua);star(6,5,3,white);break;
      case 'fish':
        b(3,8,21,16,ink,4);b(5,10,17,12,orange);r(6,15,16,5,cream);
        b(22,9,8,15,ink);r(25,12,3,8,red);r(22,14,5,4,red);
        r(12,6,6,4,rust);r(11,22,6,4,rust);r(8,13,3,3,ink);r(16,10,2,11,white);
        plus(25,5,4,jade);break;
      default:return false;
    }
    return true;
  }
  function toolBadge(id,d){
    const {r,b,plate,line,plus,ring,circle,star}=d;
    const base=id.replace(/Kit$/,'');
    if(id.endsWith('Kit')&&palettes[base]){
      const [shade,color,hl]=palettes[base];
      line(5,26,20,11,9,ink);line(5,26,20,11,5,steel);line(5,24,20,9,2,light);
      b(12,2,13,15,ink);b(14,7,16,13,ink);b(14,4,9,12,light);
      r(18,12,10,6,light);r(14,10,9,7,light);r(19,2,7,7,ink);
      r(22,3,5,6,ink);r(7,18,6,5,shade);b(3,24,5,5,color,1);
      b(16,16,15,15,ink);b(18,18,11,11,shade);b(18,18,11,9,color);
      if(base==='medic')plus(23,23,4,white);
      if(base==='gun'){r(21,19,5,8,night);r(22,20,3,4,gold);r(21,25,5,2,gold);}
      if(base==='flame'){b(20,21,7,6,red);r(22,17,3,7,red);r(22,22,3,5,hl);}
      if(base==='gas'){ring(23,23,4,night,2);r(21,21,4,4,hl);}
      return true;
    }
    switch(id){
      case 'luck':
      case 'bell':
        b(12,2,8,10,ink);b(14,4,4,6,orange,1);b(11,23,10,8,ink);
        b(13,23,6,5,id==='luck'?red:aqua);b(6,7,20,17,ink,4);b(8,9,16,14,gold,3);
        r(10,11,3,7,white);r(21,12,3,9,orange);plate(3,18,26,9,gold,cream,rust);
        if(id==='luck')star(23,8,6,mint);
        break;
      case 'fuse':
      case 'mine':
        if(id==='fuse'){
          line(16,14,16,5,5,ink);line(16,5,24,5,4,rust);star(25,5,5,gold);
          circle(13,19,11,ink);circle(13,19,9,steel);circle(14,21,7,night);
          r(7,13,5,3,ice);plus(15,20,4,red);
        }else{
          plate(2,16,28,13,steel,light);b(6,11,20,11,ink);b(8,13,16,7,red);
          r(11,13,10,2,cream);r(13,17,6,3,gold);
          for(const x of [7,15,23])r(x,4,3,5,orange);
        }
        break;
      case 'gear':
      case 'engineering':
      case 'pulse': {
        const col=id==='gear'?gold:id==='pulse'?purple:aqua;
        if(id!=='pulse')for(let i=0;i<8;i++){
          const t=i*Math.PI/4,x=15+Math.cos(t)*11,y=15+Math.sin(t)*11;
          b(x-4,y-4,9,9,ink,1);r(x-2,y-2,5,5,col);
        }
        circle(15,15,12,ink);ring(15,15,10,col,4);ring(15,15,6,night,2);
        if(id==='pulse'){ring(15,15,14,grape);plus(15,15,5,cream);}
        if(id==='engineering'){line(15,15,25,26,7,ink);line(16,15,25,26,4,light);r(13,13,6,5,white);}
        if(id==='gear')circle(15,15,4,orange);
        break;
      }
      case 'battery':
        r(12,2,9,4,ink);plate(6,5,21,25,steel,light);r(9,10,15,15,jade);r(10,10,13,7,mint);
        line(18,10,13,17,4,cream);line(18,17,14,24,4,gold);r(13,15,7,4,cream);break;
      case 'soup':
        for(const x of [9,16,23]){r(x,3,2,6,blue);r(x-2,7,3,4,aqua);}
        b(4,12,24,15,ink,3);b(7,20,18,10,ink);b(6,14,20,11,red);r(9,23,14,3,rust);
        b(2,11,28,7,ink);r(5,13,22,3,gold);r(11,18,9,4,cream);break;
      case 'arc':
        line(4,15,11,15,5,ink);b(2,11,8,10,blue);b(5,13,5,6,aqua);
        r(9,14,17,4,night);for(const x of [12,18,24])line(x,11,x-4,21,3,steel);
        line(16,4,13,13,3,gold);line(19,13,13,23,3,orange);r(13,12,7,3,gold);star(24,8,4,cream);
        break;
      case 'base':
      case 'last':
        plate(2,2,27,29,cream,white,rust);r(5,8,21,16,rust);
        r(7,9,4,4,ink);r(19,9,4,4,ink);b(7,11,16,11,night);
        r(9,14,4,3,gold);r(17,14,4,3,gold);r(11,20,8,2,orange);
        r(9,25,12,2,rust);if(id==='last')star(24,23,6,red);break;
      case 'rush':
        circle(15,17,13,ink);circle(15,17,10,blue);circle(15,17,8,ice);
        r(12,1,7,5,ink);r(11,2,9,2,light);line(15,11,15,17,3,ink);line(15,17,20,20,3,rust);
        line(25,8,20,14,3,gold);r(3,22,10,3,orange);break;
      case 'duel':
        for(const side of [0,1]){
          const x=side?6:25,y=side?25:6;
          line(x,6,y,25,7,ink);line(x,6,y,25,4,side?gold:aqua);
          line(y,19,y+(side?-7:7),26,4,rust);
        }
        star(15,15,4,white);break;
      default:return false;
    }
    return true;
  }
  // 旋转炮管按八个角度绘制。背向观察者时先画炮管，正向时再压在机身前面。
  function turret(kind,tier=1,dir=0,firing=false) {
    const id=kind+'Tower'+tier+'-'+dir+(firing?'*':'');
    if(cache[id])return cache[id];
    const {cv,r,b,plate,line,plus,star,circle}=sheet(48);
    const [dark,body,gloss]=palettes[kind];
    const fly=kind==='orbiter',eta=dir*Math.PI/4;
    const x=23,y=fly?22:24-tier*2;
    const dx=Math.cos(eta),dy=Math.sin(eta)*.6;
    function barrel() {
      const count=kind==='gun'?tier:1;
      for(let i=0;i<count;i++){
        const offset=(i-(count-1)/2)*(count===3?5:7);
        const u=x-dy*offset,v=y+dx*offset;
        const X=u+dx*18,Y=v+dy*18;
        const w=kind==='flame'||kind==='gas'?10:7;
        line(u,v,X,Y,w,ink);line(u,v,X,Y,w-3,steel);line(u,v-1,X,Y-1,2,light);
        b(X-4,Y-4,9,9,ink,1);b(X-3,Y-3,7,7,dark,1);r(X-2,Y-2,5,3,gloss);
        if(firing)star(X+2*dx,Y+2*dy,5,kind==='gas'?lime:gold);
      }
    }
    if(fly){
      for(const u of [4,31]){
        b(u+2,30,9,9,blue);r(u+4,33,5,firing?10:7,aqua);r(u+5,31,3,6,ice);
        plate(u,16,14,17,body,gloss,dark);r(u-2,17,18,3,ink);r(u+1,22,12,3,white);
      }
    }else{
      b(3,36,42,10,ink);r(8,41,31,2,steel);
      plate(6,30,36,13,steel,light);plate(10,28,28,10,dark,body);
      for(const u of [4,35]){b(u,34,9,10,ink);r(u+2,35,5,6,light);r(u+2,38,5,3,dark);}
      r(14,36,20,5,ink);
      for(let i=0;i<tier;i++)r(23-(tier-1)*3+6*i,37,4,3,gloss);
      if(tier>=2)for(const u of [5,35])plate(u,y-7,9,21,body,gloss,dark);
      if(tier>=3){r(9,3,4,17,ink);r(10,4,2,9,gold);b(7,1,8,6,ink,1);r(9,2,4,3,gold);}
    }
    if(dy<-.1&&kind!=='medic')barrel();
    for(const u of [12,29]){
      b(u,y-14,8,10,ink,1);r(u+2,y-11,4,6,fly?purple:body);
    }
    plate(10,y-10,28,22,body,gloss,dark);
    if(tier===3)r(14,y-7,20,3,gold);
    b(12,y-4,24,12,ink);r(14,y-3,20,2,steel);
    if(kind==='medic'){
      b(16,y-6,16,15,white);plus(24,y+1,5,red);
      if(firing)star(34,8,5,mint);
    }else {
      const gaze=Math.round(dx*2);
      for(const u of [17,26]){r(u+gaze,y,4,5,gloss);r(u+gaze,y,4,2,white);}
      r(22,y+5,4,2,body);
      if(kind==='gas')for(const u of [10,32]){b(u,y+4,6,7,ink,1);r(u+1,y+5,4,5,lime);}
      if(dy>=-.1)barrel();
    }
    if(fly)r(21,y-9,6,4,cream);
    return cache[id]=cv;
  }
  // 新的射击能力和道具使用相同的外轮廓，但内芯、边缘高光各自绘制。
  function extraBadge(id,d){
    const {r,b,plate,line,plus,ring,circle,star}=d;
    const ray=(x,y,X,Y,color)=>{line(x,y,X,Y,7,ink);line(x,y,X,Y,3,color);};
    const gem=(x,y,c)=>{
      b(x-4,y-6,9,13,ink);b(x-6,y-4,13,9,ink);b(x-4,y-4,9,9,c);
      r(x-1,y-4,3,9,white);r(x-4,y-1,9,3,cream);
    };
    switch(id){
      case 'pinpoint':
        b(2,9,28,14,ink,4);b(7,6,18,19,ink,3);b(6,11,20,10,white);
        circle(16,15,8,ink);circle(16,15,6,gold);r(15,10,3,11,night);r(17,11,3,3,white);
        line(3,5,12,9,4,ink);line(28,5,20,9,4,ink);star(24,23,5,orange);
        break;
      case 'tail':
        plate(4,3,18,26,steel,light);
        for(let i=0;i<3;i++)r(8,8+i*5,10,3,ink);
        plate(8,19,21,9,gold,cream,rust);r(23,20,3,6,red);star(23,9,5,gold);
        break;
      case 'focus':
        for(const x of [11,20]){
          const y=x===11?19:12;
          circle(x,y,10,ink);circle(x,y,8,red);circle(x,y,6,white);circle(x,y,4,red);circle(x,y,2,cream);
        }
        ray(18,13,27,4,aqua);break;
      case 'reprisal':
        b(2,4,11,14,ink);b(6,10,22,11,ink);b(19,3,11,14,ink);
        for(let i=0;i<6;i++)r(5+i*2,17+i*2,22-i*4,3,ink);
        b(4,7,9,10,red);b(19,6,9,11,red);r(8,14,17,4,red);r(11,17,10,5,red);r(14,20,5,5,red);
        line(7,17,13,9,4,gold);line(13,9,16,14,4,gold);line(16,14,24,5,4,cream);
        break;
      case 'scope':
        line(3,24,26,8,12,ink);line(3,24,26,8,7,steel);line(6,21,22,10,3,light);
        circle(22,10,9,ink);circle(22,10,7,blue);circle(21,9,5,aqua);plus(21,9,4,white);
        b(1,18,11,12,ink);r(3,20,7,4,gold);break;
      case 'leap':
        b(1,21,30,8,ink);r(3,23,26,3,aqua);r(7,27,18,2,blue);
        ray(8,13,16,5,mint);ray(16,5,24,13,mint);ray(16,6,16,21,mint);
        r(14,9,5,10,white);r(13,19,7,2,mint);break;
      case 'pierce':
        plate(4,4,8,24,blue,light);plate(19,3,8,24,blue,light);
        ray(3,22,28,9,gold);r(23,5,8,8,ink);r(24,7,5,4,cream);
        r(3,17,5,2,white);r(8,24,5,2,white);break;
      case 'shatter':
        plate(3,4,26,17,aqua,white,blue);b(7,17,18,8,ink);b(11,22,10,7,ink);
        r(8,17,16,5,blue);r(13,21,6,5,blue);
        line(20,1,12,13,6,ink);line(12,13,18,16,6,ink);line(18,16,10,29,6,ink);
        line(20,1,12,13,2,orange);line(12,13,18,16,2,gold);line(18,16,10,29,2,orange);break;
      case 'acid':
        plate(10,1,13,9,steel,white);b(9,7,14,13,ink);b(4,12,24,18,ink,4);
        r(12,8,8,7,mint);b(7,14,18,13,jade);b(7,17,18,10,lime);
        r(10,13,3,8,white);circle(19,22,3,jade);circle(24,12,3,lime);circle(27,6,2,jade);break;
      case 'cleanse':
        circle(15,17,12,ink);circle(15,17,10,jade);circle(15,16,8,mint);
        plus(15,16,6,white);star(24,7,5,cream);star(5,25,3,ice);break;
      case 'mend':
        ray(5,26,20,11,light);b(12,2,17,17,ink,4);b(14,4,13,13,steel);
        r(19,2,9,7,ink);b(15,17,16,13,jade);plus(23,23,5,white);star(8,9,4,gold);break;
      case 'scatter':
        for(const [x,y] of [[8,22],[22,23],[17,9]]){line(15,16,x,y,5,grape);gem(x,y,purple);}
        break;
      case 'aegis':
        for(let i=0;i<7;i++){r(2+2*i,5+3*i,28-4*i,7,ink);if(i<6)r(5+2*i,7+3*i,22-4*i,4,blue);}
        b(5,6,22,12,aqua);r(8,8,16,3,ice);r(12,11,8,10,aqua);r(14,14,4,10,ice);
        star(23,7,5,cream);break;
      case 'serum':
        line(3,29,16,15,3,steel);line(10,20,21,9,13,ink);line(10,20,21,9,9,ice);
        line(11,19,16,14,7,mint);ray(17,4,27,14,blue);ray(24,2,30,8,red);plus(7,7,4,red);break;
      case 'repair':
        for(const x of [2,18]){plate(x,3,12,14,aqua,white);r(x+3,9,4,4,ice);}
        b(4,12,24,17,ink,4);b(6,14,20,13,gold);r(8,15,3,10,orange);r(21,15,3,10,orange);
        b(10,14,12,13,white);plus(16,20,4,red);r(14,27,4,4,ink);break;
      case 'harpoon':
        ray(4,10,9,22,gold);ray(9,22,22,27,gold);ray(3,27,25,5,light);
        r(19,2,11,5,ink);r(25,2,5,11,ink);r(20,4,8,2,red);r(26,5,2,7,red);
        line(9,22,20,11,2,cream);break;
      default:return false;
    }
    return true;
  }
  function icon(id) {
    if(cache[id])return cache[id];
    if((id.startsWith('paw')||id.startsWith('cap')&&id!=='capacity')&&window.TalentArt)return window.TalentArt.icon(id);
    if(id.startsWith('gd')&&window.GadgetArt)return window.GadgetArt.icon(id);
    if(id.startsWith('evo:')&&window.EvoArt){
      const [,base,route='0',stage='3']=id.split(':');
      return window.EvoArt.icon(base,Number(route),Number(stage));
    }
    if(id==='orbiter')return turret('orbiter');
    const tower=/^(gun|flame|medic|gas)Tower([123])$/.exec(id);
    if(tower)return turret(tower[1],Number(tower[2]));
    const d=sheet(32);
    return badge(id,d)||toolBadge(id,d)||extraBadge(id,d) ? (cache[id]=d.cv) : null;
  }
  window.RogueArt={icon,turret};
}());
