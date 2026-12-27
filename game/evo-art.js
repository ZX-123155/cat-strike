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
  const icons=Object.create(null),layers=new Map(),clips=new Map();
  // 首领色阶分别用于暗部、主漆、受光面和发光件。枪和侧视图共用同一组材料。
  const bee={shade:rust,face:gold,edge:sun,glow:aqua},
    horn={shade:rose,face:red,edge:pink,glow:gold},
    coal={shade:brown,face:orange,edge:gold,glow:sun},
    volt={shade:plum,face:violet,edge:lilac,glow:aqua},
    bog={shade:jade,face:green,edge:lime,glow:mint},
    snow={shade:blue,face:azure,edge:aqua,glow:frost};
  const kits={
    pistol:[bee,volt,bog],sheriff:[horn,snow,bee],shorty:[coal,horn,snow],
    frenzy:[volt,bog,coal],smg:[bog,bee,horn],knife:[snow,coal,volt],
    rifle:[horn,volt,bog],mg:[bee,bog,volt],hmg:[coal,snow,bee],
    sniper:[snow,coal,horn],rocket:[horn,snow,bog]
  };
  const supported=id=>Object.prototype.hasOwnProperty.call(kits,id);
  const pigments={queen:bee,rhino:horn,bear:coal,wolf:volt,frog:bog,owl:snow};
  const design=(id,n)=>window.Evolution&&window.Evolution.paths[id]&&window.Evolution.paths[id][n];
  const index=(id,n)=>n===1||n===2||Number.isInteger(n)&&n>2&&design(id,n)?n:0;
  const pigment=(id,n)=>n<3?kits[id][n]:pigments[design(id,n).relic];
  const tier=n=>n===1||n===2||n===3?n:0;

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
  // 一阶附件同时作为换弹件的标记。外轮廓分别是翼针、撞角、火苗、电叉、药罐与冰羽。
  function badge(d,x,y,c) {
    const {r,b,p,l,pair}=d;
    if(c===bee){
      pair(x,()=>{
        p(ink,x,y-1,x+4,y-6,x+7,y-6,x+7,y-1,x+2,y+2);
        p(aqua,x+1,y,x+4,y-4,x+6,y-4,x+5,y-1);
        r(white,x+4,y-4,2);
      });
      b(ink,x-4,y-2,9,8,3);r(gold,x-3,y,7,2);r(sun,x-2,y-1,5);
      r(gold,x-2,y+3,5);r(ink,x,y+5,1,2);
    }else if(c===horn){
      p(ink,x-6,y+5,x-5,y-1,x,y-3,x+5,y-7,x+6,y-2,x+2,y+5);
      p(steel,x-4,y+2,x-4,y,x+1,y-2,x+4,y-5,x+4,y-1,x+1,y+3);
      l(ice,x-3,y+1,x+3,y-3,2);r(white,x+2,y-3,2);
      b(ink,x-6,y+1,11,6);r(red,x-5,y+2,9,3);r(pink,x-4,y+2,7);r(sun,x-2,y+4,3);
    }else if(c===coal){
      p(ink,x-5,y+4,x-6,y-5,x-2,y-2,x+1,y-7,x+3,y-2,x+6,y-4,x+5,y+4,x+2,y+6,x-2,y+6);
      p(red,x-4,y+3,x-4,y-2,x-2,y,x+1,y-4,x+2,y,x+4,y-1,x+4,y+3,x+2,y+5,x-2,y+5);
      p(gold,x-3,y+3,x+1,y-2,x+3,y+3,x+1,y+5,x-1,y+5);r(white,x,y+2,1,2);
    }else if(c===volt){
      p(ink,x-1,y-6,x+6,y-6,x+3,y-2,x+7,y-2,x-3,y+7,x-2,y+2,x-6,y+2);
      p(violet,x,y-5,x+4,y-5,x,y-1,x+5,y-1,x-1,y+4,x,y,x-4,y+1);
      l(aqua,x+1,y-4,x-2,y-1,2);l(aqua,x,y,x+3,y);r(white,x+1,y-4,2);
    }else if(c===bog){
      b(ink,x-5,y-4,11,11,3);b(jade,x-4,y-3,9,9,2);
      b(green,x-4,y,9,6,2);r(lime,x-3,y,7,3);r(mint,x-3,y,4);
      r(white,x-3,y-2,2,4);r(mint,x+1,y+3,2);r(ink,x-3,y-6,7,4);r(lime,x-2,y-5,5);
    }else{
      p(ink,x-6,y+6,x-5,y-1,x-1,y-5,x,y-2,x+6,y-7,x+6,y-1,x+4,y+2,x+6,y+3,x+1,y+6);
      p(azure,x-4,y+5,x-4,y,x-2,y-2,x-1,y,x+5,y-4,x+4,y-1,x+1,y+3,x+3,y+3,x,y+5);
      l(aqua,x-3,y+3,x+3,y-2,2);l(white,x-3,y+3,x+3,y-2);
    }
  }
  function heart(d,x,y,n) {
    const {p,r}=d;
    function fill(c,w){
      p(c,x,y+w,x-w,y,x-w,y-w*.6,x-w*.55,y-w,x,y-w*.55,
        x+w*.55,y-w,x+w,y-w*.6,x+w,y);
    }
    fill(ink,n+2);fill(rose,n);fill('#ff5883',n-1);
    r('#ffa1a7',x-n+2,y-round(n*.55),n-2,2);r(white,x-n+2,y-round(n*.55),2,2);
  }
  function cog(d,x,y,c,n) {
    const {b,r}=d;
    b(ink,x-n,y-n,n*2+1,n*2+1,round(n*.55));
    b(c.shade,x-n+1,y-n+1,n*2-1,n*2-1,round(n*.5));
    b(c.face,x-n+1,y-n+1,n*2-1,n*2-3,round(n*.5));
    r(c.edge,x-round(n/2),y-n+1,n+1);r(white,x-round(n/2),y-n+1,2);
    b(ink,x-n+3,y-n+3,n*2-5,n*2-5,round((n-3)*.5));
  }
  const mounts={pistol:[15,7],sheriff:[9,6],shorty:[8,7],frenzy:[16,6],smg:[21,7],
    knife:[9,15],rifle:[21,6],mg:[18,7],hmg:[18,7],sniper:[6,6],rocket:[7,7]};
  function ionIcon(d,id,c) {
    const {r,b,l,p}=d;
    d.ctx.drawImage(Art.icon(id),0,0);
    if(id==='knife'){
      l(c.face,3,27,11,19,2);l(c.edge,15,13,26,5);
    }else if(id==='rocket'){
      l(c.face,9,18,18,11,3);l(c.edge,9,18,18,11);
    }else{
      const y=id==='shorty'||id==='sheriff'?11:14;
      b(ink,15,y-1,10,6);r(c.face,16,y,8,3);r(c.edge,16,y,8);
      for(const x of [18,21])r(c.shade,x,y+1,1,2);
    }
    badge(d,...mounts[id],c);
  }
  // 二阶装配护木和弹仓。终阶在相同握把上换装专属机头和瞄具。
  function chassisIcon(d,id,c) {
    const {r,b,p,l}=d;
    if(id==='pistol'||id==='sheriff'||id==='shorty'||id==='frenzy'){
      grip(d,7,18,c.face,navy);b(ink,2,10,18,12,3);r(c.shade,4,12,14,8);
    }else stock(d,c.face,c.edge);
    if(id==='mg'||id==='hmg'||id==='smg'){
      b(ink,14,16,11,13,2);r(navy,16,18,7,9);r(c.face,16,21,7,5);
      r(c.edge,17,22,1,4);r(c.shade,20,22,1,4);
    }else if(id==='rifle'||id==='frenzy'){
      p(ink,13,17,20,17,24,26,17,28);l(c.face,16,18,19,24,3);l(c.edge,16,20,18,25);
    }
    if(id==='mg'){
      b(ink,7,19,12,9,3);r(c.shade,8,20,10,6);r(c.face,9,24,8,2);
      for(const x of [9,12,15]){r(ink,x,20,3,4);r(gold,x,20,2,3);}
    }else if(id==='hmg'){
      for(const x of [0,4,8]){b(ink,x,17,6,11);r(gold,x+1,19,3,6);r(white,x+1,19,1,4);r(c.shade,x+1,24,3,2);}
      b(ink,24,8,8,14,2);r(steel,25,9,5,12);r(c.edge,26,9,4,2);r(c.edge,26,19,4);
    }
    const start=id==='shorty'?9:12,end=id==='shorty'?22:18;
    b(ink,12,start,20,end-start,1);
    for(const y of id==='shorty'?[10,17]:[13]){
      r(c.face,14,y,16,3);r(c.edge,17,y,11);r(ink,26,y-1,2,5);r(white,29,y,1,2);
    }
    if(id==='sniper'){
      b(ink,6,6,17,8,2);r(c.shade,7,8,14,3);r(c.edge,8,7,13);
      b(ink,17,4,7,11);r(c.face,19,5,3,8);r(c.glow,21,6,1,5);
    }
    b(ink,5,10,17,11,2);b(c.shade,6,11,15,8);r(c.face,7,11,13,6);r(c.edge,8,11,11);
    r(ink,8,14,11,3);r(c.glow,9,15,9);
    for(const x of [11,15])r(ink,x,14,1,3);
    r(white,7,12,3);r(steel,19,13,1,5);
  }
  function rocketIcon(d,c,full) {
    const {r,b,p,l}=d;
    grip(d,12,18,c.face,dark);
    p(ink,0,11,7,13,11,9,23,9,28,13,28,18,21,21,7,20,0,24);
    p(navy,2,14,9,16,7,18,2,21);r(c.face,2,14,2,6);r(c.edge,2,14,2,2);
    b(ink,6,8,19,15,3);r(c.shade,8,10,15,11);r(c.face,8,10,15,7);r(c.edge,9,10,12,2);
    for(const x of [8,14]){r(ink,x,9,3,13);r(ice,x+1,10,1,5);r(steel,x+1,16,1,4);}
    p(ink,18,7,25,7,32,15,25,23,18,23);
    p(c.face,20,9,24,9,30,15,24,21,20,21);l(c.edge,21,10,27,14,2);
    r(white,20,10,3);r(c.shade,21,18,4,2);
    if(!full){badge(d,12,7,c);return;}
    if(c===horn){
      p(ink,14,10,16,3,24,1,22,7,27,4,26,9);l(red,17,7,20,4,2);l(white,18,6,21,4);
      p(ink,14,20,28,20,23,24,24,28,17,25);l(red,17,22,21,24,2);
      jewel(d,21,15,orange,sun,5);r(white,17,15,8);r(white,21,11,1,8);
    }else if(c===snow){
      for(const k of [1,-1]){
        const a=k>0?16:14;
        p(ink,5,a,3,a+13*k,10,a+9*k,10,a+12*k,20,a+5*k,23,a);
        p(azure,6,a,5,a+10*k,12,a+5*k,12,a+8*k,19,a+4*k,21,a);
        l(aqua,7,a+6*k,14,a+2*k,2);l(white,7,a+6*k,14,a+2*k);
      }
      jewel(d,18,15,blue,aqua,6);
    }else{
      for(const [x,y] of [[10,7],[14,19],[20,8]]){
        b(ink,x-5,y-5,11,11,3);b(green,x-4,y-4,9,9,3);
        b(lime,x-3,y-3,6,6);r(white,x-2,y-3,2,3);
      }
      b(ink,4,12,19,7,2);r(jade,6,13,15,5);
      for(const x of [7,12,17])r(mint,x,14,3,3);
      b(lime,26,3,4,4);r(white,27,4);
    }
  }
  function knifeIcon(d,c,full) {
    const {p,l,r,b,glint}=d;
    l(ink,0,27,9,18,5);l(c.shade,2,27,11,18,3);l(c.edge,2,28,11,19);
    if(full&&c===coal){
      p(ink,7,12,6,2,15,5,21,5,30,1,28,11,31,22,21,20,13,23);
      p(red,10,11,8,5,16,8,21,8,28,4,25,12,29,20,19,17,13,21);
      cog(d,19,12,coal,10);b(red,11,4,17,17,5);b(gold,12,5,15,15,4);b(ink,13,6,13,13,4);
      d.ctx.clearRect(15,9,9,7);d.ctx.clearRect(16,8,7,9);
      l(sun,12,10,17,5,2);l(white,13,9,16,6);l(orange,22,19,26,15,2);
      r(sun,15,3,8);glint(24,6,sun,2);
    }else if(full){
      p(ink,5,18,9,7,29,0,26,7,16,13,30,17,32,24,17,23,10,19);
      p(violet,7,17,11,8,26,3,24,6,13,13,28,18,29,22,18,21,10,17);
      l(aqua,11,9,24,4,2);l(white,11,9,24,4);
      l(lilac,16,18,28,20,2);jewel(d,13,13,violet,aqua,4);
      glint(24,12,aqua,2);
    }else{
      p(ink,7,21,13,9,24,5,31,0,30,12,24,14,26,17,15,22);
      p(c.face,9,20,15,10,24,7,29,4,28,11,21,13,23,16,15,20);
      l(c.edge,13,15,25,8,2);l(white,15,12,27,6);
      p(c.shade,15,20,27,11,20,13,23,16);
      badge(d,10,10,c);
    }
    l(ink,3,14,17,27,4);l(c.face,5,16,17,27,2);l(c.edge,5,16,17,27);
    b(ink,6,17,10,9,3);jewel(d,11,21,c.face,c.glow,4);
  }
  function prototypeIcon(d,id,c) {
    const {b,r,l,p}=d;
    const x=id==='sniper'?10:13;
    if(id==='sheriff'){cog(d,10,16,c,7);jewel(d,10,16,c.face,c.glow,3);}
    if(c===snow||c===bee){
      p(ink,17,14,22,6,31,3,27,11,29,11,25,14);
      l(c.face,21,11,27,6,2);l(c.glow,21,11,27,6);
    }else if(c===volt){
      p(ink,15,17,23,14,31,23,25,21,26,26);l(lilac,19,17,27,22,2);r(aqua,23,19,3);
    }else if(c===horn){
      p(ink,12,20,21,16,29,23,24,22,26,29,21,27);l(red,17,20,23,25,3);l(ice,18,20,24,25);
    }else if(c===bog){
      b(ink,20,17,9,13,3);b(green,21,18,7,10,2);r(lime,22,20,5,6);
      r(mint,22,20,5,2);r(white,22,20,2,5);r(steel,22,27,5);
    }else{
      b(ink,20,6,10,7,2);r(rose,21,7,8,4);
      for(const t of [22,25])l(gold,t,10,t+1,7);
    }
    badge(d,x,7,c);
  }
  function finalIcon(d,id,c) {
    const {p,r,l,b,glint}=d;
    if(id==='pistol'){
      if(c===volt){
        p(ink,3,14,0,3,9,6,13,11,21,9,31,7,26,15,21,15,15,22,8,19);
        p(violet,5,13,3,6,8,8,13,14,27,10,24,13,20,13,15,19,9,17);
        l(lilac,4,7,12,15,2);bolt(d,16,8,6);
        p(ink,20,17,27,17,21,26);p(aqua,22,18,25,18,22,22);
      }else{
        b(ink,3,4,15,16,5);b(green,4,5,13,14,4);b(lime,5,6,10,10,3);
        heart(d,10,11,4);b(ink,20,6,8,18,3);r(jade,21,8,6,13);r(lime,22,12,4,8);
        r(white,22,10,2,5);b(lime,27,3,4,4);r(white,28,4);
      }
    }else if(id==='sheriff'){
      if(c===snow){
        b(ink,15,2,15,11,2);b(azure,16,3,13,9);r(aqua,17,4,10,4);r(white,18,4,8);
        for(const x of [17,25]){r(ink,x,2,3,11);r(ice,x+1,3,1,7);}
        p(ink,6,15,1,3,9,7,14,14);l(aqua,4,7,10,13,2);
        cog(d,11,16,c,7);jewel(d,11,16,azure,frost,4);glint(11,16,frost,3);
      }else{
        p(ink,3,13,1,3,8,7,12,1,16,7,23,3,20,13);
        p(gold,5,11,4,6,9,10,12,4,15,10,20,6,18,11);r(sun,7,10,11);
        cog(d,12,16,c,8);
        p(gold,12,10,14,14,19,14,15,17,16,22,12,19,7,22,9,17,5,14,10,14);
        r(white,11,14,3,3);l(aqua,23,11,29,5,2);
      }
    }else if(id==='shorty'){
      if(c===horn){
        p(ink,8,11,11,4,20,6,29,1,26,9,15,13);
        p(ice,12,9,13,6,20,8,26,5,24,8,15,11);l(white,20,8,25,6);
        p(ink,9,20,27,19,32,28,20,26);l(red,15,22,27,25,2);
        b(ink,4,8,12,16,4);b(red,5,9,10,13,3);
        l(gold,7,11,12,15,2);l(gold,7,19,12,15,2);
      }else{
        p(ink,4,17,2,4,11,8,10,1,24,9,22,14);
        p(azure,6,14,4,7,14,11,13,5,21,10,20,12);l(white,6,8,13,12);
        for(const x of [10,21]){cog(d,x,18,c,7);glint(x,18,aqua,4);}
      }
    }else if(id==='frenzy'){
      if(c===bog){
        for(const x of [4,15]){b(ink,x,3,10,14,3);b(green,x+1,4,8,12,2);
          r(lime,x+2,7,6,6);r(white,x+2,5,2,5);r(mint,x+4,9,3);}
        b(ink,6,11,18,10,3);b(lime,7,12,16,7,2);
        for(const x of [9,17])b(ink,x,13,4,4);
        r(ink,11,17,8,4);for(const x of [12,15,18])r(white,x,18,2,3);
      }else{
        p(ink,3,13,4,6,10,8,14,2,21,8,27,4,24,14);
        l(red,7,9,13,12,3);l(gold,13,6,18,10,3);
        cog(d,17,19,c,10);badge(d,17,19,coal);
      }
    }else if(id==='smg'){
      if(c===bee){
        for(const y of [7,15,21]){
          p(ink,15,y,25,y-2,32,y+1,27,y+4,15,y+5);
          p(gold,17,y+1,25,y,30,y+1,25,y+3,17,y+3);r(ink,23,y,2,4);
        }
        p(ink,6,12,1,4,10,5,13,9,19,1,20,9,13,14);
        l(aqua,5,6,10,10,2);l(frost,13,11,17,6,2);badge(d,10,16,bee);
      }else{
        b(ink,4,4,18,12,3);b(red,6,6,14,8,2);r(pink,7,6,11,2);
        for(const x of [7,11,15])l(ink,x,12,x+3,8,2);
        b(ink,21,8,10,16,2);r(steel,23,9,6,12);r(white,23,9,6,2);
        r(red,23,13,6,4);r(gold,24,13,4);r(ink,25,17,2,7);r(red,27,25,3,2);
      }
    }else if(id==='rifle'){
      if(c===volt){
        for(const y of [6,18]){b(ink,11,y,21,6);r(violet,13,y+1,17,4);r(aqua,14,y+1,15,2);
          r(ink,26,y,2,6);r(white,29,y+1,2);}
        p(ink,2,3,15,9,17,20,7,18);p(violet,5,7,13,10,15,17,8,16);
        bolt(d,12,12,8);
      }else{
        p(ink,3,14,1,4,9,8,10,2,17,7,24,1,22,8,30,6,25,14);
        p(green,5,13,4,7,11,11,12,5,16,10,21,5,20,11,26,9,23,13);
        l(lime,5,9,14,13,2);l(mint,16,11,21,5);jewel(d,15,15,green,lime,6);
        p(ink,20,17,29,17,26,27);l(lime,24,18,26,22,2);
      }
    }else if(id==='mg'){
      if(c===bog){
        l(ink,4,11,18,3,4);l(green,5,12,19,4,2);b(ink,17,2,9,12,2);
        r(lime,19,4,5,8);r(white,19,4,2,5);cog(d,15,19,c,10);
        for(const n of [6,3]){r(lime,15-n,19-n,2*n,2);r(lime,15+n-2,19-n,2,2*n);
          r(lime,15-n,19+n-2,2*n,2);r(lime,15-n,19-n+2,2,2*n-1);}
        r(white,9,13,4);r(mint,14,18,3,3);
      }else{
        b(ink,4,2,6,15);b(ink,20,2,6,15);
        for(const x of [5,21]){r(lilac,x,3,4,11);r(white,x,4,3,2);}
        for(const y of [4,9]){l(aqua,9,y,14,y+3,2);l(aqua,14,y+3,21,y,2);}
        b(ink,9,13,16,16,3);b(violet,10,14,14,14,2);bolt(d,16,20,6);
      }
    }else if(id==='hmg'){
      if(c===snow){
        for(const x of [3,10,17]){
          p(ink,x,14,x,7,x+4,0,x+8,7,x+8,14);
          p(azure,x+1,12,x+1,7,x+4,3,x+6,7,x+6,12);r(white,x+2,6,2,5);
        }
        for(const y of [11,16,21]){b(ink,13,y,19,6);r(azure,15,y+1,16,3);r(frost,16,y+1,12);}
        r(ink,23,11,3,16);r(ice,24,12,1,14);jewel(d,10,17,blue,aqua,7);
      }else{
        for(const [x,y] of [[6,7],[18,6],[25,23]]){
          cog(d,x,y,bee,5);r(aqua,x-1,y-1,3,3);r(white,x-1,y-1,2);
        }
        cog(d,13,18,bee,9);badge(d,13,17,bee);r(gold,8,28,7);r(gold,17,27,3);
      }
    }else if(id==='sniper'){
      if(c===coal){
        p(ink,5,11,1,3,9,6,11,0,17,6,25,1,21,10);
        p(red,7,11,5,6,11,9,12,4,16,9,21,5,19,10);
        cog(d,14,12,coal,8);glint(14,12,sun,5);r(white,13,11,3,3);
        for(const x of [19,24])l(red,x,17,x+4,23,2);
      }else{
        p(ink,10,12,14,5,21,6,31,0,28,8,23,12);
        p(ice,16,10,17,7,21,8,28,4,26,7,22,10);l(white,21,8,27,5);
        b(ink,3,4,14,12,3);b(red,4,5,12,10,2);b(ink,6,6,9,8,2);
        r(gold,7,9,6,2);r(white,9,7,2,6);
        p(ink,12,18,27,18,23,24,20,28);l(red,16,20,20,24,2);
      }
    }
  }
  // 侧视图把枪托、弹仓、瞄具、枪口放在互不遮盖的轮廓带上。枪型决定握把和供弹方式，
  // 十类战术共用辨识物，同组五条路线再分别使用锥口、双管、制退器、涡轮或开叉导轨。
  function crest(d,x,y,c,kind) {
    const {r,b,l,p}=d;
    if(kind===0){
      p(ink,x-6,y,x-10,y-7,x-4,y-7,x,y-4,x+4,y-9,x+9,y-9,x+6,y-1);
      p(c.face,x-5,y-1,x-7,y-6,x-4,y-6,x,y-2,x+5,y-8,x+7,y-8,x+5,y-1);
      l(c.edge,x+1,y-3,x+5,y-7);b(ink,x-3,y-5,7,6,2);r(c.glow,x-2,y-3,5,2);
    }else if(kind===1){
      p(ink,x-7,y,x+3,y-11,x+8,y-11,x+6,y-3,x+1,y+1);
      p(steel,x-4,y-1,x+3,y-9,x+6,y-9,x+5,y-4,x,y);
      l(white,x-3,y-1,x+5,y-9);l(c.edge,x+1,y-2,x+3,y-4);
    }else if(kind===2){
      for(const j of [-1,0,1]){
        const u=x+j*5,t=y-10+Math.abs(j)*3;
        b(ink,u-3,t,7,y-t+1,2);r(c.face,u-2,t+2,4,y-t-2);
        r(white,u-1,t+1,2);r(c.shade,u-2,t+4,4);r(c.edge,u-1,t+2,1,2);
      }
    }else if(kind===3){
      cog(d,x,y-4,c,6);r(white,x-1,y-6,2,4);r(c.glow,x,y-4,3,2);
      r(ink,x-2,y-11,5,2);
    }else if(kind===4){
      b(ink,x-6,y-4,13,5);r(c.face,x-5,y-3,10,2);
      l(ink,x-6,y-10,x+1,y-3,3);l(ink,x+4,y-10,x-2,y-3,3);
      l(c.edge,x-5,y-9,x+1,y-3);l(c.glow,x+5,y-9,x-1,y-3);
      b(ink,x-2,y-7,5,5);r(white,x-1,y-6,3,2);
    }else if(kind===5){
      p(ink,x-8,y-7,x,y-10,x+7,y-7,x+5,y+1,x-6,y+1);
      p(c.face,x-6,y-6,x,y-8,x+5,y-6,x+4,y,x-5,y);
      l(c.edge,x-5,y-6,x,y-8);r(ink,x-4,y-5,8,3);r(c.glow,x-3,y-4,6);
    }else if(kind===6){
      b(ink,x-5,y-8,11,10,2);r(ink,x-2,y-11,5,5);
      b(c.face,x-4,y-7,9,7);r(white,x-1,y-6,3,6);r(white,x-3,y-4,7,2);
      r(c.glow,x-1,y-10,3,2);
    }else if(kind===7){
      b(ink,x-8,y-6,17,6);r(c.shade,x-7,y-5,15,4);
      for(let j=-6;j<=6;j+=4){
        b(ink,x+j-1,y-8,4,9);r(c.edge,x+j,y-7,2,5);r(white,x+j,y-7);
      }
    }else if(kind===8){
      b(ink,x-9,y-7,16,6);r(c.shade,x-8,y-6,13,3);r(c.edge,x-8,y-6,13);
      b(ink,x+3,y-9,6,10);r(c.face,x+4,y-8,3,7);r(c.glow,x+6,y-7,2,5);
      r(ink,x-5,y-3,8,4);r(steel,x-3,y-3,3,2);
    }else{
      for(let j=-5;j<=5;j+=5){
        const h=y-9+Math.round(j/2);
        p(ink,x+j,y,x+j-4,h,x+j+1,h+2,x+j+6,y);
        p(c.face,x+j,y-1,x+j-2,h+2,x+j+1,h+4,x+j+3,y-1);
        r(c.edge,x+j-1,h+3,2,2);
      }
    }
  }
  function muzzleIcon(d,c,v) {
    const {r,b,p,l}=d;
    if(v===0){
      p(ink,22,9,32,14,32,16,22,22);
      p(c.shade,23,11,31,15,23,20);p(c.face,23,11,31,15,23,16);l(white,23,11,28,14);
      r(ink,24,14,4,3);r(c.glow,24,15,4);
    }else if(v===1){
      for(const y of [8,17]){
        b(ink,21,y,11,6);r(c.face,22,y+1,8,3);r(c.edge,23,y+1,6);
        r(ink,27,y+1,1,4);r(c.glow,30,y+2,1,2);
      }
    }else if(v===2){
      b(ink,23,8,9,14,2);r(c.shade,24,10,7,10);r(c.face,24,9,6,9);r(c.edge,24,9,5);
      for(const y of [11,14,17]){r(ink,26,y,5,2);r(c.glow,29,y,2);}
    }else if(v===3){
      cog(d,25,15,c,6);b(ink,23,13,5,5);r(c.glow,24,14,3,3);r(white,24,14);
      for(const x of [24,27])r(ink,x,7,2,3);
    }else{
      p(ink,20,12,31,6,31,11,26,15,31,20,31,25,20,18);
      l(c.face,22,13,28,9,2);l(c.edge,22,13,29,9);
      l(c.face,22,16,29,21,2);l(c.edge,22,16,29,21);r(ink,23,14,9,3);r(c.glow,24,15,7);
    }
  }
  function profile(d,id,c,row,stage) {
    const {r,b,l,p}=d,v=row.model;
    const face=stage===1?steel:c.face,edge=stage===1?sky:c.edge;
    const small=id==='pistol'||id==='sheriff'||id==='shorty'||id==='frenzy';
    if(small)grip(d,id==='pistol'?7:6,18,face,dark);
    else stock(d,face,edge);
    if(id==='rifle'||id==='frenzy'){
      const x=id==='rifle'?14:12;
      p(ink,x,17,x+6,17,x+11,28,x+4,30);l(face,x+2,19,x+6,27,3);l(edge,x+2,20,x+5,27);
    }else if(id==='mg'){
      cog(d,15,24,c,7);r(gold,12,23,7,2);r(white,14,23,2);
    }else if(id==='hmg'){
      for(let x=9;x<23;x+=4){
        b(ink,x-2,18,6,12);r(gold,x,21,2,7);r(white,x,21,1,4);r(rust,x,27,2,2);
      }
    }else if(id==='smg'){
      b(ink,13,19,8,12);r(navy,14,20,6,9);r(face,14,23,6,4);r(edge,15,23,2,3);
    }else if(id==='sniper'){
      l(ink,18,19,14,29,2);l(ink,18,19,21,29,2);l(steel,18,19,21,27);
    }else if(id==='shorty'){
      b(ink,11,17,12,8);r(navy,11,20,11,4);r(edge,13,21,9);
    }
    if(stage>1){
      // 下护木先装上独立供能件，终阶展开过载散热片。
      b(ink,22,20,8,9,2);r(c.face,23,21,6,6);r(c.edge,24,22,4,2);
      r(ink,24,25,4);r(white,24,22,2);
      if(stage===3){
        p(ink,19,21,27,23,31,31,24,29,21,31);
        l(c.face,22,23,26,27,2);l(c.edge,23,23,27,27);
        b(ink,0,6,7,12);r(c.face,1,7,4,8);r(c.edge,1,7,3);r(white,1,8,1,3);
      }
    }
    const left=small?2:5;
    b(ink,left,11,26-left,10,2);r(navy,left+2,12,21-left,7);
    r(face,left+1,12,21-left,5);r(edge,left+2,12,19-left);r(white,left+2,12,4);
    if(id==='shorty'||id==='hmg')r(ink,11,16,13,2);
    if(id==='sniper'){r(ink,19,11,8,3);r(edge,20,12,7);}
    r(ink,8,14,12,4);r(c.glow,9,15,10,2);
    for(let j=0;j<stage;j++)r(ink,11+3*j,14,1,4);
    crest(d,12,12,c,row.form);
    muzzleIcon(d,c,v);
    if(id==='sheriff'){
      cog(d,9,17,c,6);
      for(const [x,y] of [[7,15],[10,15],[8,18]])r(gold,x,y,2,2);
    }else if(id==='shorty'){
      b(ink,3,11,18,11);r(face,4,12,15,3);r(edge,4,12,14);r(c.shade,4,17,15,3);
      r(c.glow,5,17,10);for(const y of [12,17])r(white,16,y,3,2);
    }else if(id==='mg'||id==='hmg'){
      for(const x of [7,11,15,19]){
        b(ink,x-1,13,5,8);r(gold,x,14,3,5);r(white,x,14,2,2);r(rust,x,18,3);
      }
    }else if(id==='sniper'){
      r(ink,6,13,17,6);r(c.shade,7,14,16,3);r(c.glow,8,14,14);
      b(ink,5,12,6,7);r(c.edge,6,13,3,5);r(white,6,13,2,2);
    }else if(id==='smg'||id==='rifle'){
      for(let i=0;i<3;i++){
        const x=8+4*i;
        l(ink,x+2,13,x,17,2);r(c.glow,x,16,2,2);
      }
      if(id==='smg')r(ink,19,15,2,6);
    }else{
      r(ink,6,15,2,5);r(white,6,16);
      for(let j=0;j<stage;j++)r(c.glow,10+j*3,19,2);
    }
  }
  function icon(id,route=0,stage=3) {
    if(!supported(id)||!tier(stage))return Art.icon(id);
    route=index(id,route);
    const key=id+route+stage;
    if(!icons[key]){
      const d=sheet(32),c=pigment(id,route);
      if(route>2)profile(d,id,c,design(id,route),stage);
      else if(!route&&stage===3&&side[id])side[id](d);
      else if(stage===1)ionIcon(d,id,c);
      else if(id==='knife')knifeIcon(d,c,stage===3);
      else if(id==='rocket')rocketIcon(d,c,stage===3);
      else{
        chassisIcon(d,id,c);
        if(stage===2)prototypeIcon(d,id,c);
        else finalIcon(d,id,c);
      }
      icons[key]=d.canvas;
    }
    return icons[key];
  }

  // 远端坐标、近端坐标、开镜时远端高度和近端高度、最大后坐。
  const poses={
    pistol:[149,86,186,110,89,108,6],sheriff:[145,85,187,111,90,110,8],
    shorty:[146,87,187,112,91,111,8],frenzy:[144,86,190,108,89,108,5],
    smg:[143,87,197,111,90,111,4],rifle:[142,85,199,118,89,115,6],
    mg:[141,83,197,116,89,116,5],hmg:[144,88,198,116,94,117,6],
    sniper:[140,82,205,119,89,119,8],rocket:[144,91,195,114,93,116,9]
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
  function cylinder(d,x,y,ammo,c=horn) {
    const {r,b}=d;
    cap(d,x,y,19,19,c.face,c.shade,c.edge,10);
    b(ink,x-16,y-16,33,33,9);b(navy,x-15,y-15,31,30,9);
    for(let j=0;j<6;j++){
      const u=x+[0,10,10,0,-10,-10][j],v=y+[-11,-6,6,11,6,-6][j];
      b(ink,u-5,v-5,11,11,3);r(steel,u-2,v+4,5);
      if(j>=ammo)continue;
      b(rust,u-4,v-4,9,9,3);b(gold,u-4,v-4,8,7,2);
      r(sun,u-2,v-4,4,2);r(white,u-3,v-3,2,2);
      b(brown,u-2,v-2,5,5);r(orange,u-1,v-1,3,3);r(sun,u,v);
    }
    jewel(d,x,y,c.face,c.edge,5);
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

  // 一阶沿用原枪画面。坐标是原枪的后照门中心、开镜高度和固定座的横向距离。
  const sockets={
    pistol:[185,106,102,18],sheriff:[186,106,101,21],shorty:[185,108,102,29],
    frenzy:[191,106,100,18],smg:[199,111,107,22],rifle:[207,107,102,16],
    mg:[202,105,100,19],hmg:[205,105,100,20],sniper:[197,95,99,21],rocket:[201,95,96,18]
  };
  function fitted(d,id,q,n,c,released) {
    const {a}=q,{r,b,l,p,ctx}=d;
    const [x,y,z,gap]=sockets[id];
    Art.drawFitted(ctx,id,a,n,released);
    const u=round(120+(x-120)*(1-a)),v=round(y+(z-y)*a)+round(6*a);
    const t=u+gap;
    b(ink,t-10,v-7,17,14,3);r(c.shade,t-8,v-5,12,10);
    r(c.face,t-8,v-5,12,4);r(c.edge,t-7,v-5,8);r(steel,t-7,v+2,8,2);
    if(c===bee){
      p(ink,t,v-5,t+9,v-17,t+17,v-19,t+15,v-10,t+5,v-2);
      l(aqua,t+4,v-7,t+13,v-15,3);l(white,t+5,v-7,t+12,v-14);
    }else if(c===horn){
      p(ink,t-1,v,t+10,v-8,t+12,v-16,t+16,v-6,t+11,v+6,t,v+8);
      p(ice,t+4,v,t+12,v-10,t+13,v-5,t+9,v+3);l(white,t+7,v-3,t+11,v-7);
    }else if(c===bog){
      b(ink,t-2,v-13,14,23,4);b(jade,t,v-11,10,18,3);
      r(ice,t+2,v-11,6,2);r(lime,t+1,v+5,7,2);
    }else if(c===volt){
      p(ink,t-3,v+6,t+1,v-10,t+16,v-14,t+10,v-5,t+16,v-6,t+5,v+10);
      l(lilac,t+3,v-8,t+11,v-10,2);l(violet,t+7,v+3,t+12,v-3,2);
    }else if(c===snow){
      p(ink,t-3,v+3,t,v-11,t+6,v-8,t+14,v-19,t+15,v-7,t+12,v,t+16,v,t+5,v+8);
      l(azure,t+4,v,t+11,v-12,3);l(frost,t+5,v-1,t+12,v-14,2);r(aqua,t+6,v+2,6,2);
    }else{
      b(ink,t-3,v-10,18,19,5);b(rose,t-1,v-8,14,15,4);r(orange,t,v+1,12,4);
      b(ink,t-1,v-12,7,6,2);b(ink,t+7,v-12,7,6,2);
      r(gold,t+1,v-11,3,2);r(gold,t+9,v-11,3,2);
    }
    badge(d,t+4,v-2,c);
    if(a<.65){
      const m=q.x-2+round(8*(1-a)),h=q.y+1;
      for(const j of [0,5]){
        l(ink,m+j,h+round(j/2),m+j-3,h+6+round(j/2),3);
        l(c.edge,m+j+1,h+round(j/2),m+j-2,h+6+round(j/2));
      }
    }
  }
  function port(d,x,y,c,w,h) {
    const {r,b}=d;
    cap(d,x,y,w,h,c.face,c.shade,c.edge,Math.min(6,h-1));
    b(ink,x-w+4,y-h+5,w*2-7,h*2-9,Math.min(4,h-5));
    r(steel,x-w+7,y+h-6,w*2-13);
  }
  function meter(d,x,y,n,c) {
    const {b,r}=d;
    b(ink,x-18,y-6,37,13,3);r(navy,x-16,y-4,33,9);
    for(let j=0;j<5;j++){
      const t=x-14+j*6;
      r(j<n?c.edge:ink,t,y-3,5,7);r(j<n?white:steel,t,y-3,4,2);
      if(j<n)r(c.face,t,y+2,5,2);
    }
  }
  function twoCaps(d,q,n,c) {
    const {u,v}=q,{b,r}=d;
    for(const k of [-1,1]){
      const t=u+k*14;
      cap(d,t,v,14,14,steel,navy,ice,8);
      cog(d,t,v,c,11);
      if(n>(k>0?1:0)){
        b(c.shade,t-7,v-7,15,15,4);badge(d,t,v,c);r(white,t-5,v-9,7);
      }else{
        r(steel,t-4,v+6,9);r(c.shade,t-6,v+7,13);
      }
    }
    b(ink,u-11,v+12,23,8,2);r(c.face,u-9,v+13,19,4);r(c.edge,u-7,v+13,15);
    for(const t of [-6,0,6])r(ink,u+t-1,v+15,3,3);
  }
  // 从机匣侧面伸出的供能件。二阶用单个组件，终阶把它们并入专属机构。
  function pod(d,x,y,c) {
    const {r,b,l,p}=d;
    if(c===bog){
      vial(d,x,y-15,8,31);return;
    }
    if(c===snow){
      p(ink,x-8,y+10,x-7,y-8,x-2,y-5,x+7,y-20,x+9,y-5,x+6,y-1,
        x+11,y-4,x+8,y+5,x,y+13);
      p(azure,x-6,y+9,x-5,y-4,x-2,y-1,x+6,y-15,x+7,y-6,x+2,y+3,x+8,y,x+6,y+4,x,y+10);
      l(frost,x-4,y+5,x+5,y-11,2);l(white,x-4,y+4,x+4,y-10);l(aqua,x+2,y+6,x+6,y+2,2);return;
    }
    if(c===horn){
      p(ink,x-8,y+11,x-5,y-4,x+3,y-9,x+8,y-19,x+12,y-5,x+9,y+4,x+2,y+12);
      p(steel,x-5,y+9,x-3,y-3,x+4,y-8,x+8,y-13,x+10,y-4,x+7,y+3,x+1,y+10);
      p(ice,x-4,y+6,x-3,y-2,x+4,y-8,x+8,y-13,x+6,y-2,x,y+5);
      l(white,x-2,y-1,x+6,y-9,2);l(ink,x-6,y+4,x+6,y+7,5);l(red,x-5,y+5,x+5,y+8,2);return;
    }
    if(c===bee){
      p(ink,x-7,y+3,x-4,y-11,x+2,y-15,x+11,y-17,x+10,y-7,x+2,y);
      p(azure,x-5,y,x-2,y-10,x+3,y-13,x+9,y-14,x+8,y-8,x+1,y-2);
      l(aqua,x-2,y-4,x+6,y-12,3);l(frost,x-2,y-5,x+5,y-12,2);
      cog(d,x,y+5,c,9);badge(d,x,y+5,c);return;
    }
    if(c===volt){
      p(ink,x-9,y+12,x-7,y-15,x+9,y-13,x+7,y+6,x-1,y+14);
      p(plum,x-7,y+11,x-5,y-13,x+7,y-11,x+5,y+5,x,y+12);
      for(let j=-10;j<9;j+=5){
        l(violet,x-5,y+j,x+5,y+j+2,3);l(lilac,x-5,y+j,x+5,y+j+2);
      }
      bolt(d,x,y,10);return;
    }
    cap(d,x,y,9,14,rose,brown,pink,4);
    r(ink,x-6,y-10,13,20);
    for(let j=-8;j<9;j+=5){r(red,x-5,y+j,11,3);r(gold,x-5,y+j,8,2);r(sun,x-4,y+j,5);}
    ember(d,x,y-9,4);
  }
  function eye(d,x,y,c,n=4) {
    const {r,b}=d;
    b(ink,x-n-3,y-n-3,2*n+7,2*n+7,n+1);
    b(c.face,x-n-1,y-n-1,2*n+3,2*n+3,n);
    b(c.edge,x-n,y-n,2*n+1,2*n+1,n);
    b(ink,x-2,y-3,5,7);r(white,x-2,y-3,3,3);
  }
  function lens(d,q,c) {
    const {u,v,a}=q,{r,l,b}=d;
    const m=u-round((1-a)*9),z=v-17;
    cap(d,m,z,18,18,c.face,c.shade,c.edge,9);
    b(ink,m-15,z-15,31,31,8);b(navy,m-13,z-13,27,27,7);
    b(c.shade,m-12,z-12,24,23,6);b(c.face,m-10,z-10,18,15,5);
    l(c.edge,m-10,z-2,m-3,z-9,3);l(white,m-9,z-4,m-4,z-9,2);
    r(ink,m-12,z,25);r(ink,m,z-12,1,25);r(white,m+7,z+5,2,2);
    return [m,z];
  }
  function skeleton(d,id,q,c) {
    const {x,y,u,v,a}=q,{l,r,b,p}=d;
    if(id==='rifle'||id==='mg'||id==='sniper'){
      rail(d,q,c.face,c.edge,c.glow);
      if(id==='sniper'&&a<.7){
        tube(d,x+21,y-2,9,u-7,v-17,16,navy,c.face,c.edge);
        const m=x+21,z=y-2;
        for(const f of [.1,.42]){
          const t=round(m+(u-m-7)*f),h=round(z+(v-z-17)*f);
          l(ink,t-8,h+4,t-2,h-9,5);l(ink,t-2,h-9,t+7,h-9,5);
          l(c.shade,t-7,h+4,t-1,h-8,3);r(c.shade,t,h-8,8,3);
          l(c.edge,t-7,h+1,t-2,h-8);r(white,t-1,h-8,7);
        }
      }
      if(id==='mg'){
        for(let i=0;i<5;i++){
          const h=u-15-i*5,t=v+3+round(i*i*.55);
          b(ink,h-3,t-2,8,20,2);r(c.face,h-1,t,4,13);r(c.edge,h-1,t,4,7);
          r(white,h-1,t+1,2,4);r(ink,h-2,t+8,6,3);r(steel,h-1,t+8,4);
        }
      }
      return;
    }
    hold(d,q,round(x+(u-x)*.28)-9,v+5,c.shade);
    if(id==='shorty'){
      for(const k of [1,-1]){
        const t=x+9*k,m=u+14*k;
        tube(d,t,y,7,m,v,13,c.shade,c.face,c.edge);
        l(ink,t-6,y,m-10,v-1,4);l(c.glow,t-5,y,m-9,v-1,2);
        for(const f of [.24,.61]){
          const h=round(t+f*(m-t)),z=round(y+f*(v-y));
          l(ink,h-9,z-2,h-5,z-8,4);l(ice,h-8,z-2,h-4,z-7,2);r(ink,h-4,z-8,9,4);r(steel,h-4,z-7,8,2);
        }
      }
      return;
    }
    if(id==='hmg'){
      for(const [i,j] of [[10,-2],[3,-7],[-6,-6],[-10,2],[0,6],[8,6]]){
        tube(d,x+i,y+j,5,u+2*i,v+2*j,8,navy,c.face,c.edge);
        l(ink,x+i-3,y+j,u+2*i-5,v+2*j,4);l(c.glow,x+i-2,y+j+1,u+2*i-4,v+2*j+1,2);
      }
      if(a<.5){
        const m=x+15,t=y+5;
        p(ink,m-17,t-4,m+2,t-14,m+16,t-8,m+12,t+12,m-7,t+15);
        p(c.shade,m-14,t-3,m+2,t-11,m+14,t-7,m+10,t+10,m-6,t+12);
        for(let k=0;k<4;k++)l(c.edge,m-11+5*k,t-2+k,m-8+5*k,t+9,2);
      }
      return;
    }
    if(id==='rocket'){
      tube(d,x,y,11,u,v+8,25,navy,c.face,c.edge);
      tube(d,x+round(7*(1-a)),y+3,12,u,v+8,25,dark,steel,ice);
      const m=round(x+.43*(u-x)),z=y+13;
      tube(d,m,z,17,u,v+10,27,c.shade,c.face,c.edge);
      p(ink,u-26,v+3,u+23,v-8,u+64,v+24,u-14,v+38);
      p(navy,u-24,v+5,u+22,v-5,u+59,v+23,u-12,v+34);
      l(steel,u+18,v-2,u+50,v+22,4);
      if(a<.7)for(let i=0;i<3;i++){
        l(ink,m-14+5*i,z-4+2*i,m-10+5*i,z+4+2*i,3);
        l(c.glow,m-13+5*i,z-4+2*i,m-9+5*i,z+4+2*i);
      }
      return;
    }
    const size=id==='smg'?10:id==='sheriff'?9:7;
    tube(d,x,y,size-1,u,v,size+8,c.shade,c.face,c.edge);
    if(a<.7){
      l(ink,x-size+2,y-1,u-13,v-5,5);l(c.glow,x-size+3,y,u-12,v-4,2);
      for(let i=0;i<(id==='pistol'?2:4);i++){
        l(ink,x+2+i*5,y-3+i*3,x-1+i*5,y+4+i*3,2);
        r(steel,x-1+i*5,y+3+i*3,2,2);
      }
      if(id==='smg')b(ink,x-10,y-5,7,13,2);
      if(id==='frenzy')r(c.glow,x-6,y+3,7,2);
    }
  }
  function prototype(d,id,q,n,c) {
    const {u,v}=q,{b,r,l,p}=d;
    const w={pistol:15,sheriff:19,shorty:26,frenzy:17,smg:21,rifle:19,
      mg:22,hmg:24,sniper:20,rocket:23}[id];
    const z=id==='sniper'?v-12:id==='rocket'?v-8:v-3;
    // 右侧小挂件长成独立动力舱，左侧保留弹链和正常的弹位观察窗。
    port(d,u,v,c,w,13);
    l(ink,u-8,z-10,u+6,z-15,6);l(c.edge,u-6,z-9,u+7,z-14,2);
    pod(d,u+w-1,z,c);
    if(id==='sheriff'){
      cylinder(d,u,v,n,c);return;
    }
    if(id==='shorty'){
      badge(d,u-10,v-15,c);twoCaps(d,q,n,c);return;
    }
    if(id==='sniper'){
      const [x,y]=lens(d,q,c);jewel(d,x,y,c.edge,c.glow,4);return;
    }
    if(id==='rocket'){
      cap(d,u,v-14,13,10,steel,navy,ice,4);badge(d,u,v-14,c);
      meter(d,u,v+3,n,c);return;
    }
    if(id==='hmg'){
      for(const k of [-1,0,1]){
        b(ink,u-21,v-10+k*7,13,7,2);r(c.edge,u-19,v-9+k*7,9,3);r(white,u-18,v-9+k*7,5);
      }
    }
    if(id==='mg'||id==='rifle'||id==='smg'){
      cap(d,u-3,z-10,13,9,steel,dark,ice,4);
      b(ink,u-13,z-15,21,10,3);r(c.edge,u-11,z-11,5,2);r(c.edge,u+1,z-11,5,2);r(white,u-4,z-12,3,3);
    }
    if(id==='frenzy'){
      p(ink,u-18,v-6,u-20,v-23,u-8,v-16,u-3,v-7);
      l(c.edge,u-17,v-17,u-10,v-8,2);
      p(ink,u-16,v+6,u+6,v+8,u-1,v+19,u-7,v+15,u-15,v+21);
      p(c.shade,u-14,v+9,u+3,v+10,u-2,v+16,u-8,v+12,u-13,v+17);
      for(const j of [-11,-6,-1])l(c.glow,u+j,v+10,u+j-1,v+13,2);
    }
    badge(d,u-1,v+1,c);
    for(const k of [-1,1])r(c.glow,u+9*k-1,v,3,4);
  }
  function arcPistol(d,q) {
    const {u,v,x,y,a}=q,{r,b,l,p,pair}=d;
    if(a<.65)bolt(d,x+13,y-1,9);
    port(d,u,v,volt,17,14);
    pair(u,()=>{
      p(ink,u+10,v-8,u+13,v-22,u+24,v-26,u+21,v-12,u+30,v-16,u+25,v+6,u+14,v+16,u+13,v+5);
      p(violet,u+12,v-6,u+15,v-20,u+21,v-22,u+18,v-8,u+27,v-12,u+23,v+5,u+16,v+11,u+16,v+1);
      l(lilac,u+15,v-14,u+19,v-20,2);
      for(let i=0;i<3;i++){
        const z=v-7+5*i;
        l(ink,u+17,z+3,u+25,z-1,3);l(aqua,u+18,z+3,u+24,z,2);
      }
      p(ink,u+6,v+6,u+13,v+3,u+12,v+15,u+6,v+20);
      p(frost,u+8,v+7,u+11,v+6,u+10,v+14,u+8,v+16);
    });
    b(ink,u-9,v-19,19,9,3);r(aqua,u-6,v-16,13,3);r(white,u-2,v-16,5,2);
    cog(d,u,v,volt,12);bolt(d,u,v,9);
  }
  function heartPistol(d,q) {
    const {u,v}=q,{r,b,l,pair}=d;
    pair(u,()=>{
      l(ink,u+6,v+4,u+18,v+11,7);l(lime,u+7,v+5,u+19,v+12,3);
    });
    vial(d,u+19,v-16,8,33);
    b(ink,u-22,v-14,34,31,10);b(jade,u-20,v-12,30,26,9);
    b(green,u-20,v-12,30,22,9);r(lime,u-15,v-10,20,4);
    for(const k of [-1,1])eye(d,u-5+10*k,v-13,bog);
    cog(d,u-5,v+2,bog,13);heart(d,u-5,v+2,8);
    r(white,u-14,v-7,4,2);b(mint,u+14,v-24,5,5);r(white,u+15,v-23,2);
  }
  function hammer(d,q,n) {
    const {u,v,x,y,a}=q,{b,l,r,p,pair}=d;
    if(a<.55){
      l(ink,x-8,y-2,x+7,y-9,6);l(aqua,x-7,y-1,x+8,y-8,3);
      l(white,x-6,y-1,x+7,y-7);
    }
    pair(u,()=>{
      p(ink,u+12,v+5,u+28,v-18,u+36,v-20,u+33,v-3,u+36,v-5,u+31,v+10,u+18,v+15);
      p(azure,u+15,v+5,u+29,v-16,u+34,v-18,u+28,v+3,u+33,v,u+29,v+8,u+19,v+12);
      l(frost,u+19,v+4,u+31,v-13,3);l(aqua,u+23,v+9,u+30,v+3,2);
    });
    cylinder(d,u,v+2,n,snow);
    b(ink,u-21,v-27,43,13,3);b(blue,u-19,v-25,39,9,2);r(azure,u-17,v-25,35,6);
    r(frost,u-16,v-25,32,2);
    for(const k of [-14,14]){
      b(ink,u+k-4,v-29,9,17,2);r(steel,u+k-2,v-27,5,13);r(white,u+k-2,v-27,5,5);
    }
    jewel(d,u,v-20,blue,aqua,6);
  }
  function warrant(d,q,n) {
    const {u,v}=q,{p,r,l,b,pair}=d;
    pair(u,()=>{
      p(ink,u+9,v-12,u+24,v-21,u+22,v-11,u+35,v-7,u+26,v+1,u+29,v+13,u+16,v+9,u+8,v+20);
      p(gold,u+12,v-10,u+21,v-17,u+19,v-9,u+31,v-6,u+23,v,u+26,v+10,u+15,v+6,u+9,v+16);
      l(sun,u+19,v-8,u+28,v-6,2);l(orange,u+21,v,u+25,v+8,2);
      b(ink,u+23,v-7,7,7,2);r(aqua,u+24,v-6,5,5);r(white,u+25,v-6,3,2);
    });
    cylinder(d,u,v+1,n,bee);
    p(ink,u-13,v-14,u-18,v-27,u-7,v-23,u,v-31,u+7,v-23,u+18,v-27,u+13,v-14);
    p(gold,u-11,v-16,u-14,v-23,u-6,v-20,u,v-27,u+6,v-20,u+14,v-23,u+11,v-16);
    r(sun,u-10,v-18,21,2);r(aqua,u-2,v-23,5,5);r(white,u-2,v-23,3,2);
  }
  function ram(d,q,n) {
    const {u,v}=q,{p,r,b,l,pair}=d;
    pair(u,()=>{
      p(ink,u+9,v-6,u+17,v-19,u+27,v-24,u+34,v-32,u+35,v-15,u+27,v,u+21,v+9);
      p(steel,u+12,v-6,u+19,v-18,u+29,v-23,u+32,v-27,u+33,v-15,u+24,v);
      p(ice,u+16,v-9,u+21,v-18,u+29,v-23,u+32,v-27,u+27,v-15,u+20,v-10);
      l(white,u+19,v-14,u+29,v-23,2);
      b(ink,u+23,v-7,15,22,3);b(rose,u+25,v-5,11,18,2);r(red,u+26,v-5,9,12);
      for(const z of [-4,3])l(gold,u+28,v+z,u+33,v+z+4,2);
    });
    twoCaps(d,q,n,horn);
    p(ink,u-15,v-16,u,v-26,u+15,v-16,u+6,v-10,u,v+4,u-6,v-10);
    p(red,u-11,v-16,u,v-23,u+11,v-16,u+4,v-12,u,v,u-4,v-12);
    l(gold,u-8,v-15,u,v-20,2);l(gold,u,v-20,u+8,v-15,2);r(white,u-1,v-18,3,10);
  }
  function tide(d,q,n) {
    const {u,v}=q,{r,p,l,pair,glint}=d;
    pair(u,()=>{
      p(ink,u+4,v-12,u+9,v-27,u+21,v-16,u+36,v-26,u+35,v-14,u+30,v-6,u+41,v-7,u+35,v+6,u+25,v+12);
      p(blue,u+6,v-12,u+10,v-23,u+21,v-12,u+34,v-22,u+33,v-14,u+25,v-3,u+38,v-5,u+33,v+5,u+24,v+9);
      l(azure,u+13,v-13,u+29,v-15,4);l(aqua,u+18,v-11,u+31,v-18,3);
      l(frost,u+18,v-10,u+31,v-18,2);l(aqua,u+27,v+4,u+35,v-2,2);r(white,u+31,v-17,2,3);
    });
    twoCaps(d,q,n,snow);jewel(d,u,v-13,blue,aqua,8);
    glint(u,v-13,frost,4);
  }
  function skull(d,q) {
    const {u,v}=q,{r,b,p,l,pair}=d;
    pair(u,()=>{
      vial(d,u+16,v-28,8,35);
      l(ink,u+19,v+1,u+27,v+11,5);l(lime,u+20,v+2,u+28,v+12,2);
    });
    b(ink,u-21,v-13,43,26,9);b(jade,u-19,v-11,39,23,8);
    b(lime,u-18,v-11,37,19,8);r(mint,u-11,v-10,21,3);
    pair(u,()=>{
      p(ink,u+3,v-2,u+15,v-7,u+13,v+2,u+8,v+5,u+3,v+4);
      r(green,u+7,v-1,4,3);r(white,u+8,v-2,2,2);
      p(ink,u+6,v+5,u+14,v+4,u+11,v+16,u+5,v+20);
      p(mint,u+8,v+7,u+12,v+6,u+10,v+14,u+7,v+16);
    });
    b(ink,u-6,v+6,13,11,2);for(const k of [-4,0,4])r(lime,u+k-1,v+8,3,6);
    r(jade,u-1,v+1,3,4);
  }
  function drum(d,q) {
    const {u,v}=q,{r,b,l,pair}=d;
    pair(u,()=>{
      cog(d,u+16,v-15,coal,9);b(rose,u+12,v-19,9,9,3);r(gold,u+14,v-18,4,3);
      b(ink,u+14,v-5,13,19,3);b(rose,u+16,v-3,9,15,2);
      for(const t of [0,5])r(gold,u+17,v+t,7,3);
    });
    cog(d,u,v,coal,19);
    for(const k of [-1,1]){
      l(orange,u+9*k,v+5,u+3*k,v+12,3);r(white,u+9*k,v-8,3,3);
    }
    ember(d,u,v+7,6);r(white,u-1,v+1,3,4);
    for(const t of [-7,0,7]){
      b(ink,u+t-3,v-24,7,9,2);r(red,u+t-2,v-23,5,6);r(sun,u+t-2,v-23,5,3);
    }
  }
  function needles(d,q) {
    const {u,v,x,y,a}=q,{l,b,p,r,pair}=d;
    if(a<.6)for(const k of [-7,7]){
      tube(d,x,y+k,3,u,v+2*k,6,navy,gold,sun);
      l(ink,x+4,y+k-2,x+1,y+k+3,3);
    }
    pair(u,()=>{
      p(ink,u+11,v-8,u+17,v-23,u+29,v-29,u+28,v-18,u+22,v-9,u+33,v-12,u+28,v+1,u+17,v+7);
      p(azure,u+13,v-8,u+19,v-22,u+27,v-25,u+25,v-17,u+17,v-6,u+30,v-9,u+26,v,u+18,v+4);
      l(aqua,u+17,v-12,u+24,v-22,3);l(frost,u+17,v-12,u+24,v-22,2);
    });
    cap(d,u,v+2,23,13,gold,rust,sun,7);
    for(const i of [-14,0,14]){
      cog(d,u+i,v+3,bee,8);jewel(d,u+i,v+3,orange,sun,4);
    }
    cap(d,u,v-12,13,9,gold,rust,sun,4);
    b(ink,u-10,v-16,21,10,3);
    for(const k of [-1,1]){r(aqua,u+5*k-2,v-14,5,5);r(white,u+5*k-2,v-14,3,2);}
    for(const i of [-8,0,8])r(ink,u+i-2,v+13,5,4);
  }
  function quake(d,q) {
    const {u,v}=q,{r,p,b,l,pair}=d;
    pair(u,()=>{
      b(ink,u+12,v-23,17,29,4);b(rose,u+14,v-21,13,25,2);r(red,u+14,v-19,12,16);
      r(ice,u+15,v-20,10,4);r(sky,u+15,v-15,10,3);
      b(ink,u+10,v-6,23,24,4);b(steel,u+12,v-4,19,20,3);r(ice,u+14,v-4,14,3);
      b(ink,u+14,v+2,14,13,3);r(red,u+16,v+4,10,7);r(ink,u+20,v+7,3,8);
      l(gold,u+14,v-11,u+23,v-6,2);
    });
    port(d,u,v-3,horn,15,14);
    for(const z of [-10,-3]){
      l(pink,u-8,v+z,u,v+z+5,2);l(pink,u,v+z+5,u+8,v+z,2);
    }
    p(ink,u-7,v-12,u,v-29,u+7,v-12);p(ice,u-4,v-14,u,v-24,u+4,v-14);
    r(white,u-1,v-20,2,5);
  }
  function twinRail(d,q) {
    const {x,y,u,v,a}=q,{l,r,p,b,pair}=d;
    for(const k of [1,-1]){
      const t=x+10*k,h=u+17*k;
      tube(d,t,y,4,h,v-3,10,plum,violet,lilac);
      l(ink,t-1,y-3,h-3,v-11,5);l(aqua,t,y-2,h-2,v-10,3);l(frost,t,y-2,h-2,v-10);
      if(a<.7)for(let i=0;i<4;i++){
        const f=.16*i+.22,m=round(t+(h-t)*f),z=round(y+(v-y-6)*f);
        l(ink,m-6,z-2,m-1,z-6,2);
      }
      pod(d,h,v-5,volt);
    }
    port(d,u,v,volt,14,12);
    pair(u,()=>{
      p(ink,u+3,v-8,u+12,v-28,u+22,v-32,u+15,v-17,u+14,v-3);
      p(violet,u+6,v-9,u+13,v-26,u+19,v-29,u+13,v-16,u+12,v-6);
      l(lilac,u+10,v-14,u+15,v-24,2);l(aqua,u+2,v+2,u+9,v-4,2);
      r(white,u+7,v-3,3,2);
    });
    jewel(d,u,v+9,violet,aqua,5);
  }
  function briar(d,q) {
    const {x,y,u,v,a}=q,{r,l,p,pair}=d;
    if(a<.55)for(let j=0;j<3;j++){
      const t=x+9*j,z=y+5*j;
      p(ink,t,z,t+2,z-12,t+9,z-5,t+10,z+4);l(lime,t+2,z-8,t+6,z-2,2);
    }
    pair(u,()=>{
      p(ink,u+7,v-4,u+8,v-21,u+16,v-28,u+15,v-15,u+29,v-31,u+27,v-14,u+36,v-17,u+27,v+1,u+32,v+8,u+14,v+15);
      p(jade,u+10,v-5,u+11,v-19,u+14,v-23,u+13,v-9,u+26,v-25,u+24,v-10,u+32,v-14,u+24,v,u+29,v+7,u+15,v+12);
      p(green,u+12,v-8,u+26,v-25,u+21,v-7,u+31,v-13,u+21,v+1,u+27,v+6,u+14,v+10);
      l(lime,u+13,v-7,u+24,v-22,2);l(mint,u+14,v-8,u+22,v-19);
      l(lime,u+15,v+5,u+26,v-7,2);
    });
    cog(d,u,v-2,bog,16);
    for(const k of [-1,1]){
      l(green,u+k*10,v+5,u-k*7,v-11,3);l(mint,u+k*9,v+4,u-k*8,v-11);
    }
    jewel(d,u,v-3,'#ff4e89','#ffa2b3',7);
    for(const k of [-5,0,5])r(lime,u+k-1,v+9,3,2);
  }
  function winch(d,q) {
    const {u,v}=q,{b,r,l}=d;
    port(d,u,v,bog,23,13);vial(d,u+21,v-23,9,37);
    l(ink,u-11,v-16,u+9,v-29,6);l(green,u-10,v-15,u+10,v-28,3);
    b(ink,u+3,v-30,14,10,3);r(lime,u+5,v-28,10,6);r(white,u+6,v-28,8,2);
    cog(d,u-9,v-3,bog,19);
    const points=[[-1,12],[-8,10],[-13,3],[-12,-6],[-6,-12],[5,-12],[12,-5],[12,4],[6,10],
      [-3,6],[-7,1],[-5,-5],[1,-7],[6,-3],[6,2],[1,4],[-2,0]];
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[t,h]=points[i];
      l(green,u+x-10,v+y-4,u+t-10,v+h-4,4);l(lime,u+x-10,v+y-4,u+t-10,v+h-4,2);
    }
    r(white,u-17,v-15,8,2);r(mint,u-11,v-5,4,3);
  }
  function storm(d,q) {
    const {u,v}=q,{r,b,l,pair}=d;
    pair(u,()=>{
      b(ink,u+12,v-30,11,29,3);r(violet,u+14,v-28,7,25);r(lilac,u+14,v-26,3,19);
      for(let j=-24;j<-6;j+=5){r(ink,u+11,v+j,13,4);r(aqua,u+13,v+j+1,9,2);}
      cog(d,u+17,v-26,volt,7);r(aqua,u+14,v-29,7,7);r(white,u+15,v-29,4,3);
    });
    for(const z of [-24,-16]){
      l(azure,u-12,v+z,u-4,v+z+4,2);l(aqua,u-4,v+z+4,u+4,v+z-3,2);
      l(frost,u+4,v+z-3,u+11,v+z,2);
    }
    port(d,u,v+2,volt,24,13);
    for(let i=-14;i<=10;i+=6){
      l(violet,u+i-3,v-4,u+i+6,v+8,2);l(lilac,u+i-3,v+8,u+i+6,v-4);
    }
    bolt(d,u,v+1,12);
  }
  function array(d,q) {
    const {u,v}=q,{r,b,p,l,glint}=d;
    cap(d,u,v+2,30,15,steel,navy,ice,6);
    for(const k of [-2,-1,0,1,2]){
      const t=u+13*k,z=v-28+Math.abs(k)*4;
      p(ink,t-8,v+7,t-8,z+8,t,z,t+8,z+8,t+8,v+7);
      p(blue,t-6,v+5,t-6,z+8,t,z+3,t+6,z+8,t+6,v+5);
      p(azure,t-6,v+1,t-6,z+8,t,z+3,t+3,z+8,t+1,v+2);
      l(frost,t-4,z+9,t,z+5,2);r(aqua,t-4,z+10,3,v-z-10);
      r(white,t-4,z+9,2,5);b(ink,t-6,v-1,13,12,2);r(steel,t-4,v+1,9,7);
      r(aqua,t-3,v+3,7,3);
    }
    jewel(d,u,v-3,blue,aqua,11);glint(u,v-3,frost,6);
  }
  function satellite(d,q) {
    const {u,v}=q,{b,r,l,p,pair}=d;
    pair(u,()=>{
      l(ink,u+4,v+5,u+26,v-16,6);l(gold,u+5,v+5,u+27,v-16,3);
      p(ink,u+12,v-12,u+12,v-25,u+20,v-18,u+32,v-28,u+32,v-13,u+23,v-6);
      p(aqua,u+14,v-14,u+14,v-21,u+20,v-13,u+30,v-24,u+30,v-15,u+22,v-9);
      l(frost,u+21,v-12,u+28,v-21,2);
      cog(d,u+25,v-8,bee,10);badge(d,u+25,v-8,bee);
      cog(d,u+23,v+10,bee,8);r(aqua,u+20,v+7,7,6);r(white,u+20,v+7,4,3);
    });
    honeycomb(d,u,v);
    b(ink,u-9,v-24,19,10,3);r(gold,u-7,v-22,15,6);
    for(const t of [-5,0,5])r(ink,u+t-1,v-24,3,4);
  }
  function meteor(d,q) {
    const {u,v}=q,{p,r,l,pair,glint}=d;
    pair(u,()=>{
      p(ink,u+5,v-1,u+8,v-24,u+17,v-30,u+17,v-19,u+31,v-28,u+27,v-9,u+34,v-14,u+28,v+1,u+12,v+11);
      p(rose,u+8,v-3,u+10,v-23,u+15,v-26,u+14,v-15,u+28,v-24,u+23,v-5,u+30,v-10,u+25,v,u+13,v+8);
      l(red,u+15,v-3,u+25,v-19,4);l(gold,u+16,v-3,u+25,v-19,2);
      l(orange,u+18,v+3,u+27,v-5,2);
    });
    port(d,u,v+5,coal,22,10);
    const [m,z]=lens(d,q,coal);
    p(ink,m,z-12,m+4,z-4,m+12,z,m+4,z+4,m,z+12,m-4,z+4,m-12,z,m-4,z-4);
    glint(m,z,sun,9);r(white,m-2,z-2,5,5);r(sun,u-7,v+6,15,2);
    for(const k of [18,24])glint(m+k,z-22+k/2,orange,3);
  }
  function sunHorn(d,q) {
    const {u,v}=q,{r,p,l,pair}=d;
    pair(u,()=>{
      p(ink,u+6,v+5,u+14,v-22,u+26,v-31,u+30,v-39,u+34,v-21,u+30,v-8,u+20,v+4);
      p(steel,u+9,v+1,u+16,v-20,u+28,v-30,u+30,v-34,u+32,v-21,u+28,v-9,u+19,v+1);
      p(ice,u+13,v-6,u+17,v-19,u+27,v-28,u+30,v-33,u+27,v-19,u+21,v-10);
      l(white,u+18,v-18,u+28,v-29,2);
      l(ink,u+19,v-5,u+29,v-6,8);l(red,u+20,v-4,u+29,v-5,6);l(gold,u+20,v-4,u+29,v-5,2);
    });
    port(d,u,v+5,horn,22,10);
    const [m,z]=lens(d,q,horn);
    for(let i=-10;i<12;i+=5)r(gold,m+i,z-2,3,5);
    jewel(d,m,z,orange,sun,6);r(white,m-1,z-9,3,19);r(sun,u-7,v+6,15,2);
  }
  function splitRocket(d,q,n) {
    const {u,v}=q,{p,r,l,pair,glint}=d;
    pair(u,()=>{
      p(ink,u+9,v-14,u+22,v-26,u+39,v-31,u+30,v-11,u+40,v-14,u+34,v+11,u+24,v+18,u+10,v+9);
      p(rose,u+12,v-12,u+23,v-24,u+35,v-27,u+26,v-8,u+37,v-11,u+32,v+10,u+24,v+15,u+13,v+7);
      p(red,u+16,v-11,u+24,v-23,u+34,v-26,u+24,v-5,u+35,v-9,u+31,v+3,u+14,v+6);
      l(ice,u+17,v-13,u+32,v-25,2);l(gold,u+20,v+5,u+31,v-5,3);
      r(pink,u+24,v+8,7,2);
    });
    cap(d,u,v-4,20,19,red,rose,pink,7);
    p(ink,u,v-25,u+5,v-14,u+15,v-17,u+10,v-6,u+16,v,u+6,v-1,
      u,v+5,u-6,v-1,u-16,v,u-10,v-6,u-15,v-17,u-5,v-14);
    p(orange,u,v-21,u+4,v-11,u+11,v-14,u+7,v-6,u+11,v-2,u+5,v-4,
      u,v+2,u-5,v-4,u-11,v-2,u-7,v-6,u-11,v-14,u-4,v-11);
    jewel(d,u,v-8,orange,gold,7);glint(u,v-8,sun,8);
    r(white,u-2,v-10,5,5);meter(d,u,v+10,n,horn);
  }
  function iceRocket(d,q,n) {
    const {u,v}=q,{p,l,r,pair,glint}=d;
    pair(u,()=>{
      p(ink,u+5,v-14,u+17,v-32,u+19,v-20,u+37,v-33,u+35,v-17,u+29,v-8,
        u+41,v-15,u+37,v-1,u+24,v+9,u+32,v+10,u+19,v+17,u+10,v+8);
      p(blue,u+8,v-12,u+16,v-27,u+17,v-16,u+35,v-29,u+32,v-18,u+23,v-4,
        u+38,v-11,u+35,v-2,u+20,v+8,u+27,v+11,u+19,v+14,u+12,v+7);
      l(azure,u+14,v-5,u+30,v-22,4);l(frost,u+14,v-6,u+31,v-23,2);
      l(aqua,u+21,v+3,u+34,v-6,3);l(white,u+23,v+2,u+34,v-6);
      r(white,u+16,v-23,2,4);
    });
    cog(d,u,v-7,snow,17);
    for(const k of [-1,1]){
      l(azure,u-10,v-7-6*k,u+10,v-7+6*k,2);
      l(frost,u-10,v-7-6*k,u+10,v-7+6*k);
      l(aqua,u-4,v-7+10*k,u,v-7+6*k,2);l(aqua,u+4,v-7+10*k,u,v-7+6*k,2);
    }
    r(frost,u-1,v-19,3,24);jewel(d,u,v-7,blue,aqua,5);glint(u,v-7,frost,3);
    meter(d,u,v+10,n,snow);
  }
  function gasRocket(d,q,n) {
    const {u,v}=q,{r,b,pair}=d;
    pair(u,()=>{
      vial(d,u+26,v-24,10,39);
      eye(d,u+11,v-18,bog,7);
      b(lime,u+18,v-29,5,5);r(white,u+19,v-28,2,2);
    });
    cap(d,u,v+2,19,18,green,jade,mint,9);b(lime,u-16,v-12,33,15,5);
    b(ink,u-13,v-7,27,11,4);b(jade,u-10,v-5,21,7,2);
    for(const t of [-6,0,6]){r(lime,u+t-1,v-4,3,5);r(white,u+t-1,v-4,3,2);}
    for(const t of [-4,4])r(jade,u+t-1,v-10,3,2);
    meter(d,u,v+10,n,bog);
  }
  // 近端两个挂点在开镜时向外分开，保证中央视野。战术机关在右，五类前机件在左。
  const receiver={pistol:14,sheriff:19,shorty:25,frenzy:16,smg:18,rifle:19,mg:22,hmg:23,sniper:19};
  function bracket(q,id,stage) {
    const w=receiver[id],left=q.u-w-4-stage*2;
    // 腰射时左侧机件高出护木；举枪经过准星前平滑压到视线下方。
    const rise=clamp((left-139)/20),high=84-stage*2;
    return {w,left,y:round(100+(high-100)*rise),
      x:Math.max(144,Math.min(224,q.u+w+stage*2+(id==='sheriff'?9:0))),z:q.v-8-stage*5};
  }
  function rotor(d,x,y,c,theta,n) {
    const {p,l,b}=d;
    for(let k=0;k<n;k++){
      const a=theta+k*Math.PI*2/n;
      const xy=(t,u)=>[round(x+t*Math.cos(a)-u*Math.sin(a)),round(y+t*Math.sin(a)+u*Math.cos(a))];
      p(ink,...xy(1,-3),...xy(12,-5),...xy(15,2),...xy(4,5));
      p(c.face,...xy(3,-1),...xy(11,-3),...xy(13,1),...xy(3,3));
      l(c.edge,...xy(5,-1),...xy(10,-3));l(white,...xy(10,-1),...xy(11,1));
    }
    b(ink,x-5,y-5,11,11,3);b(c.edge,x-3,y-3,7,7,2);rivet(d,x,y);
  }
  function rivet(d,x,y) {
    d.b(ink,x-2,y-2,5,5);
    d.r(steel,x-1,y-1,3,3);
    d.r(white,x-1,y-1,2);
  }
  function gadget(d,x,y,c,form) {
    const {r,l,b,p,pair}=d;
    if(form===0){
      // 追踪蜂翼。中间的小镜头负责标记旁敌。
      pair(x,()=>{
        p(ink,x,y+1,x+3,y-14,x+14,y-20,x+12,y-6,x+5,y+1);
        p(c.face,x+2,y-2,x+5,y-13,x+12,y-17,x+10,y-7);
        l(c.edge,x+4,y-5,x+10,y-14,2);l(white,x+5,y-11,x+10,y-15);
        b(ink,x+6,y+1,8,12,3);r(c.shade,x+7,y+3,5,8);r(c.edge,x+8,y+3,4,4);
      });
      eye(d,x,y,c,6);r(c.glow,x-2,y+9,5,2);
    }else if(form===1){
      // 锻造矛尖和双刃倒刺。
      p(ink,x-13,y+9,x-8,y-9,x-4,y-5,x+9,y-24,x+12,y-4,x+8,y+1,x+14,y-1,x+6,y+13);
      p(steel,x-10,y+8,x-7,y-5,x-4,y-2,x+8,y-18,x+10,y-4,x+3,y+5,x+10,y+2,x+4,y+11);
      p(ice,x-7,y+7,x+8,y-18,x+5,y-5,x-2,y+8);
      l(white,x-6,y+5,x+7,y-15);l(c.glow,x+2,y+1,x+7,y-7,2);
      l(ink,x-8,y+4,x+5,y+8,6);l(c.face,x-7,y+5,x+6,y+9,3);rivet(d,x,y+8);
    }else if(form===2){
      // 三联发射巢，弹头高低错开。
      for(const col of [-1,1,0]){
        const u=x+col*9,v=y+(col?0:-7);
        cap(d,u,v,6,13,steel,navy,sky,4);
        b(ink,u-4,v-8,9,14,2);r(c.shade,u-3,v-7,7,11);
        r(c.face,u-2,v-6,5,8);r(c.glow,u-2,v-6,5,3);r(white,u-1,v-6,2,2);
        r(ink,u-4,v+6,9,2);r(c.edge,u-3,v+9,6);
      }
    }else if(form===3){
      // 发条计时器，圆盘上保留两根可辨的指针。
      b(ink,x-4,y-19,9,8,2);r(c.face,x-2,y-17,5,5);r(c.edge,x-2,y-17,5);
      l(ink,x-12,y-13,x-7,y-8,5);l(steel,x-11,y-12,x-6,y-7,2);
      cog(d,x,y,c,14);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        r(j%2?c.edge:white,x+9*Math.cos(a)-1,y+9*Math.sin(a)-1,2,2);
      }
      l(c.glow,x,y,x-4,y-6,2);l(white,x,y,x+6,y-3,2);rivet(d,x,y);
    }else if(form===4){
      cog(d,x,y,c,10);
      r(ink,x-1,y+11,3,8);r(c.edge,x,y+12,1,5);
    }else if(form===5){
      // 整块盾面与视窗。
      p(ink,x-14,y-11,x,y-17,x+14,y-11,x+12,y+7,x,y+17,x-12,y+7);
      p(c.shade,x-12,y-10,x,y-15,x+12,y-10,x+10,y+5,x,y+14,x-10,y+5);
      p(c.face,x-11,y-8,x,y-14,x+10,y-9,x+8,y+3,x,y+11,x-9,y+3);
      p(c.edge,x-10,y-7,x,y-13,x,y+9,x-8,y+3);l(white,x-9,y-8,x-1,y-12,2);
      b(ink,x-9,y-5,19,8,2);r(c.glow,x-7,y-3,15,3);r(white,x-6,y-3,7);
      rivet(d,x,y+6);
    }else if(form===6){
      // 急救电池。十字与两侧接脚相连。
      cap(d,x,y,10,13,c.face,c.shade,c.edge,5);
      b(ink,x-4,y-18,9,7);r(c.glow,x-2,y-16,5,3);
      for(const sign of [-1,1]){
        b(ink,x+sign*11-2,y-5,6,15,2);r(steel,x+sign*11,y-3,3,11);r(white,x+sign*11,y-3,2,3);
      }
      r(ink,x-4,y-9,9,17);r(ink,x-8,y-5,17,9);
      r(white,x-2,y-7,5,13);r(white,x-6,y-3,13,5);r(c.glow,x-4,y-2,9,3);
    }else if(form===7){
      for(let i=0;i<3;i++){
        const u=x-10+i*9;
        cap(d,u,y,5,11,steel,dark,ice,3);
        for(let j=-7;j<8;j+=4){
          l(ink,u-3,y+j,u+1,y+j-2,3);
          l(c.face,u-3,y+j,u+1,y+j-2,2);r(c.edge,u-2,y+j,3);
        }
        r(c.glow,u-1,y-10,3,2);
      }
      bolt(d,x,y,9);
    }else if(form===8){
      b(ink,x-13,y-14,25,27,6);b(c.shade,x-11,y-12,21,23,5);
      b(ink,x-15,y-5,31,11,3);r(steel,x-13,y-3,27,6);
      eye(d,x,y,c,9);l(white,x-6,y-2,x-2,y-6,2);
      r(ink,x-4,y-17,9,5);r(c.edge,x-3,y-16,7,2);
    }else{
      // 三枚朝后的推进翼。
      for(let i=0;i<3;i++){
        const v=y-12+i*9;
        p(ink,x-13,v+5,x+15,v-10,x+9,v+5,x-7,v+12);
        p(c.face,x-9,v+5,x+11,v-6,x+7,v+4,x-5,v+9);
        l(c.edge,x-6,v+4,x+10,v-5,2);l(white,x+2,v-1,x+9,v-5);
        l(c.shade,x-5,v+7,x+5,v+2,2);
      }
    }
  }
  function muzzleRig(d,x,y,c,v) {
    const {p,r,l,b}=d;
    if(v===0){
      p(ink,x-13,y-18,x+7,y-4,x+10,y+12,x-6,y+5);
      p(c.shade,x-10,y-13,x+5,y-3,x+7,y+9,x-4,y+3);
      p(c.face,x-10,y-13,x+5,y-3,x+7,y+7,x-4,y);
      l(white,x-9,y-12,x+4,y-3);l(c.edge,x-5,y-5,x+1,y,2);
      l(ink,x-7,y+2,x+2,y+7,5);l(c.glow,x-6,y+3,x+2,y+8,2);
    }else if(v===1){
      for(const i of [-1,1]){
        const u=x+i*6;
        cap(d,u,y,5,13,c.face,c.shade,c.edge,3);
        r(ink,u-3,y-9,7,15);r(c.glow,u-1,y-8,3,12);
        r(white,u-1,y-7,2,5);r(steel,u-2,y+7,5,2);
      }
    }else if(v===2){
      cap(d,x,y,12,11,c.face,c.shade,c.edge,3);
      for(let i=0;i<3;i++){
        const v=y-7+i*5;
        b(ink,x-10,v,19,5);r(steel,x-8,v+1,14,3);r(c.glow,x-8,v+1,9,2);
        r(white,x-8,v+1,4);
      }
      r(ink,x-12,y-7,2,15);r(c.edge,x-11,y-6,1,13);
    }else if(v===3){
      cog(d,x,y,c,13);
    }else{
      cap(d,x,y,6,8,c.face,dark,c.edge,3);
      for(let j=0;j<2;j++){
        const flip=j?-1:1;
        p(ink,x+8,y+5*flip,x-6,y+3*flip,x-15,y+18*flip,x+4,y+13*flip);
        p(c.face,x+6,y+7*flip,x-5,y+5*flip,x-11,y+15*flip,x+3,y+11*flip);
        l(c.edge,x-9,y+13*flip,x,y+8*flip,2);r(white,x-6,y+11*flip,2);
      }
      b(ink,x-12,y-3,20,7,2);r(c.glow,x-10,y-1,17,3);r(white,x-8,y-1,10);
    }
  }
  function casing(d,id,q,n,c,stage) {
    const {u,v}=q,{b,r,p,l,pair}=d,w=receiver[id];
    const light=stage===1?sky:c.edge,face=stage===1?steel:c.face;
    if(id==='sheriff'){
      cylinder(d,u,v,n,c);
      if(stage>1)cap(d,u,v-20,8,4,face,c.shade,light,2);
      return;
    }
    if(id==='shorty'){
      twoCaps(d,q,n,c);
      if(stage>1)jewel(d,u,v-13,c.face,c.edge,5);
      return;
    }
    port(d,u,v,c,w,13);
    if(id==='sniper'){
      lens(d,q,c);
      if(stage>1){
        b(ink,u-12,v+4,26,9,2);r(c.glow,u-9,v+6,19,3);r(white,u-9,v+6,8);
      }
      return;
    }
    if(id==='pistol'){
      b(ink,u-9,v-18,19,10,2);r(face,u-7,v-16,15,6);
      r(ink,u-3,v-18,7,7);r(c.glow,u-1,v-15,3,3);
    }
    if(id==='frenzy'){
      pair(u,()=>{
        p(ink,u+2,v-10,u+13,v-25,u+16,v-8);
        p(face,u+5,v-11,u+12,v-20,u+14,v-10);
        l(c.glow,u+7,v-11,u+12,v-18);
      });
      for(let i=0;i<4;i++)l(c.edge,u-11+i*6,v-4,u-7+i*6,v+4,2);
    }else if(id==='mg'||id==='hmg'){
      const count=id==='mg'?3:4;
      for(let i=0;i<count;i++){
        const x=u-(count-1)*4+8*i;
        cap(d,x,v-4,5,id==='mg'?10:13,face,c.shade,light,3);
        r(ink,x-3,v-9,7,12);r(c.glow,x-2,v-8,4,9);r(white,x-2,v-8,2,5);
      }
      b(ink,u-15,v+6,31,8,2);r(steel,u-13,v+8,27,3);r(c.edge,u-9,v+8,16);
    }else if(id==='smg'){
      b(ink,u-13,v-19,27,12,3);r(navy,u-11,v-17,23,8);
      for(let j=-1;j<2;j++)r(c.glow,u+8*j-2,v-15,5,4);
      for(let j=0;j<5;j++)r(j%2?c.glow:c.face,u-11+j*5,v-4,3,9);
    }else if(id==='rifle'){
      cap(d,u,v-13,14,9,navy,dark,light,5);
      b(ink,u-11,v-19,23,12,3);r(c.glow,u-9,v-14,6,2);r(c.glow,u+4,v-14,6,2);
      r(white,u-1,v-17,3,6);r(c.edge,u-3,v-15,7,2);
      for(let j=0;j<2;j++){
        const y=v+2+j*5;
        l(face,u-7,y+2,u,y-2,2);l(face,u,y-2,u+7,y+2,2);
      }
    }
    if(stage===3)badge(d,u,v+1,c);
    else if(id==='pistol'||id==='rifle')jewel(d,u,v+1,face,c.glow,4);
  }
  function customArm(d,id,q,n,c,row,stage) {
    const {u,v}=q,{r,l,b,p,pair}=d;
    const {x,y,z,w,left}=bracket(q,id,stage);
    const frame=stage===1?{face:steel,shade:navy,edge:ice,glow:c.edge}:c;
    skeleton(d,id,q,frame);
    // 二阶打开下方装甲。终阶从右侧机构到枪管形成完整回路和可折叠的副翼。
    if(stage>1){
      pair(u,()=>{
        const t=u+w+5;
        p(ink,u+w-6,v-4,t+6,v-2,t+10,v+13,t-1,v+20,u+w-8,v+10);
        p(c.shade,u+w-4,v-2,t+5,v,t+7,v+12,t,v+16,u+w-6,v+9);
        l(c.edge,u+w,v+2,t+1,v+12,3);l(white,u+w,v+2,t,v+9);
      });
    }
    if(stage===3){
      const a=round(q.x+(u-q.x)*.36),h=round(q.y+(v-q.y)*.36);
      if(q.a<.75){
        l(ink,a-6,h+4,left,y+5,6);l(c.face,a-5,h+5,left,y+6,4);
        l(c.glow,a-4,h+5,left,y+6,2);
      }
      pair(u,()=>{
        const m=u+w+3;
        p(ink,m-11,v+2,m-3,v-19,m+11,v-27,m+9,v-8,m+18,v-10,m+12,v+7,m,v+13);
        p(c.shade,m-8,v+1,m-2,v-17,m+9,v-23,m+6,v-5,m+14,v-7,m+10,v+5,m,v+11);
        l(c.face,m-4,v+3,m+7,v-18,3);l(c.edge,m-2,v-2,m+7,v-20);
        l(white,m+2,v-14,m+7,v-19);l(c.glow,m+1,v+8,m+10,v-4,2);
      });
    }
    for(const [rx,ry] of [[left,y],[x,z]]){
      l(ink,u-3,v-5,rx-3,ry-2,10);l(steel,u,v-3,rx-1,ry,6);
      l(c.edge,u,v-3,rx,ry,2);rivet(d,rx,ry);
    }
    casing(d,id,q,n,c,stage);
    muzzleRig(d,left,y,c,row.model);
    gadget(d,x,z,c,row.form);
    if(stage===3){
      b(ink,u-10,v+11,21,6,2);
      for(const t of [-1,0,1])r(c.glow,u+t*6-2,v+13,5,2);
    }
  }
  // 活动件独立叠在固定枪身上，射击驱动棘轮、转子、脉冲灯；不会按每一帧分配枪身缓存。
  function movingParts(id,q,row,stage,dx,dy,kick,ammo) {
    const c=pigment(id,row.route),{x,z,y,left}=bracket(q,id,stage),{r,l,b}=out;
    const t=x+dx,v=z+dy,m=left+dx,h=y+dy;
    const step=Math.floor(kick*6),turn=(ammo||0)%6*Math.PI/3+kick*1.2;
    if(row.form===3){
      l(ink,t-1,v-1,t+8*Math.cos(turn)-1,v+8*Math.sin(turn)-1,3);
      l(c.glow,t,v,t+8*Math.cos(turn),v+8*Math.sin(turn));
    }
    if(row.form===4)rotor(out,t,v,c,turn,4);
    if(row.model===3)rotor(out,m,h,c,-turn,3);
    if(!step)return;
    const pulse=step>3?white:c.glow;
    if(row.form===0||row.form===8){
      b(c.glow,t-4,v-4,9,9,3);r(pulse,t-1,v-3,3,7);
    }else if(row.form===2||row.form===7){
      const at=t+9*(((ammo||0)+step)%3-1);
      out.glint(at,v-8,pulse,4);
    }else if(row.form===9){
      for(const i of [-1,0,1])l(pulse,t+5,v+i*9,t+10+step,v-4+i*9,2);
    }else if(row.form!==3&&row.form!==4){
      out.glint(t+3,v-3,pulse,step+1);
    }
    if(row.model!==3){
      for(let j=0;j<3;j++)r(j<step?pulse:c.face,m-6+j*5,h+5-step,3,2);
    }
  }
  const finalArms={
    pistol:[queen,arcPistol,heartPistol],sheriff:[verdict,hammer,warrant],shorty:[furnace,ram,tide],
    frenzy:[wolf,skull,drum],smg:[marsh,needles,quake],rifle:[spear,twinRail,briar],
    mg:[hive,winch,storm],hmg:[core,array,satellite],sniper:[prism,meteor,sunHorn],
    rocket:[splitRocket,iceRocket,gasRocket]
  };
  const chambers={sheriff:6,shorty:2,rocket:5};
  const out=sheet(240,135);
  // 三种挥刀共用手腕轨迹。旋刃围着镂空的圆环转动，飞刃在最远处脱离手柄。
  function fireWheel(d,x,y,f) {
    const {l,p}=d;
    const at=(angle,r)=>[round(x+r*Math.cos(angle)),round(y+r*Math.sin(angle))];
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8+f*3,b=a+Math.PI/8;
      p(ink,...at(a,9),...at(a,19),...at(b,19),...at(b,9));
      p(i%4?orange:red,...at(a,11),...at(a,17),...at(b,17),...at(b,11));
      l(sun,...at(a,14),...at(b,14),2);l(white,...at(a,12),...at(b,12));
      if(i%4===0){
        p(ink,...at(a,18),...at(a+.38,25),...at(a+.3,17),...at(a+.75,15));
        p(red,...at(a+.1,18),...at(a+.33,22),...at(a+.25,16),...at(a+.62,16));
        l(gold,...at(a+.1,17),...at(a+.3,20),2);
      }
    }
  }
  function slash(d,f,c,stage) {
    const {p,b,l,r,glint}=d;
    const x=round(176-42*f),y=round(104+8*f),dx=round(130-72*f)-x,dy=round(73+35*Math.sqrt(f))-y;
    const point=(t,w)=>[round(x+(dx*t-dy*w)/60),round(y+(dy*t+dx*w)/60)];
    function edge(color,...pts) {
      const coords=[];
      for(let i=0;i<pts.length;i+=2)coords.push(...point(pts[i],pts[i+1]));
      p(color,...coords);
    }
    if(f>.16){
      const t=round(133-72*f),z=round(80+16*f);
      if(c===volt){
        p(violet,t-4,z+8,t+26,z-5,t+23,z,t+61,z-8,t+53,z-2,t+89,z-6,
          t+43,z+5,t+48,z,t+15,z+8,t+19,z+4);
        l(aqua,t+3,z+6,t+21,z-1,2);l(frost,t+21,z+3,t+50,z-3,2);
        bolt(d,t+66,z+2,6);
      }else{
        p(c.face,t-8,z+7,t+19,z-6,t+47,z-10,t+89,z-7,t+42,z-5,t+15,z+1);
        p(c.edge,t-5,z+7,t+16,z-3,t+59,z-7,t+43,z-5,t+14,z+2);
        glint(t+56,z-6,c.glow,3);if(c===coal)ember(d,t+34,z+6,4);
      }
    }
    paw(d,x+18,y+18,false);
    edge(ink,-29,-6,3,-6,3,6,-29,6);edge(navy,-28,-3,1,-3,1,3,-28,3);
    if(stage===3&&c===coal){
      const h=round(152-74*f),z=round(82+27*Math.sqrt(f)+8*Math.sin(f*Math.PI));
      const angle=Math.atan2(y-z,x-h);
      const ax=h+round(13*Math.cos(angle)),ay=z+round(13*Math.sin(angle));
      l(ink,x-3,y-3,ax-3,ay-3,8);l(orange,x-1,y-1,ax-1,ay-1,4);
      fireWheel(d,h,z,f);
    }else if(stage===3){
      const t=round(34+f*13),w=round(-8*f);
      edge(ink,t-14,w-6,t+10,w-15,t+31,w-8,t+6,w-3,t+15,w+15,t+10,w+23,t-11,w+9);
      edge(violet,t-11,w-5,t+10,w-13,t+25,w-9,t+2,w-4,t+13,w+14,t+10,w+19,t-9,w+8);
      edge(aqua,t-7,w-5,t+10,w-11,t+22,w-9,t-2,w-5,t+11,w+15,t+8,w+14);
      l(white,...point(t-4,w-5),...point(t+11,w-10),2);
      l(lilac,...point(t-5,w+4),...point(t+10,w+17),2);
      cog(d,...point(t-4,w),volt,10);bolt(d,...point(t-4,w),8);
    }else{
      const width=stage===1?8:11;
      edge(ink,-1,-width,42,-width,62,2,43,width,-1,width);
      edge(steel,1,2,56,1,42,width-2,1,width-2);
      edge(stage===1?ice:c.face,1,-width+2,42,-width+2,57,1,1,3);
      l(white,...point(2,-width+2),...point(42,-width+2),2);
      l(c.edge,...point(7,1),...point(49,1),2);
      if(stage===2){
        if(c===snow){
          for(const t of [13,25,37]){
            edge(ink,t,6,t+15,5,t+7,17,t+4,20);
            edge(aqua,t+3,7,t+12,6,t+6,16);l(white,...point(t+3,7),...point(t+9,7));
          }
        }else if(c===coal){
          for(const t of [10,23,36]){
            edge(ink,t,-7,t+5,-17,t+10,-8,t+15,-11,t+10,-1);
            edge(red,t+2,-7,t+5,-13,t+10,-5,t+8,-2);
            l(gold,...point(t+5,-8),...point(t+9,-3),2);
          }
        }else{
          edge(ink,6,6,17,4,38,7,33,12,47,11,28,20,19,12);
          edge(violet,12,6,29,8,25,13,36,13,28,17,20,10);
          l(aqua,...point(16,6),...point(28,15),2);bolt(d,...point(29,-2),7);
        }
      }
    }
    const wing=stage===1?15:21;
    edge(ink,-4,-wing,4,-wing,6,-4,6,4,4,wing,-4,wing);
    edge(stage===1?orange:c.face,-2,-wing+2,2,-wing+2,3,0,2,wing-2,-2,wing-2);
    l(stage===1?sun:c.edge,...point(2,-wing+2),...point(2,wing-2));
    if(stage===1){
      if(c===snow){
        edge(ink,-3,12,6,11,16,19,5,19,-3,16);
        edge(azure,0,13,6,13,11,17,5,17,0,15);
        l(white,...point(3,14),...point(10,17),2);
      }else if(c===coal){
        const [t,z]=point(0,-15);cog(d,t,z,coal,7);ember(d,t,z+3,3);
      }else{
        edge(ink,-2,10,11,15,5,17,13,24,-2,19);
        edge(violet,0,13,7,15,3,17,8,21,0,18);
        l(aqua,...point(0,14),...point(4,19),2);
      }
    }else cog(d,x,y,c,10);
    badge(d,x,y,c);
    b(ink,x+2,y+5,25,19,6);b(rust,x+4,y+7,21,15,5);b(orange,x+4,y+7,18,12,4);
    r(gold,x+8,y+7,10,3);for(const a of [7,13])l(rust,x+a,y+10,x+a+3,y+13,2);
    l(ink,x-3,y+6,x+5,y+14,5);l(orange,x-2,y+7,x+6,y+15,3);
  }
  // 外观按需绘制。姿势和弹匣分别复用固定数量的透明画布，后坐、装填时钟不进入键。
  function take(cache,key,limit,w,h) {
    let d;
    if(cache.size===limit){
      const first=cache.keys().next().value;
      d=cache.get(first);cache.delete(first);
      d.ctx.clearRect(0,0,w,h);
    }else d=sheet(w,h);
    cache.set(key,d);
    return d;
  }
  function classic(id,route,stage) {
    return stage===3&&route===0&&id!=='rocket';
  }
  function layer(id,q,n,f,route,stage,released) {
    const key=id+route+stage+'/'+(q?q.a:f)+'/'+n+(released?'/free':'');
    if(layers.has(key))return layers.get(key).canvas;
    const d=take(layers,key,48,240,145),c=pigment(id,route);
    if(route>2)customArm(d,id,q,n,c,design(id,route),stage);
    else if(id==='knife'){
      if(classic(id,route,stage))moon(d,f);
      else slash(d,f,c,stage);
    }else if(stage===1)fitted(d,id,q,n,c,released);
    else{
      if(!classic(id,route,stage))skeleton(d,id,q,c);
      if(stage===2)prototype(d,id,q,n,c);
      else finalArms[id][route](d,q,n);
    }
    return d.canvas;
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
  function reloadPart(d,id,n,c,stage) {
    const {b,l,p,r}=d,x=48,y=9;
    paw(d,x-5,y+31,true);
    if(id==='sheriff'){
      cylinder(d,x,y+15,n,c);return;
    }
    if(id==='shorty'){
      for(let i=0;i<n;i++){
        const t=x-8+16*i,z=y+3*i;
        b(ink,t-8,z,16,31,3);r(c.shade,t-6,z+2,12,27);r(c.face,t-5,z+2,10,22);
        r(c.edge,t-5,z+3,3,17);r(white,t-5,z+3,2,8);
        b(ink,t-7,z+22,15,7,2);r(gold,t-5,z+23,11,4);r(sun,t-5,z+23,9,2);
        badge(d,t,z+13,c);
      }
      return;
    }
    if(stage===3){
      if(id==='smg'&&c===bee){honeycomb(d,x,y+16);return;}
      if(id==='mg'||id==='frenzy'&&c===coal){
        cog(d,x,y+16,c,18);
        for(const t of [-1,1])for(const k of [-1,1])r(c.glow,x+t*8-2,y+14+k*8,4,4);
        badge(d,x,y+16,c);return;
      }
      if(c===bog){vial(d,x,y-3,11,37);badge(d,x,y+17,c);return;}
    }
    const w=id==='hmg'||id==='mg'?19:id==='sniper'?9:12;
    p(ink,x-w-2,y,x+w-2,y,x+w+4,y+38,x-w+4,y+38);
    p(navy,x-w,y+2,x+w-4,y+2,x+w+1,y+35,x-w+6,y+35);
    l(c.face,x-w+1,y+4,x-w+6,y+32,2);
    b(ink,x-w-3,y-3,2*w+3,10,2);r(c.face,x-w-1,y-1,2*w-1,5);r(white,x-w,y-1,w,2);
    if(id==='hmg'){
      for(const t of [-11,0,11]){
        b(ink,x+t-5,y-7,10,15,3);r(c.face,x+t-3,y-5,6,11);r(c.edge,x+t-3,y-5,4,8);
      }
    }
    badge(d,x+1,y+18,c);
    if(stage>1){l(c.edge,x-w+6,y+29,x+w,y+29,2);r(white,x-w+6,y+29,5);}
  }
  function refill(id,phase,load,n,route,stage) {
    const key=id+route+stage+'/'+n;
    if(!clips.has(key)){
      const d=take(clips,key,16,96,100);
      if(classic(id,route,stage))cartridges(d,48,9,id,n);
      else reloadPart(d,id,n,pigment(id,route),stage);
    }
    const x=round(58+111*phase),y=round(143-load*53);
    out.ctx.drawImage(clips.get(key).canvas,x-48,y-9);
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
  // 开镜时从枪管两侧向外展开，中间留给准星。每种能源有独立的喷射轮廓。
  function burst(id,q,x,y,n,c,stage,custom=false) {
    const {p,r,l,b,glint}=out;
    if(id==='shorty'&&(stage!==1||custom))x+=n>0?9:-9;
    const heavy=id==='rocket'||id==='hmg'||id==='sniper',size=8+stage*2+(heavy?5:0);
    const center=q.a>=.25;
    if(custom){
      const t=Math.max(138,x+9),h=y-20-stage*2;
      l(c.face,Math.max(133,x+3),y-6,t,h,3);l(c.glow,t-4,h+8,t,h,2);
      glint(t,h,c.edge,5);r(white,t-1,h-1,3,3);
      if(center)glint(Math.min(105,x-15),h+3,c.glow,4);
      else {
        const u=Math.max(132,x-12);
        l(c.face,u,h-3,x,y-3,3);l(c.glow,u+1,h-3,x,y-6,2);
        glint(u,h-3,c.edge,4);
      }
    }
    for(const k of [-1,1]){
      // 移枪朝向中心的中间几帧，左侧火花从准星左边升起。
      const base=center?(k<0?Math.min(x,116):Math.max(x,124)):x;
      const t=base+k*(size+2),z=y-size;
      if(k<0&&!center&&t<139)continue;
      p(c.face,base,y+3,base+k*6,y-6,t,z-4,t-k*2,z+5,t+k*8,z+3,t-k*3,y-1);
      l(c.edge,base+k*5,y-2,t-k*1,z+3,3);l(white,base+k*5,y-2,t-k*2,z+3);
      if(c===volt){
        bolt(out,t,z-3,7);l(aqua,t+3*k,z-7,t+8*k,z-12,2);
      }else if(c===bog){
        for(const [u,v] of [[0,-1],[7,-6],[8,5]]){
          const m=t+k*u;
          b(green,m-3,z+v-3,7,7,2);b(lime,m-2,z+v-2,5,5,2);r(white,m-2,z+v-2,2,2);
        }
      }else if(c===snow){
        glint(t,z-2,frost,5);glint(t+6*k,z-9,aqua,3);
        l(aqua,t+6*k,z+4,t+10*k,z,2);
      }else if(c===coal){
        ember(out,t,z+6,5);r(sun,t+6*k,z-11,2,4);
      }else if(c===horn){
        l(ice,t+k*3,z+1,t+k*10,z-7,3);l(white,t+k*3,z+1,t+k*10,z-7);
        r(gold,t+k*4,z-9,3,3);
      }else{
        l(gold,t-k*2,z+6,t+k*6,z-6,3);l(sun,t-k*2,z+6,t+k*6,z-6);
        glint(t+8*k,z-7,aqua,3);
      }
    }
    if(!center)spark(out,x,y,size,c.face,c.edge);
  }
  function weapon(id,phase,recoil,aim,ammo,reserve,route=0,stage=3) {
    if(!supported(id)||!tier(stage))return Art.weapon(id,phase,recoil,aim,ammo,reserve);
    route=index(id,route);
    const ctx=out.ctx,kick=clamp(recoil);
    ctx.clearRect(0,0,240,135);
    if(id==='knife'){
      ctx.drawImage(layer(id,null,0,round(kick*12)/12,route,stage),0,0);
      return out.canvas;
    }
    phase=id==='rocket'?0:clamp(phase);
    const load=Math.sin(Math.PI*phase),a=round(clamp(aim)*8)/8,q=pose(id,a);
    const cap=chambers[id]||0,now=ammo==null?cap:Math.max(0,Math.min(cap,ammo|0));
    const filled=reserve==null?cap:Math.max(now,Math.min(cap,now+(reserve|0)));
    const n=phase>.72?filled:phase>.26?0:now;
    // 移枪靠近中线时先下压两格，让枪口和两侧装甲从准星下方经过。
    const dx=round(kick*4*(1-a)+load*10);
    const fitted=route<3&&stage===1;
    const dy=fitted?round(-kick*6+load*22):round(-kick*(q.kick*(1-a)+3*a)+load*22+2*Math.sin(Math.PI*a));
    if(kick>.42&&!phase){
      if(fitted){
        // 一阶复用基础枪的瞄准姿势，出焰点也跟随基础枪，双管按消耗的弹位切换。
        const tip=Art.muzzlePoint(id,a,dx,dy+round(a*6),now);
        burst(id,q,tip.x,tip.y,now,kits[id][route],stage);
      }else if(classic(id,route,stage))muzzle(id,q.x+dx,q.y+dy,now,a);
      else burst(id,q,q.x+dx,q.y+dy,now,pigment(id,route),stage,route>2);
    }
    ctx.drawImage(layer(id,q,n,0,route,stage,fitted&&load>.15),dx,dy);
    if(route>2)movingParts(id,q,design(id,route),stage,dx,dy,kick,ammo);
    if(load>.15)refill(id,phase,load,phase<.24?0:filled,route,stage);
    return out.canvas;
  }
  function muzzlePoint(id,ads,kick,ammo,route=0,stage=3) {
    const a=round(clamp(ads)*8)/8,dx=round(clamp(kick)*4*(1-a));
    if(!poses[id]||!tier(stage)||route<3&&stage===1)
      return Art.muzzlePoint(id,a,dx,round(-clamp(kick)*6)+round(a*6),ammo);
    const q=pose(id,a),dy=round(-clamp(kick)*(q.kick*(1-a)+3*a)+2*Math.sin(Math.PI*a));
    const lateral=id==='shorty'?(ammo>0?9:-9):id==='rifle'&&classic(id,route,stage)?-round(7*(1-a)):0;
    return {x:q.x+dx+lateral,y:q.y+dy};
  }
  const sample=sheet(128,76);
  function preview(id,route=0,stage=3) {
    const frame=weapon(id,0,0,0,chambers[id]||12,15,route,stage);
    sample.ctx.clearRect(0,0,128,76);
    sample.ctx.drawImage(frame,id==='knife'?89:108,59,128,76,0,0,128,76);
    return sample.canvas;
  }
  window.EvoArt={icon,weapon,muzzlePoint,preview};
}());
