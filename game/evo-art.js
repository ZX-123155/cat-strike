// 生存进化武器。图标是独立的侧视原画，枪身沿枪口到机匣的轴线投影。
// 只读基础武器编号及动作参数，不接触战斗状态和随机序列。
(function () {
  'use strict';
  const ink='#131b36',dark='#1f2d51',navy='#314c78',steel='#587aa2',sky='#99bddd',
    ice='#cfeaf4',white='#fffceb',gold='#ffca38',sun='#fff686',orange='#ff9330',
    rust='#c55426',brown='#81373d',rose='#a52b4d',red='#ff4d42',pink='#ff8760',
    violet='#8052cb',plum='#52307e',lilac='#c193ff',pearl='#f4d6ff',
    aqua='#55edf8',frost='#ccffff',blue='#2f76d0',azure='#47bcff',
    jade='#166358',green='#38bb73',lime='#a7f545',mint='#efffa2';
  const round=Math.round, clamp=n=>Math.min(1,Math.max(0,n||0));
  const icons=Object.create(null),layers=Object.create(null);

  // 整数扫描线保持所有轮廓不透明。镜像只使用整数平移与翻转。
  function sheet(w,h) {
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h||w;
    const ctx=canvas.getContext('2d');
    function r(c,x,y,w=1,h=1) {
      if(w<=0||h<=0) return;
      ctx.fillStyle=c;
      ctx.fillRect(round(x),round(y),round(w),round(h));
    }
    function b(c,x,y,w,h,k=1) {
      r(c,x,y+k,w,h-2*k);
      for(let i=0;i<k;i++){
        const cut=k-i;
        r(c,x+cut,y+i,w-2*cut);r(c,x+cut,y+h-i-1,w-2*cut);
      }
    }
    function l(c,x,y,u,v,t=1) {
      const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))));
      for(let i=0;i<=n;i++)r(c,x+(u-x)*i/n,y+(v-y)*i/n,t,t);
    }
    function p(c,...pts) {
      let lo=h||w,hi=0;
      for(let i=1;i<pts.length;i+=2){lo=Math.min(lo,pts[i]);hi=Math.max(hi,pts[i]);}
      for(let y=Math.floor(lo);y<hi;y++){
        const at=y+.5,edges=[];
        for(let i=0,j=pts.length-2;i<pts.length;j=i,i+=2){
          const a=pts[j+1],z=pts[i+1];
          if((a>at)!==(z>at))edges.push(round(pts[j]+(pts[i]-pts[j])*(at-a)/(z-a)));
        }
        edges.sort((a,b)=>a-b);
        for(let i=1;i<edges.length;i+=2)r(c,edges[i-1],y,edges[i]-edges[i-1]);
      }
    }
    function pair(x,draw) {
      draw();ctx.save();ctx.translate(2*x+1,0);ctx.scale(-1,1);draw();ctx.restore();
    }
    function glint(x,y,c,n=3) {
      r(c,x-n,y,2*n+1);r(c,x,y-n,1,2*n+1);r(white,x,y);
    }
    return {canvas,ctx,r,b,l,p,pair,glint};
  }

  // 图标把握柄、枪管和标志性部件分别留出足够的像素，缩小后仍可辨认轮廓。
  function grip(d,x,y,face,shade) {
    const {p,r}=d;
    p(ink,x,y,x+8,y,x+5,y+11,x-4,y+11);
    p(shade,x+1,y+1,x+6,y+1,x+4,y+9,x-2,y+9);
    r(face,x,y+5,4);r(face,x-1,y+7,4);r(face,x-2,y+9,6);
    r(ink,x+6,y+4,6,2);r(ink,x+10,y,2,5);
  }
  function stock(d,face,light) {
    const {r,b,p}=d;
    b(ink,0,13,10,10,2);r(face,1,14,7,5);r(light,2,14,5);
    p(navy,2,16,8,16,3,21,2,21);r(ink,3,16,3);
    grip(d,9,17,face,dark);
  }
  function queenIcon(d) {
    const {p,b,r,l,glint}=d;
    grip(d,8,18,gold,navy);
    p(ink,10,13,3,8,3,3,9,4,14,10,18,3,22,4,20,11,16,14);
    p(aqua,11,12,5,8,5,5,8,5,13,11,18,5,20,5,18,10,15,12);
    l(white,5,5,10,9);r(white,18,6,1,2);
    for(const y of [10,16]){
      p(ink,18,y,26,y,32,y+3,26,y+6,18,y+6);
      p(gold,20,y+1,25,y+1,30,y+3,24,y+4,20,y+4);
      r(sun,22,y+2,5);r(orange,22,y+4,4);r(ink,23,y+1,2,4);
    }
    b(ink,2,10,21,11,3);b(orange,4,11,17,8,2);r(gold,5,11,16,6);r(sun,6,11,14);
    for(const x of [11,16])l(ink,x,12,x+2,17,2);
    b(ink,4,12,7,7,2);r(gold,5,14,5,2);r(sun,7,13,1,5);r(white,6,13,2);
    glint(25,6,gold,2);
  }
  function verdictIcon(d) {
    const {p,r,b,l}=d;
    grip(d,6,18,red,brown);b(ink,3,10,27,10,2);r(ink,28,9,3,12);
    r(red,5,11,24,6);r(pink,6,11,21,2);r(rose,6,16,22,2);
    r(ink,19,14,10,3);r(gold,20,15,7);r(steel,29,11,1,7);
    p(ink,16,12,18,7,24,6,30,1,29,8,26,12);
    p(ice,18,11,20,8,25,7,28,4,26,9,24,11);l(white,21,8,26,6);
    b(ink,6,8,13,15,4);b(steel,7,9,11,12,3);r(ice,9,10,7);
    b(ink,8,12,9,8,2);b(red,9,13,7,6);r(pink,10,13,5);
    r(gold,11,14,3,4);r(sun,10,15,5,2);r(white,11,14,2);
    r(ink,2,8,4,5);r(pink,3,9,2,2);
  }
  function furnaceIcon(d) {
    const {p,b,r}=d;
    grip(d,6,18,orange,brown);
    p(ink,5,13,7,6,11,10,16,3,18,9,22,7,22,13);
    p(red,7,12,8,9,11,12,15,6,18,11,20,10,20,13);r(gold,13,10,3,3);
    b(ink,2,10,12,12,3);b(rose,4,12,9,8,2);r(red,5,13,6,6);
    for(const y of [9,16]){
      b(ink,10,y,21,8,2);r(rust,12,y+1,15,5);r(orange,13,y+1,14,3);
      r(sun,13,y+1,12);r(ink,16,y+1,3,6);r(steel,17,y+1,1,4);
      r(ink,24,y,4,8);r(sky,25,y+1,2,2);r(rose,25,y+3,2,4);
      r(red,28,y+1,2,6);r(sun,29,y+2,1,4);
    }
    r(gold,6,14,2,4);
  }
  function wolfIcon(d) {
    const {p,b,r,l,glint}=d;
    grip(d,9,18,lilac,plum);
    p(ink,2,4,11,8,15,5,17,10,29,10,31,12,31,18,24,18,19,26,17,18,9,21,1,17,5,13);
    p(violet,4,7,11,11,14,8,16,12,28,12,28,16,18,16,10,19,5,17,8,15);
    l(lilac,5,7,9,15,2);r(pearl,13,11,14);r(aqua,25,13,4,2);
    p(ink,8,11,19,13,13,17,9,15);l(aqua,10,13,15,14);r(white,13,14,2);
    p(white,19,17,23,17,20,22);r(ink,26,11,2,5);
    p(plum,18,2,27,2,23,5,29,5,18,12,19,8,15,8);
    p(aqua,19,3,24,3,21,6,26,6,19,10,21,7,17,7);
    glint(25,22,lilac,3);
  }
  function marshIcon(d) {
    const {r,b,l}=d;
    stock(d,green,mint);b(ink,6,12,24,9,2);
    r(jade,7,13,22,6);r(lime,8,13,19,3);r(mint,8,13,17);
    b(ink,25,11,7,9);r(green,26,12,3,7);r(lime,27,13,2,3);r(mint,30,13,1,4);
    b(ink,15,16,10,13,3);b(green,16,17,8,10,2);r(lime,17,18,6,7);
    r(mint,18,19,2,4);r(white,21,22,1,2);r(jade,16,25,8,2);
    b(ink,8,3,15,11,3);b(jade,9,4,13,9,2);r(green,10,6,11,6);
    r(lime,10,8,11,3);r(mint,10,7,6);r(mint,16,8,5);r(white,11,5,2,4);
    r(white,18,9,1,2);l(ice,15,5,16,5);b(lime,25,4,4,4);r(white,26,5);
  }
  function wingIcon(d) {
    const {r,p,l,b,glint}=d;
    p(ink,6,21,14,9,18,9,17,6,24,5,30,0,31,9,27,16,21,21,11,25);
    p(blue,8,21,15,11,21,11,19,7,25,6,29,3,28,10,25,16,20,19,12,23);
    p(aqua,10,20,15,12,20,12,18,15,24,10,21,8,28,5,26,12,18,19);
    p(frost,12,22,22,16,26,11,29,3,28,12,22,19,16,22);
    l(white,14,21,24,15);r(white,24,8,2,2);
    l(ink,0,28,8,20,4);l(blue,2,28,10,20,2);l(aqua,2,28,10,20);
    p(ink,1,12,9,16,9,19,16,23,20,31,11,27,7,23,3,21);
    l(azure,4,16,15,27,2);l(white,4,16,12,24);
    b(ink,6,17,9,9,3);b(gold,7,18,7,7,2);b(blue,9,19,4,5);r(white,9,19,2,2);
    glint(9,7,azure);glint(25,25,aqua,2);
  }
  function spearIcon(d) {
    const {r,p,l,b}=d;
    stock(d,red,pink);
    p(ink,12,19,18,17,23,26,18,28);l(steel,15,19,19,25,2);l(sky,16,19,20,24);
    b(ink,4,10,18,11,2);r(rose,6,12,15,7);r(red,6,11,15,5);
    r(pink,6,11,14);r(ink,8,13,9,4);r(gold,9,14,7);r(sun,10,14,3);
    r(ink,16,10,7,11);r(sky,17,11,1,3);r(steel,17,15,1,4);
    p(ink,18,8,25,10,32,15,25,20,18,22,20,15);
    p(red,20,10,25,12,30,15,25,18,20,20,22,15);
    p(white,20,10,24,12,30,15,22,14);r(sun,22,15,7);
    p(ink,5,10,10,4,10,8,17,6,14,11);l(red,8,9,14,8);
  }
  function hiveIcon(d) {
    const {r,b,l,p}=d;
    stock(d,gold,white);r(ink,8,11,24,7);r(gold,17,12,13,2);r(sky,21,15,9);
    r(ink,27,10,3,9);r(orange,28,11,1,7);b(ink,5,9,18,11,2);
    r(orange,7,10,14,7);r(sun,7,10,13,2);r(ink,6,14,14,3);
    for(const x of [7,10,13,16])r(gold,x,14,2,2);
    p(ink,7,10,3,4,7,3,11,5,18,2,21,5,17,11);
    l(aqua,6,5,12,10,2);l(frost,15,9,18,4,2);
    b(ink,12,14,15,16,5);b(rust,13,15,13,14,4);b(gold,13,15,13,12,4);
    for(const [x,y] of [[17,16],[14,20],[20,20],[17,24]]){
      b(ink,x,y,5,4);r(orange,x+1,y+1,3,2);r(sun,x+1,y+1,2);
    }
    r(white,15,17,2);
  }
  function coreIcon(d) {
    const {r,b,l}=d;
    stock(d,rust,orange);b(ink,5,8,16,16,3);b(rose,6,10,14,12,2);
    b(ink,6,4,12,7,2);r(steel,8,5,8,2);r(red,9,7,6);
    b(ink,21,9,11,13,2);b(ink,14,17,10,11,2);
    r(steel,15,19,7,6);r(orange,16,21,5,3);r(gold,17,22,3);
    for(const y of [9,13,17]){
      r(ink,17,y,14,5);r(steel,18,y+1,12,2);r(red,20,y+2,11,2);r(gold,20,y+2,10);
    }
    r(ink,24,9,3,13);r(steel,25,10,1,7);r(red,29,10,2,11);
    for(const y of [11,15,19])r(sun,29,y,2);
    b(ink,4,9,15,15,5);b(red,5,10,13,13,4);b(brown,6,11,11,11,3);
    b(orange,7,12,9,9,3);b(sun,9,14,5,5,2);l(white,10,15,11,17);
    r(white,8,11,4);
  }
  function prismIcon(d) {
    const {r,p,l,b,glint}=d;
    stock(d,azure,frost);r(ink,12,14,20,5);r(aqua,13,15,17,2);r(white,24,15,5);
    r(ink,28,12,3,9);r(blue,29,13,1,7);b(ink,6,12,16,9,2);
    r(blue,7,14,14,5);r(frost,8,13,13,2);r(ink,9,16,8,2);r(aqua,11,16,5);
    p(ink,13,19,21,19,21,26,18,29);p(azure,15,20,20,20,19,26);
    l(frost,16,20,18,24);
    b(ink,5,4,18,9,3);r(blue,7,5,14,6);r(aqua,8,6,12,3);r(frost,9,5,10);
    b(ink,13,2,12,12,4);b(azure,14,3,10,10,3);b(blue,15,4,8,8,2);
    l(aqua,16,8,19,5,2);r(frost,16,6,2,2);r(white,20,9);
    r(ink,8,4,2,8);glint(28,6,aqua,2);
  }
  const side={pistol:queenIcon,sheriff:verdictIcon,shorty:furnaceIcon,frenzy:wolfIcon,
    smg:marshIcon,knife:wingIcon,rifle:spearIcon,mg:hiveIcon,hmg:coreIcon,sniper:prismIcon};
  const supported=id=>Object.prototype.hasOwnProperty.call(side,id);
  function icon(id) {
    if(!supported(id))return Art.icon(id);
    if(!icons[id]){
      const d=sheet(32);
      side[id](d);
      icons[id]=d.canvas;
    }
    return icons[id];
  }

  // 远端坐标、近端坐标、开镜时远端高度和近端高度、最大后坐。
  const poses={
    pistol:[149,86,186,110,89,108,6],sheriff:[145,85,187,111,90,110,8],
    shorty:[146,87,187,112,91,111,8],frenzy:[144,86,190,108,89,108,5],
    smg:[143,87,197,111,90,111,4],rifle:[142,85,199,118,89,115,6],
    mg:[141,83,197,116,89,116,5],hmg:[144,88,198,116,94,117,6],
    sniper:[140,82,205,119,89,119,8]
  };
  function pose(id,a) {
    const [X,Y,U,V,A,B,kick]=poses[id];
    const pan=n=>round(120+(n-120)*(1-a));
    return {a,x:pan(X),y:round(Y+(A-Y)*a),u:pan(U),v:round(V+(B-V)*a),kick};
  }
  function paw(d,x,y,left) {
    const {p,b,l,r}=d,t=left?-17:19;
    p(ink,x-10,y,x+9,y,x+t+23,y+53,x+t-23,y+53);
    p(navy,x-8,y,x+7,y,x+t+20,y+53,x+t-20,y+53);
    p(steel,x-6,y+6,x-3,y+8,x+t-9,y+53,x+t-19,y+53);
    p(dark,x+3,y+7,x+8,y+7,x+t+18,y+53,x+t+2,y+53);
    b(ink,x-11,y-9,23,25,5);b(rust,x-9,y-7,19,18,4);b(orange,x-9,y-7,16,15,4);
    r(gold,x-6,y-6,10,3);l(rust,x-6,y-2,x-2,y+2,2);l(rust,x-1,y-3,x+2,y,2);
    b(ink,x-12,y+7,24,11,3);b(dark,x-10,y+9,20,7);r(steel,x-9,y+9,16,2);
    r(red,x-10,y+12,20,3);r(pink,x-9,y+12,12);r(ink,x+2,y+9,5,7);r(gold,x+3,y+11,3,3);
  }
  function hold(d,q,x,y,c) {
    const {u,v}=q,{p,l}=d;
    paw(d,x,y,true);paw(d,u+3,v+23,false);
    p(ink,u-14,v-5,u+14,v-5,u+26,v+45,u-7,v+45);
    p(dark,u-12,v,u+12,v,u+23,v+43,u-5,v+43);
    for(let i=0;i<3;i++)l(c,u-7+5*i,v+13,u-4+5*i,v+32,2);
  }
  // 宽度随纵深变化的切角枪管。轴线在腰射、开镜和枪焰定位时保持一致。
  function tube(d,x,y,s,u,v,t,shade,face,light) {
    const {p,b,l}=d;
    p(ink,x-s-1,y-s+2,x-s+2,y-s-1,x+s,y-s-1,u+t+1,v-t,u+t+1,v+t+1,u-t,v+t+1,x-s-1,y+s);
    b(ink,x-s-1,y-s-1,2*s+3,2*s+3,Math.ceil(s/2));
    p(shade,x-s+1,y-s+3,x+s-1,y-s+1,u+t-1,v-t+1,u+t-1,v+t-1,u-t+1,v+t-1,x-s+1,y+s-1);
    p(face,x-s+1,y-s+3,x-s+3,y-s+1,x+s-1,y-s+1,u+t-1,v-t+1,u-t+1,v+2,x-s+1,y+2);
    p(light,x-s+3,y-s+1,x+s-1,y-s+1,u+t-1,v-t+1,u-t+5,v-t+1);
    l(white,x-s+3,y-s+1,u-t+5,v-t+1);
    l(ink,x-s+1,y+s-1,u-t+1,v+t-1,2);
  }
  function cap(d,x,y,w,h,face,shade,light,k=4) {
    const {b,r}=d;
    b(ink,x-w,y-h,2*w+1,2*h+1,k);
    b(shade,x-w+2,y-h+2,2*w-3,2*h-3,k-1);
    b(face,x-w+2,y-h+2,2*w-3,2*h-6,k-1);
    r(light,x-w+k+1,y-h+2,2*(w-k)-1,2);
  }
  function jewel(d,x,y,c,light,n=5) {
    const {p,r}=d;
    p(ink,x,y-n-2,x+n+2,y,x,y+n+2,x-n-2,y);
    p(c,x,y-n,x+n,y,x,y+n,x-n,y);
    p(light,x,y-n,x+n-1,y,x-n+1,y);
    r(white,x-1,y-2,2,2);
  }

  // 双刺并列，后照门形成王冠。两侧的翅膀向外张开，给瞄准中心留空。
  function queen(d,q) {
    const {x,y,u,v,a}=q,{r,b,p,l,pair}=d;
    hold(d,q,u-21,v+7,rust);
    for(const k of [1,-1]){
      const m=x+9*k,n=u+9*k;
      tube(d,m,y,4,n,v,7,dark,steel,ice);
      tube(d,m+round(7*(1-a)),y+4,5,n,v,8,rust,gold,sun);
      for(let i=0;i<3;i++){
        const f=.32+i*.2,t=round(m+(n-m)*f),z=round(y+(v-y)*f);
        l(ink,t-4,z-4,t-6,z+1,3);l(ink,t-4,z-4,t+3,z-4,2);
        r(orange,t-6,z+4,3,2);
      }
    }
    pair(u,()=>{
      p(ink,u+10,v-5,u+19,v-16,u+30,v-19,u+31,v-10,u+25,v-2,u+18,v+1,u+25,v+1,u+26,v+6,u+14,v+10);
      p(aqua,u+12,v-4,u+20,v-14,u+28,v-16,u+28,v-11,u+23,v-5,u+15,v);
      l(frost,u+16,v-6,u+26,v-14,2);r(white,u+25,v-14,3,2);
      p(azure,u+14,v+3,u+23,v+3,u+23,v+5,u+14,v+8);
    });
    cap(d,u,v+1,17,14,gold,rust,sun,7);
    b(ink,u-14,v-6,29,16,6);b(dark,u-12,v-4,25,11,4);
    for(const k of [-1,1]){
      const m=u+10*k;
      l(gold,m-2*k,v+6,m+2*k,v-1,2);r(sun,m,v-1,2,2);
    }
    jewel(d,u,v+1,'#f54c8a','#ff9aba',5);
    p(ink,u-12,v-8,u-14,v-21,u-5,v-17,u,v-25,u+5,v-17,u+14,v-21,u+12,v-8);
    p(gold,u-10,v-10,u-11,v-17,u-4,v-14,u,v-21,u+4,v-14,u+11,v-17,u+10,v-10);
    r(ink,u+12,v-20,2,6);r(ink,u-13,v-20,2,6);
    r(sun,u-9,v-12,19,2);r(white,u-1,v-19,3,3);r(red,u-1,v-14,3,3);
  }
  // 犀角包围六发转轮。射击后每个空仓都能直接看见。
  function cylinder(d,x,y,ammo) {
    const {r,b}=d;
    cap(d,x,y,19,19,red,rose,pink,10);
    b(ink,x-16,y-16,33,33,9);b(navy,x-15,y-15,31,30,9);
    for(let j=0;j<6;j++){
      const u=x+[0,10,10,0,-10,-10][j],v=y+[-11,-6,6,11,6,-6][j];
      b(ink,u-5,v-5,11,11,3);r(steel,u-2,v+4,5);
      if(j>=ammo)continue;
      b(rust,u-4,v-4,9,9,3);b(gold,u-4,v-4,8,7,2);
      r(sun,u-2,v-4,4,2);r(white,u-3,v-3,2,2);
      b(brown,u-2,v-2,5,5);r(orange,u-1,v-1,3,3);r(sun,u,v);
    }
    jewel(d,x,y,red,pink,5);
  }
  function verdict(d,q,n) {
    const {x,y,u,v,a}=q,{p,r,b,l,pair}=d;
    hold(d,q,u-25,v+8,red);tube(d,x,y,8,u,v,16,brown,red,pink);
    const t=round((u-x)*.33)+x;
    if(a<.21){
      l(ink,x-6,y,t+10,y+11,5);l(gold,x-5,y+1,t+10,y+12,2);
      p(ink,x-8,y-5,x-14,y-18,x-4,y-13,t+8,y-1,t,y+2);
      p(ice,x-7,y-7,x-11,y-15,x-5,y-11,t+3,y-2);
      l(white,x-9,y-13,t,y-3);
    }
    pair(u,()=>{
      p(ink,u+11,v-12,u+24,v-21,u+27,v-28,u+31,v-14,u+28,v,u+15,v+12);
      p(steel,u+14,v-11,u+25,v-19,u+27,v-23,u+29,v-13,u+26,v-1,u+15,v+8);
      p(ice,u+14,v-10,u+26,v-19,u+27,v-23,u+26,v-10,u+16,v);
      l(white,u+18,v-11,u+25,v-17,2);
      b(ink,u+17,v-4,11,10,3);b(red,u+19,v-2,7,5);r(sun,u+20,v-2,4,2);
    });
    cylinder(d,u,v,n);
    b(ink,u-8,v-23,17,7,2);r(red,u-5,v-21,11,3);r(sun,u-1,v-21,3,3);
  }

  function ember(d,x,y,t) {
    const {p}=d;
    p(red,x-t,y,x-t-1,y-2*t,x-2,y-t,x+2,y-3*t,x+t,y-t,x+t+1,y);
    p(gold,x-t+1,y,x-1,y-t+1,x+2,y-2*t,x+t-1,y);
    p(white,x-2,y,x+1,y-t,x+2,y);
  }
  function furnace(d,q,n) {
    const {x,y,u,v}=q,{p,r,l,b}=d;
    hold(d,q,x-6,v+1,rose);
    p(ink,x-9,y+5,u+29,v+2,u+14,v+33,u-6,v+33,u-33,v+5);
    for(const k of [1,-1]){
      const m=x+k*9,t=u+k*15;
      tube(d,m,y,8,t,v,13,brown,rose,orange);
      l(gold,m-4,y-5,t-7,v-9,2);l(red,m-6,y+1,t-11,v-3,3);
      for(const f of [.14,.51]){
        const a=round(m+(t-m)*f),z=round(y+(v-y)*f),w=round(8+5*f);
        l(ink,a-w-1,z-3,a-4,z-w-1,4);l(ink,a-4,z-w-1,a+w-3,z-w-1,4);
        l(steel,a-w,z-3,a-4,z-w,2);r(ice,a-3,z-w,w,2);
      }
      p(ink,t-10,v-8,t-15,v-23,t-5,v-17,t,v-26,t+5,v-17,t+14,v-22,t+10,v-8);
      p(rose,t-9,v-9,t-11,v-18,t-4,v-14,t,v-22,t+4,v-14,t+11,v-18,t+8,v-8);
      if(n>(k===1?1:0))ember(d,t,v-10,4);
      cap(d,t,v,15,15,steel,brown,ice,8);b(ink,t-12,v-12,25,25,7);
      b(rose,t-10,v-10,21,21,6);
      if(n>(k===1?1:0)){
        b(red,t-9,v-9,19,19,5);b(orange,t-8,v-8,17,17,5);b(brown,t-6,v-6,13,13,4);
        ember(d,t,v+5,4);r(sun,t-4,v-8,8);r(white,t-6,v-7,4);
      }else{
        b(ink,t-9,v-9,19,19,5);r(rust,t-5,v+8,11);r(steel,t-3,v+7,7);
      }
    }
    cap(d,u,v+13,13,6,rose,brown,pink,3);
    r(ink,u-9,v+11,19,4);for(const t of [-6,0,6])r(gold,u+t-1,v+12,3,2);
    jewel(d,u,v-11,orange,sun,4);
  }

  function bolt(d,x,y,s) {
    const {p,l}=d;
    p(ink,x,y-s,x+s,y-s,x+2,y-2,x+s+2,y-2,x-3,y+s+2,x,y+2,x-s,y+2);
    p(aqua,x+1,y-s+1,x+s-2,y-s+1,x-1,y-1,x+s-1,y-1,x-1,y+s-2,x+2,y+1,x-s+2,y+1);
    l(white,x,y-2,x+2,y-5);
  }
  // 狼耳兼作照门，獠牙与闪电夹住一对发光的眼睛。
  function wolf(d,q) {
    const {x,y,u,v,a}=q,{p,l,b,r,pair}=d;
    hold(d,q,u-26,v+8,violet);
    tube(d,x,y,7,u,v,14,plum,violet,lilac);
    if(a<.66){
      l(ink,x-5,y-1,u-15,v-6,6);l(aqua,x-4,y,u-15,v-5,2);
      l(pearl,x-3,y-6,u-6,v-13);
      for(let i=0;i<3;i++)l(plum,x+i*6,y+2+3*i,x-3+i*6,y+8+3*i,2);
      bolt(d,x+13,y-2,8);
    }
    cap(d,u,v+1,19,15,violet,plum,lilac,7);
    pair(u,()=>{
      p(ink,u+5,v-10,u+14,v-23,u+25,v-30,u+23,v-16,u+19,v-6,
        u+29,v-9,u+24,v+1,u+27,v+4,u+12,v+12,u+5,v+8);
      p(violet,u+8,v-11,u+15,v-21,u+22,v-26,u+21,v-17,u+16,v-3,
        u+25,v-6,u+21,v+2,u+23,v+3,u+13,v+9);
      p(plum,u+13,v-10,u+20,v-22,u+19,v-14,u+16,v-9);
      l(pearl,u+11,v-15,u+20,v-24,2);l(lilac,u+17,v-1,u+24,v-5);
      p(ink,u,v,u+18,v-10,u+15,v,u+10,v+5,u,v+6);
      l(aqua,u+5,v+1,u+14,v-5,2);r(white,u+11,v-4,3,2);
      p(ink,u+4,v+7,u+17,v+3,u+15,v+15,u+7,v+22);
      p(ice,u+7,v+8,u+14,v+6,u+13,v+13,u+9,v+18);
      l(white,u+8,v+9,u+9,v+15,2);
    });
    b(ink,u-7,v+4,15,9,3);r(steel,u-4,v+6,9,2);r(lilac,u-3,v+6,4);
    if(a>.68){b(ink,u-5,v-24,11,7,2);r(aqua,u-2,v-22,5,3);r(white,u-1,v-22,3);}
    bolt(d,u,v-8,8);
  }
  // 荧光液面、气泡与玻璃反光分层。换弹时插入同款药罐。
  function vial(d,x,y,w,h) {
    const {b,r}=d;
    b(ink,x-w,y,2*w+1,h,4);b(jade,x-w+2,y+2,2*w-3,h-4,3);
    b(green,x-w+3,y+8,2*w-5,h-13,2);
    r(lime,x-w+3,y+11,2*w-6,h-19);r(mint,x-w+3,y+9,w,3);r(mint,x+2,y+11,w-5,2);
    r(white,x-w+4,y+6,2,h-17);r(frost,x-w+6,y+6,2,4);
    for(const [a,z] of [[1,16],[3,21],[-1,24]])if(z<h-7)b(mint,x+a-1,y+z-1,3,3);
    for(const z of [y,y+h-6]){
      b(ink,x-w,z,w*2+1,6,2);r(steel,x-w+2,z+1,2*w-3,3);
      r(ice,x-w+3,z+1,w,2);r(navy,x+3,z+1,w-5,3);
    }
  }
  function marsh(d,q) {
    const {x,y,u,v,a}=q,{b,r,p,l,pair}=d;
    hold(d,q,round(x+(u-x)*.23)-7,v+2,jade);
    tube(d,x,y,8,u,v,16,jade,green,mint);
    if(a<.6){
      l(ink,x-4,y-1,u-12,v-7,6);l(lime,x-4,y,u-12,v-6,2);
      l(ice,x-4,y-4,u-12,v-10,2);
      for(let i=0;i<3;i++)l(jade,x+2+6*i,y-2+3*i,x+6*i,y+6+3*i,2);
      p(ink,x-8,y+7,x-14,y+1,x-14,y-8,x-3,y-9,x+4,y+2);
      b(green,x-12,y-6,8,9,2);r(lime,x-12,y-5,3,7);r(white,x-11,y-6,3,2);
    }
    if(a>.68){b(jade,u-6,v-27,13,12,4);b(lime,u-4,v-25,9,8,3);r(mint,u-2,v-24,5,3);}
    cap(d,u,v+5,24,17,green,jade,mint,6);
    pair(u,()=>{
      vial(d,u+19,v-22,9,37);
      b(ink,u+5,v-21,12,13,5);b(lime,u+6,v-19,9,10,3);
      b(ink,u+8,v-18,6,7,2);r(white,u+9,v-17,2,2);
    });
    cap(d,u,v+1,15,12,lime,jade,mint,5);
    b(ink,u-11,v-4,23,12,4);b(jade,u-9,v-2,19,8,2);
    for(const k of [-6,0,6]){r(lime,u+k-1,v,3,5);r(white,u+k-1,v,3,2);}
    for(const k of [-3,3])r(jade,u+k-1,v-8,2,2);
    r(green,u-6,v+15,13,2);r(mint,u-4,v+15,6);
  }

  // 刃尖先向左下切，手腕随后收回。月牙和羽片共享刀身的局部坐标。
  function moon(d,f) {
    const {p,b,l,r,glint}=d;
    const x=round(181-47*f),y=round(106+f*5);
    const dx=round(139-75*f)-x,dy=round(67+40*Math.sqrt(f))-y;
    function point(t,w) {
      return [round(x+(dx*t-dy*w)/60),round(y+(dy*t+dx*w)/60)];
    }
    function blade(c,...pts) {
      const coords=[];
      for(let j=0;j<pts.length;j+=2)coords.push(...point(pts[j],pts[j+1]));
      p(c,...coords);
    }
    if(f>.16){
      const sx=round(142-69*f),sy=round(74+18*f);
      p(azure,sx-6,sy+9,sx+15,sy,sx+55,sy-9,sx+83,sy-10,sx+58,sy-5,sx+18,sy+4);
      p(frost,sx,sy+6,sx+17,sy+1,sx+65,sy-7,sx+20,sy+3);
      glint(sx+64,sy-7,aqua,4);glint(sx+35,sy+5,aqua);
    }
    paw(d,x+18,y+18,false);
    blade(ink,-31,-6,4,-6,4,6,-31,6);blade(blue,-30,-3,1,-3,1,3,-30,3);
    blade(ink,-2,-8,14,-14,29,-14,44,-11,55,-5,64,5,64,8,50,3,54,11,
      43,7,36,9,38,16,27,11,19,13,21,20,4,11);
    blade(blue,0,-6,14,-12,29,-12,43,-9,57,0,59,4,46,0,50,7,39,4,
      31,6,34,12,23,8,14,10,17,15,2,9);
    blade(azure,3,-4,25,-11,43,-7,56,1,38,-2,20,4,4,9);
    blade(frost,0,-6,13,-12,29,-12,43,-9,57,0,61,5,44,-4,30,-6,15,-4,5,0);
    blade(white,1,-5,14,-11,31,-11,50,-4,28,-8,14,-7);
    for(const t of [3,17,33]){
      blade(aqua,t,6,t+6,1,t+14,0,t+10,5,t+15,10);
      blade(frost,t+1,5,t+8,2,t+12,2,t+8,4,t+12,8);
    }
    blade(ink,-6,-7,9,-23,5,-6,8,0,5,7,10,23,-6,10);
    blade(gold,-3,-6,6,-17,1,1,6,17,-3,8);
    jewel(d,x,y,blue,aqua,8);glint(x,y,aqua);
    b(ink,x+1,y+2,24,19,6);b(rust,x+3,y+4,20,15,5);b(orange,x+3,y+4,18,12,4);
    r(gold,x+7,y+4,10,3);for(const a of [6,12])l(rust,x+a,y+7,x+a+3,y+10,2);
    l(ink,x-2,y+6,x+5,y+13,5);l(orange,x-1,y+7,x+6,y+14,3);
    glint(...point(37,-8),aqua,4);
  }

  // 长枪的棱线与护木都按同一透视轴投影。枪膛、前端和后盖单独绘制。
  function rail(d,q,face,light,trim) {
    const {x,y,u,v,a}=q,{r,p,l}=d;
    const m=round(x+(u-x)*.35),z=round(y+(v-y)*.35);
    hold(d,q,m-13,z+17,trim);
    tube(d,x,y,5,m,z,8,dark,navy,sky);
    tube(d,m,z,10,u,v,18,dark,face,light);
    if(a<.72){
      l(ink,m-8,z-3,u-16,v-8,7);l(trim,m-7,z-2,u-15,v-7,3);
      l(white,m-5,z-8,u-13,v-16);l(navy,m-7,z+5,u-15,v+8,2);
      for(let j=0;j<4;j++){
        const t=j*.18,bx=round(m-6+t*(u-m-8)),by=round(z+t*(v-z-6));
        l(ink,bx,by-2,bx-2,by+5,2);r(steel,bx-1,by+3,2,2);
      }
    }
    p(ink,u-17,v+2,u+17,v,u+39,v+42,u-14,v+42);
    p(navy,u-15,v+4,u+15,v+1,u+36,v+40,u-12,v+40);
  }
  function spear(d,q) {
    const {x,y,u,v,a}=q,{p,r,l,pair}=d;
    rail(d,q,red,pink,gold);
    if(a<.35){
      p(ink,x-10,y-10,x+10,y-6,x+31,y+4,x+18,y+6,x+15,y+16,x+4,y+8);
      p(red,x-7,y-8,x+9,y-4,x+25,y+3,x+17,y+4,x+14,y+12,x+4,y+5);
      p(ice,x-7,y-8,x+9,y-4,x+25,y+3,x+14,y+2);
      l(white,x-5,y-7,x+11,y-2);l(sun,x+4,y,x+14,y+5,2);
      l(ink,x+21,y+11,u-22,v+3,6);l(red,x+22,y+12,u-20,v+5,3);
      l(pink,x+22,y+12,u-22,v+5);
    }
    cap(d,u,v,21,12,navy,dark,sky,6);
    pair(u,()=>{
      p(ink,u+5,v-6,u+13,v-22,u+27,v-31,u+23,v-16,u+29,v-17,u+23,v+6,u+5,v+13);
      p(rose,u+8,v-5,u+15,v-21,u+24,v-27,u+20,v-13,u+26,v-14,u+21,v+4,u+8,v+10);
      p(red,u+9,v-7,u+15,v-21,u+23,v-26,u+17,v-6,u+21,v-8,u+18,v+1,u+8,v+7);
      l(ice,u+12,v-13,u+22,v-25,2);l(pink,u+10,v+1,u+20,v-8,2);
      l(ink,u+10,v+9,u+21,v+2,4);l(gold,u+10,v+10,u+21,v+3,2);
    });
    cap(d,u,v-12,11,13,red,rose,pink,5);
    p(ink,u,v-22,u+9,v-9,u+4,v-10,u+4,v-3,u-4,v-3,u-4,v-10,u-9,v-9);
    p(sun,u,v-19,u+5,v-11,u+2,v-12,u+2,v-6,u-2,v-6,u-2,v-12,u-5,v-11);
    r(white,u-1,v-16,2,7);jewel(d,u,v+6,red,pink,4);
  }

  function honeycomb(d,x,y) {
    const {b,r}=d;
    cap(d,x,y,17,17,gold,rust,sun,9);
    b(ink,x-14,y-14,29,29,8);b(brown,x-12,y-12,25,25,7);
    for(const [i,j] of [[-4,-8],[4,-8],[-9,0],[9,0],[-4,8],[4,8],[0,0]]){
      const u=x+i,v=y+j;
      b(gold,u-4,v-4,9,9,3);b(ink,u-3,v-3,7,7,2);
      b(j===0&&i===0?sun:orange,u-2,v-2,5,5);r(white,u-1,v-2,2,2);
    }
  }
  function hive(d,q) {
    const {x,y,u,v,a}=q,{p,r,b,l,pair}=d;
    rail(d,q,orange,sun,gold);
    if(a<.7){
      for(let i=0;i<3;i++){
        const t=x-4+5*i,z=y-5+2*i;
        l(ink,t,z,t-2,z+8,4);l(gold,t+1,z+1,t-1,z+7,2);r(white,t+1,z+1,2);
      }
    }
    cap(d,u,v,22,13,navy,dark,sky,6);
    pair(u,()=>{
      p(ink,u+6,v-11,u+20,v-28,u+32,v-31,u+30,v-16,u+19,v-8,u+6,v-4);
      p(azure,u+9,v-11,u+21,v-26,u+30,v-29,u+28,v-17,u+17,v-10,u+9,v-7);
      p(aqua,u+9,v-10,u+21,v-26,u+29,v-28,u+20,v-15);
      l(frost,u+15,v-17,u+22,v-25,2);r(white,u+23,v-26,4,2);
    });
    cap(d,u,v-12,13,12,gold,rust,sun,6);
    b(ink,u-10,v-19,21,11,4);
    for(const k of [-1,1]){r(aqua,u+5*k-2,v-16,5,5);r(white,u+5*k-2,v-16,3,2);}
    r(ink,u-10,v-6,21,3);
    for(let j=0;j<4;j++){
      const t=u+2+j*5,z=v+2+Math.floor(j*j/3);
      b(ink,t,z,8,19,3);b(orange,t+2,z+2,4,15);r(sun,t+2,z+3,3,8);r(white,t+2,z+3,1,5);
      r(dark,t+1,z+10,6,3);r(steel,t+1,z+10,4);
    }
    honeycomb(d,u-21,v+1);
  }
  function reactor(d,x,y) {
    const {r,b,pair}=d;
    cap(d,x,y,18,18,red,brown,pink,10);
    b(ink,x-15,y-15,31,31,8);b(rose,x-12,y-12,25,25,7);
    b(red,x-10,y-10,21,21,6);b(orange,x-8,y-8,17,17,5);b(sun,x-6,y-6,13,13,4);
    pair(x,()=>{
      r(steel,x+13,y-5,3,11);r(ice,x+13,y-3,2,4);
      r(red,x+8,y-11,3,4);r(red,x+8,y+8,3,4);
    });
    r(white,x-2,y-5,5,11);r(white,x-5,y-2,11,5);
  }
  function core(d,q) {
    const {x,y,u,v,a}=q,{l,b,r,p,pair}=d;
    hold(d,q,round(x+(u-x)*.31)-10,v+3,rose);
    // 六根散热枪管交错进膛，左侧留出独立的熔芯供弹盒。
    for(const [i,j] of [[8,6],[10,-2],[1,-9],[-7,-5],[-10,3],[0,8]]){
      const m=x+i,t=y+j,n=u+2*i,h=v+2*j;
      tube(d,m,t,5,n,h,8,brown,steel,sky);
      l(ink,m-3,t,n-6,h,4);l(orange,m-2,t+1,n-5,h+1,2);l(sun,m-2,t+1,n-5,h+1);
    }
    if(a<.6){
      const m=x+13,t=y+5;
      p(ink,m-15,t+6,m-9,t-12,m+3,t-15,m+19,t-10,m+23,t+16,m+2,t+25);
      p(rose,m-12,t+6,m-7,t-10,m+4,t-13,m+17,t-8,m+20,t+15,m+3,t+22);
      l(red,m-10,t+3,m-4,t-9,5);l(pink,m-5,t-10,m+3,t-12,3);
      for(let k=0;k<3;k++)l(ink,m-6+5*k,t+7+2*k,m+5*k,t-5+2*k,3);
    }
    cap(d,u,v,26,17,steel,dark,ice,7);
    pair(u,()=>{
      b(ink,u+11,v-26,13,17,3);b(red,u+13,v-24,9,12,2);
      r(orange,u+14,v-23,5,10);r(sun,u+14,v-23,5,3);
      b(ink,u+19,v-10,12,25,4);b(brown,u+21,v-8,8,21,2);
      for(let j=0;j<4;j++){r(red,u+22,v-6+5*j,6,3);r(gold,u+22,v-6+5*j,4,2);}
    });
    if(a>.55){
      cap(d,u,v-26,12,7,steel,navy,sky,4);
      b(ink,u-9,v-29,19,7,2);r(red,u-2,v-28,5,5);
      r(sun,u-1,v-28,3,3);r(orange,u-7,v-26,3,2);r(orange,u+5,v-26,3,2);
    }
    reactor(d,u,v-2);
  }
  // 镜身采用晶体棱面和十字星。完整的远瞄视野由战场渲染器负责。
  function prism(d,q) {
    const {x,y,u,v,a}=q,{p,l,r,b,pair,glint}=d;
    rail(d,q,blue,ice,aqua);
    const m=u-round((1-a)*9),z=v-17;
    if(a<.7){
      p(ink,x-3,y-6,x+2,y-12,x+15,y-6,x+16,y+12,x+3,y+6);
      p(azure,x-1,y-5,x+3,y-9,x+13,y-5,x+14,y+9,x+5,y+4);
      l(frost,x+2,y-7,x+12,y-4,2);l(blue,x+5,y-3,x+8,y+4,2);
      tube(d,x+21,y-1,10,m,z,15,navy,azure,frost);
      l(ink,x+28,y-9,x+23,y+2,5);l(aqua,x+29,y-8,x+24,y+3,2);
    }
    cap(d,u,v+6,21,10,azure,blue,ice,5);
    r(ink,u-12,v+5,25,6);r(frost,u-10,v+7,21,2);
    pair(m,()=>{
      p(ink,m+10,z-12,m+25,z-24,m+23,z-9,m+32,z-13,m+30,z+1,m+21,z+13,m+13,z+10);
      p(azure,m+14,z-12,m+23,z-20,m+20,z-5,m+29,z-10,m+28,z,m+21,z+9,m+17,z+6);
      p(aqua,m+17,z-12,m+22,z-18,m+18,z-2,m+29,z-9,m+25,z-2,m+18,z+5);
      l(white,m+20,z-3,m+27,z-8,2);
    });
    cap(d,m,z,20,20,azure,blue,frost,10);
    b(ink,m-17,z-17,35,35,9);b(navy,m-15,z-15,31,31,8);b(blue,m-14,z-14,28,27,8);
    b(azure,m-13,z-13,23,22,7);b(aqua,m-11,z-12,17,14,5);
    l(frost,m-11,z-3,m-3,z-11,2);r(white,m-10,z-6,3,3);r(white,m+6,z+4,3,3);
    r(ink,m-14,z,29);r(ink,m,z-14,1,29);
    glint(m,z,frost,6);r(white,m-1,z-1,3,3);r(aqua,m+4,z+9,4);
    glint(m+13,z-13,frost,3);
  }

  const bodies={pistol:queen,sheriff:verdict,shorty:furnace,frenzy:wolf,smg:marsh,
    rifle:spear,mg:hive,hmg:core,sniper:prism};
  const chambers={sheriff:6,shorty:2};
  const out=sheet(240,135);
  // 仅缓存有限个姿势、弹位和装填件，后坐与换弹时钟不进入缓存键。
  function layer(id,q,n,f) {
    const key=id==='knife'?id+f:id+q.a+'/'+n;
    if(!layers[key]){
      const d=sheet(240,145);
      if(id==='knife')moon(d,f);
      else bodies[id](d,q,n);
      layers[key]=d.canvas;
    }
    return layers[key];
  }
  function cartridges(d,x,y,id,n) {
    const {r,b,l,p}=d;
    paw(d,x-5,y+31,true);
    if(id==='sheriff')return cylinder(d,x,y+15,n);
    if(id==='mg')return honeycomb(d,x,y+15);
    if(id==='smg')return vial(d,x,y-3,11,37);
    if(id==='hmg'){
      cap(d,x,y+17,23,16,rose,brown,pink,6);
      for(const k of [-1,0,1]){
        const a=x+12*k;
        b(ink,a-5,y-6,11,24,3);b(red,a-3,y-4,7,20,2);
        r(orange,a-2,y,5,13);r(sun,a-2,y-2,3,10);
      }
      r(ink,x-17,y+20,35,6);r(gold,x-15,y+22,31,2);return;
    }
    if(id==='shorty'){
      for(let j=0;j<n;j++){
        const a=x-8+j*15,t=y+j*3;
        b(ink,a-7,t,15,31,3);b(rose,a-5,t+2,11,27,2);
        r(red,a-4,t+3,8,22);r(pink,a-4,t+3,3,13);
        b(ink,a-6,t+20,13,9,2);r(orange,a-5,t+22,11,5);r(sun,a-5,t+22,10,2);
        ember(d,a,t+17,4);
      }
      return;
    }
    const c={pistol:gold,rifle:red,sniper:aqua,frenzy:lilac}[id];
    p(ink,x-13,y,x+7,y,x+15,y+39,x-8,y+39);
    p(navy,x-11,y+2,x+5,y+2,x+12,y+36,x-6,y+36);
    l(c,x-9,y+4,x-5,y+34,2);
    b(ink,x-14,y-3,23,10,2);r(c,x-12,y-1,19,5);r(white,x-11,y-1,10,2);
    if(id==='frenzy')bolt(d,x,y+20,10);
    if(id==='sniper')jewel(d,x,y+19,azure,frost,7);
    if(id==='pistol')for(let i=0;i<3;i++)l(gold,x-6+2*i,y+10+7*i,x+3+2*i,y+13+7*i,3);
    if(id==='rifle')for(let i=0;i<2;i++){
      const h=y+10+i*10;
      l(red,x-6+i*2,h+5,x+i*2,h,3);l(red,x+i*2,h,x+6+i*2,h+5,3);
    }
  }
  function refill(id,phase,load,n) {
    const key='clip'+id+n;
    if(!layers[key]){
      const d=sheet(96,100);
      cartridges(d,48,9,id,n);
      layers[key]=d.canvas;
    }
    const x=round(58+111*phase),y=round(143-load*53);
    out.ctx.drawImage(layers[key],x-48,y-9);
  }
  function spark(d,x,y,w,face,light) {
    const {p,r}=d;
    const left=Math.min(w,x-129);
    p(face,x-left,y-w,x-3,y-5,x,y-w-4,x+3,y-5,x+w,y-w+3,x+6,y,
      x+w+4,y+3,x+4,y+4,x-5,y+9,x-4,y+3,x-left-3,y+1,x-6,y-2);
    p(light,x-7,y-6,x-1,y-3,x,y-w,x+3,y-2,x+8,y-5,x+4,y+2,x-8,y+1,x-3,y);
    r(white,x-2,y-3,5,6);r(light,x+5,y-w,2,2);
  }
  function muzzle(id,x,y,n,a) {
    const {p,r,l,b,glint}=out;
    const c={pistol:gold,sheriff:red,shorty:red,frenzy:violet,smg:green,
      rifle:red,mg:orange,hmg:red,sniper:azure}[id];
    const light=id==='smg'?lime:id==='frenzy'||id==='sniper'?aqua:sun;
    if(id==='shorty')x+=n>0?9:-9;
    if(id==='rifle')x-=round(7*(1-a));
    // 中置开镜时偏向两旁喷射，中央留白。重炮的外侧枪管同时吐出火舌。
    const centered=a>=.25;
    if(id==='pistol'||id==='hmg'||centered){
      const gap=id==='pistol'?9:id==='hmg'?10:13;
      for(const k of [-1,1]){
        if(k<0&&x>122&&x-gap<134)continue;
        const u=x+k*gap;
        p(c,x,y+2,u+k*7,y-8,u+k*3,y-5,u+k*6,y-18,u-k*2,y-7);
        l(light,x+k*5,y,u+k*3,y-11,2);r(white,u,y-7,2,3);r(c,u+k*7,y-15,2,2);
      }
    }
    if(!centered){
      if(id==='frenzy'){
        bolt(out,Math.max(136,x-8),y-13,9);l(aqua,x+5,y-7,x+10,y-17,2);
      }else if(id==='smg'){
        for(const [i,j] of [[-10,-12],[6,-18],[12,-8]]){
          b(green,x+i-3,y+j-3,7,7,2);b(lime,x+i-2,y+j-2,5,5);r(white,x+i-1,y+j-1,2,2);
        }
      }else if(id==='shorty'){
        for(const t of [-13,0,12])ember(out,Math.max(133,x+t),y-(t?4:7),6);
      }else if(id==='sniper'){
        glint(Math.max(x-6,135),y-11,aqua,8);glint(x+7,y-18,frost,5);
      }else if(id==='mg'){
        for(const t of [-10,0,9])glint(Math.max(131,x+t),y-17+Math.abs(t)/2,gold,4);
      }else if(id==='hmg'){
        for(const t of [-11,0,9])ember(out,Math.max(134,x+t),y-(t?8:12),6);
      }else if(id==='sheriff'){
        glint(x+3,y-17,sun,6);l(gold,x-16,y-11,x-3,y-4,3);
      }
      if(id!=='pistol')spark(out,x,y,id==='sheriff'||id==='hmg'||id==='rifle'?17:12,c,light);
    }
  }
  function weapon(id,phase,recoil,aim,ammo,reserve) {
    if(!supported(id))return Art.weapon(id,phase,recoil,aim,ammo,reserve);
    const ctx=out.ctx,kick=clamp(recoil);
    ctx.clearRect(0,0,240,135);
    if(id==='knife'){
      ctx.drawImage(layer(id,null,0,round(kick*12)/12),0,0);
      return out.canvas;
    }
    phase=clamp(phase);
    const load=Math.sin(Math.PI*phase),a=round(clamp(aim)*8)/8,q=pose(id,a);
    const cap=chambers[id]||0,now=ammo==null?cap:Math.max(0,Math.min(cap,ammo|0));
    const filled=reserve==null?cap:Math.max(now,Math.min(cap,now+(reserve|0)));
    const n=phase>.72?filled:phase>.26?0:now;
    // 移枪靠近中线时先下压两格，让枪口和两侧装甲从准星下方经过。
    const dx=round(kick*4*(1-a)+load*10);
    const dy=round(-kick*(q.kick*(1-a)+3*a)+load*22+2*Math.sin(Math.PI*a));
    if(kick>.42&&!phase)muzzle(id,q.x+dx,q.y+dy,now,a);
    ctx.drawImage(layer(id,q,n),dx,dy);
    if(load>.15)refill(id,phase,load,phase<.24?0:filled);
    return out.canvas;
  }
  window.EvoArt={icon,weapon};
}());
