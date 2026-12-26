// 六名生存首领。按整数像素和图层绘制，1～3 朝向分别为右前、正右和右后。
(function(){
  'use strict';
  const faces=Object.create(null),loot=Object.create(null);
  const k='#111932',deep='#1e2e51',steel='#47608b',sky='#8da7c6',ivory='#fffbea',
    gold='#ffca3b',milk='#fff69b',sun='#ff9134',fire='#ff5141',hot='#ac2343',
    cyan='#46e2ff',frost='#c8fbff',ocean='#2279cb',violet='#7842be',lilac='#c594ff',
    plum='#552d81',rose='#f76394',jade='#17756b',green='#40c776',lime='#a9f43c';
  // 主色、阴影、高光、发光点。轮廓和靴底统一使用游戏原有的深蓝色范围。
  const colors={
    rhino:[steel,deep,sky,fire],bear:['#ca5633','#823340','#ffab43',gold],
    owl:['#66bdee','#3065b6',frost,cyan],wolf:['#6f5ab1','#34306a',lilac,cyan],
    frog:[green,jade,lime,lime],queen:[gold,'#b44d34',milk,rose]
  };
  function sheet(n) {
    const cv=document.createElement('canvas');cv.height=cv.width=n;
    const ctx=cv.getContext('2d');
    function r(col,x,y,w=1,h=1){if(w>0 && h>0){ctx.fillStyle=col;ctx.fillRect(Math.round(x),Math.round(y),w,h);}}
    function b(col,x,y,w,h,cut=1){
      r(col,x,y+cut,w,h-2*cut);
      for(let i=0;i<cut;i++){
        const m=cut-i;
        r(col,x+m,y+i,w-m*2);r(col,x+m,y+h-1-i,w-m*2);
      }
    }
    function l(col,x,y,X,Y,t=1) {
      const n=Math.max(Math.abs(X-x),Math.abs(Y-y),1);
      for(let i=0;i<=n;i++)r(col,x+(X-x)*i/n,y+(Y-y)*i/n,t,t);
    }
    // 轮廓扫描按像素中心取交点，避免斜边出现半透明毛刺。
    function p(col,...pts) {
      const ys=pts.filter((_,i)=>i%2);
      for(let y=Math.min(...ys);y<Math.max(...ys);y++){
        const hits=[];
        for(let i=0,j=pts.length-2;i<pts.length;j=i,i+=2){
          const a=pts[j+1],z=pts[i+1];
          if((a>y)!==(z>y))hits.push(Math.round(pts[j]+(y+.5-a)*(pts[i]-pts[j])/(z-a)));
        }
        hits.sort((a,z)=>a-z);
        for(let i=1;i<hits.length;i+=2)r(col,hits[i-1],y,hits[i]-hits[i-1]);
      }
    }
    function plate(x,y,w,h,base,shade,gloss,cut=3) {
      b(k,x,y,w,h,cut);b(shade,x+2,y+2,w-4,h-4,cut-1);
      b(base,x+2,y+2,w-4,h-6,cut-1);r(gloss,x+cut+1,y+2,w-2*cut-2,2);
    }
    function glint(x,y,col,t=3){
      r(col,x-t,y,2*t+1);r(col,x,y-t,1,2*t+1);r(ivory,x-1,y-1,3,3);
    }
    function gem(x,y,col,shine=ivory) {
      b(k,x-4,y-5,9,11,3);b(col,x-2,y-3,5,7,2);r(shine,x-1,y-2,2,3);
    }
    // 横向装饰按轴镜像。双数尺寸用半格中心，左右受力和轮廓一致。
    function flip(fn,x=20){
      ctx.save();ctx.translate(2*x,0);ctx.scale(-1,1);fn();ctx.restore();
    }
    function both(fn,x){fn();flip(fn,x);}
    return {cv,ctx,r,b,l,p,plate,glint,gem,flip,both};
  }
  function legs(d){
    const {r,b,id,dir,frame:f,high,shade,base,hotspot}=d;
    const stride=[0,1,0,-1,0,0][f];
    const half=[8,7,5,7,8][dir]+(f===2?1:0)+(f===4?1:0);
    for(const sign of [1,-1]){
      const x=20-6+sign*(half+(dir===2?stride*3:0)),y=32-(stride*sign>0?2:0);
      b(k,x,y,12,8,2);b(shade,x+2,y+1,8,5);
      r(base,x+2,y+2,8,3);r(dir>=3?hotspot:high,x+2,y+4,8);
      if(dir===2) {b(k,x+8,y+2,6,6);r(high,x+9,y+3,3,2);}
      else if(dir<3 && (id==='wolf'||id==='bear'||id==='owl')){
        for(let j=0;j<3;j++)r(id==='owl'?gold:ivory,x+2+j*3,y+5,2,1);
      }
    }
  }
  function suit(d){
    const {r,b,plate,dir,facing,back,base,shade,high,hotspot,id,charge}=d;
    const w=dir===2?22:26,x=20-w/2;
    plate(x,20,w,15,base,shade,high);
    const z=20+(back?-facing:facing);
    if(dir===2){
      r(k,10,28,20,4);r(hotspot,24,29,6,2);
    }else if(back){
      plate(z-8,22,16,12,steel,deep,sky);
      for(const y of [26,29])r(k,z-5,y,10,2);
      r(hotspot,z-5,29,charge?10:5);
    }else{
      b(k,z-8,23,16,11,2);
      if(id==='queen') {r(gold,z-7,25,14,3);r(sun,z-6,30,12,2);}
      else {
        b(shade,z-6,25,12,7);
        b(hotspot,z-3,26,6,5);
        r(charge?ivory:high,z-2,26,4,2);
      }
    }
  }
  function paws(d){
    const {id,r,b,dir,frame:f,plate,high,shade,base,hotspot,charge,blast}=d;
    const reach=charge?2:blast?-3:0;
    for(const sign of [1,-1]){
      if(sign===1 && dir===2)continue;
      const y=23+reach+sign*[0,1,0,-1,0,0][f];
      const x=(dir===2?17:20+sign*(dir===1||dir===3?12:13))-5;
      const col=id==='rhino'?fire:base;
      plate(x,y,11,11,col,id==='rhino'?hot:shade,id==='rhino'?sun:high);
      if(id==='frog'){
        for(let j=0;j<3;j++){
          const a=x+1+j*3;
          b(k,a,y+7,3,5);r(lime,a+1,y+7,1,3);
        }
      }
      else r(hotspot,x+3,y+6,5,2);
    }
  }
  function rear(d,x,y,w=19){
    const {b,r,shade,high,hotspot,charge}=d;
    b(k,x,y,w,9,2);b(shade,x+2,y+2,w-4,5);
    r(high,x+4,y+2,w-8);
    for(let i=0;i<3;i++)r(charge?ivory:hotspot,x+4+i*4,y+4,2,2);
  }
  function angry(d,x,y,col,wide=6){
    const {r,b,l,charge,blast}=d;
    b(k,x,y,wide+4,8,2);r(col,x+2,y+2,wide,4);
    if(!blast)l(k,x+1,y,x+wide,y+3,2);
    if(charge||blast)r(ivory,x+wide-1,y+3,2,3);
  }
  function rhino(d){
    const {r,b,p,l,plate,dir,back,up,high,shade,facing,base,glint,blast,charge,both,flip}=d;
    if(up)both(()=>{
      p(k,0,12,11,20,9,25,2,24);p(gold,2,16,9,21,7,23,4,22);
    });
    for(const x of [[6,27],[7,26],[9],[6,26],[6,27]][dir]){
      b(k,x,4,7,11,2);r(fire,x+2,6,3,6);
    }
    const front=20+facing, x=dir===2?4:5;
    plate(x,5,dir===2?28:30,21,base,shade,high,5);
    for(const z of [9,12,15])r(deep,x+2,z,3,1);
    const z=20+(back?-facing:facing);
    b(k,z-4,3,8,10,2);r(up?gold:fire,z-2,5,4,6);r(ivory,z-2,5,4);
    if(back){
      rear(d,z-9,11);
      r(k,z-6,21,12,2);r(up?gold:fire,z-4,21,8);
      if(dir===3){b(k,29,12,7,9);r(fire,31,14,3,4);}
    }else{
      const eye=up?gold:charge?ivory:fire;
      angry(d,front-(dir===2?10:12),11,eye,7);
      if(dir<2)flip(()=>angry(d,front-12,11,eye,dir===1?4:7),front);
      const nose=[20,26,30][dir];
      plate(nose-10,16,dir===2?19:20,11,sky,steel,ivory);
      for(const n of [-4,2])r(k,nose+n,22,3,2);
      // 侧视时主角向前伸，前视时一侧保持冷色阴影。
      const tip=dir===2?38:nose+(dir===1?4:0),h=up?0:7;
      p(k,nose-6,20,tip-2,h,tip+2,h,nose+6,20,nose+3,22,nose-4,22);
      p(up?gold:ivory,nose-4,19,tip,h+3,nose+3,20,nose-2,20);
      l(up?sun:sky,nose+2,19,tip,Math.round((h+20)/2),2);
      if(charge||blast)glint(tip-1,h+3,fire,4);
      if(up){r(gold,nose-8,22,2,4);r(gold,nose+6,22,2,4);}
    }
    paws(d);
    if(up)both(()=>{r(gold,4,27,5,2);r(milk,4,28,2,2);});
  }
  function bear(d){
    const {r,b,p,plate,dir,back,up,high,shade,facing,base,glint,blast,charge,both,flip}=d;
    const z=20+(back?-facing:facing);
    // 两盏炉火和追加的背负式迫击炮。
    if(up){
      plate(14,1,12,12,steel,deep,sky);
      r(k,16,4,8,5);r(fire,17,5,6,3);r(milk,18,5,4);
    }
    for(const x of [[4,25],[5,24],[7],[5,24],[4,25]][dir]){
      b(k,x,3,11,11,3);b(high,x+2,5,7,7,2);b(shade,x+3,6,5,5);r(rose,x+4,7,2,2);
      if(up){
        p(fire,x+1,8,x,1,x+4,4,x+5,0,x+10,8,x+7,11,x+4,11);
        p(milk,x+3,8,x+5,4,x+8,8,x+6,10,x+4,10);
      }
    }
    plate(dir===2?6:5,7,dir===2?28:30,20,base,shade,high,5);
    if(back){
      plate(z-8,10,16,13,steel,deep,sky);
      for(let i=0;i<3;i++)r(up?gold:fire,z-5+i*4,14,2,6);
      r(up?milk:gold,z-5,17,10,2);
    }else{
      const eye=charge?ivory:up?gold:fire;
      angry(d,z-11,11,eye,5);
      if(dir<2)flip(()=>angry(d,z-11,11,eye,5),z);
      const x=[20,25,30][dir];
      b(k,x-8,16,16,11,3);b('#ffc681',x-6,17,12,8,2);
      b(k,x-3,18,6,4);r(high,x-2,18,3);
      if(blast||up){
        b(k,x-5,22,10,4);r(fire,x-3,24,6,2);
        r(ivory,x-4,22,2,2);r(ivory,x+2,22,2,2);
      }else r(k,x-1,21,2,2);
    }
    const y=charge?18:blast?20:22;
    if(dir===2||dir===1||dir===3){
      plate(4,y,dir===2?29:18,12,steel,deep,sky);
      for(let i=0;i<(dir===2?4:2);i++)r(up?gold:fire,8+i*4,y+3,2,6);
    }
    const tube=x=>{
      plate(x,y-1,12,14,steel,deep,sky);
      b(k,x+2,y+2,8,8,2);
      b(charge?ivory:up?gold:fire,x+3,y+3,6,6);
      r(charge?gold:blast?ivory:up?hot:k,x+4,y+4,4,4);
      r(charge?ivory:up?milk:fire,x+4,y+5,4,2);
      r(sky,x+3,y+10,6);
      if(blast)glint(x+5,y+5,gold,7);
    };
    if(dir===0)both(()=>tube(1));
    if(dir===1){tube(10);tube(28);}
    if(dir===2)tube(25);
    if(back)both(()=>{
      plate(2,y-1,10,14,steel,deep,sky);
      for(let i=0;i<2;i++)r(up?gold:fire,5,y+4*i+3,4,2);
    });
  }
  function owl(d){
    const {r,b,p,plate,dir,back,up,high,facing,base,shade,glint,blast,charge,both,flip,gem}=d;
    const z=20+(back?-facing:facing),t=charge?4:blast?-2:0;
    // 三层覆羽。高阶的羽刃会在蓄力时向内合拢，释放时向上展开。
    const wing=()=>{
      p(k,0,14+t,13,21,13,33,5,37,5,33,1,33,2,26,0,26);
      p(base,2,18+t,11,23,11,32,7,34,7,30,3,31,4,24,2,24);
      p(high,3,19+t,9,22,11,29,6,26,6,28,4,27);
      if(up){
        p(k,0,3+t,12,19,7,25,3,21);p(cyan,2,9+t,10,19,7,22,5,20);
        p(ivory,3,11+t,7,17,7,21);
      }
    };
    if(dir<2)both(wing);
    // 小角鸮的耳羽和白色面盘。
    const ear=()=>{
      p(k,4,2,18,8,14,16,6,13);p(base,7,5,15,9,13,13,8,12);r(high,8,7,2,3);
    };
    ear();if(dir!==2)flip(ear);
    plate(5,6,29,21,base,shade,high,5);
    if(back){
      for(let i=0;i<3;i++){
        const x=z-6+i*6;
        p(shade,x-3,11,x+3,11,x,19);p(high,x-2,11,x+2,11,x,15);
      }
      rear(d,z-9,17);
    }else{
      const eye=x=>{
        b(k,x-7,10,14,14,4);b(ivory,x-6,11,12,12,3);
        b(ocean,x-4,13,9,9,3);b(charge?cyan:k,x-3,13,7,8,2);
        r(hi,x-2,14,3,3);r(cyan,x+1,19,2);
        p(shade,x-7,8,x+7,12,x+6,16,x+2,13,x-6,11);
        if(blast)glint(x,16,cyan,5);
      };
      const hi=up?milk:ivory;
      if(dir===2)eye(25);
      else {eye(z-7);flip(()=>eye(z-7),z);}
      const a=dir===2?33:z;
      p(k,a-5,19,a+5,19,a,28);p(gold,a-3,20,a+3,20,a,25);
    }
    if(up){
      p(k,z-6,8,z,0,z+6,8,z,16);p(cyan,z-4,8,z,3,z+4,8,z,13);
      r(ivory,z-1,6,2,4);
    }else r(cyan,z-2,8,4,2);
    if(dir===2){
      wing();
      plate(6,17,17,16,base,shade,high);
      p(frost,8,22,20,22,13,31,14,26,9,29);
      if(up)gem(13,23,cyan);
    }else if(back)both(wing);
  }
  function wolf(d){
    const {r,b,p,plate,dir,back,up,high,facing,base,shade,glint,blast,charge,both,flip,l}=d;
    const z=20+(back?-facing:facing);
    // 后掠的耳朵、尖毛和悬在腰后的闪电尾巴。
    function tail(){
      const col=charge?ivory:up?cyan:lilac;
      p(k,20,34,11,35,2,30,6,28,0,22,0,13,7,20,12,20,10,24,20,27);
      p(col,18,32,11,33,6,30,10,29,2,21,2,18,7,22,9,22,8,26,18,28);
      p(ivory,3,19,8,23,7,26,4,23);
    }
    if(!back){
      tail();
      suit(d);
    }
    const ear=()=>{
      p(k,5,1,10,2,19,10,6,16);
      p(base,7,4,10,5,16,10,8,14);p(rose,9,7,14,11,10,12);
    };
    ear();if(dir!==2)flip(ear);
    const cheeks=()=>{
      p(k,10,13,1,14,4,18,1,19,9,26,15,24);
      p(high,11,15,5,16,8,20,5,20,11,24,15,22);
    };
    cheeks();if(dir!==2)flip(cheeks);
    plate(6,7,28,18,base,shade,high,4);
    if(back){
      rear(d,z-9,13);
      if(dir===3)r(ivory,29,18,5,4);
    }else{
      const eye=charge?ivory:up?gold:cyan;
      angry(d,z-11,11,eye,6);
      if(dir<2)flip(()=>angry(d,z-11,11,eye,6),z);
      const a=dir===2?31:z;
      b(k,a-8,17,16,10,3);b(ivory,a-6,18,12,6,2);
      b(k,a-3,18,6,4);r(sky,a-2,18,3);
      b(k,a-5,22,10,3);r(rose,a-2,23,4,2);
      for(const x of [a-4,a+2]){
        r(up?gold:ivory,x,22,2,up?5:3);
      }
    }
    // 两侧线圈在二阶段长出雷角，背向用竖直闪电符号代替面部。
    if(up){
      const white=charge?gold:ivory;
      const horn=()=>{
        p(k,0,1,7,4,14,13,11,13,12,20,3,12,5,11,0,6);
        l(cyan,2,4,8,10,2);l(cyan,5,10,10,16,2);r(white,6,9,3,2);
      };
      horn();if(dir!==2)flip(horn);
    }
    if(back||up){
      const a=dir===2?15:z;
      p(k,a-2,6,a+5,6,a+1,10,a+4,10,a-3,17,a-1,12,a-5,12);
      p(cyan,a-1,7,a+3,7,a,11,a+2,11,a-2,15,a,11,a-3,11);
    }
    paws(d);
    if(back)tail();
    if(blast||charge)both(()=>glint(6,23,cyan,charge?3:5));
  }
  function frog(d){
    const {r,b,p,plate,dir,back,up,high,facing,base,shade,glint,blast,charge,both}=d;
    const z=20+(back?-facing:facing),swell=charge?2:0;
    if(up)both(()=>{
      p(k,0,8,5,11,6,6,12,12,10,26,2,23);
      p(violet,2,12,6,14,8,10,10,13,8,23,4,22);
      r(lilac,3,14,2,5);
    });
    plate(4-swell,11,32+2*swell,16+swell,base,shade,high,5);
    const eye=x=>{
      b(k,x-7,4,14,14,4);b(high,x-5,6,10,10,3);
      if(!back){
        b(ivory,x-4,7,9,9,2);b(up?violet:gold,x-3,8,7,7,2);
        r(k,x-1,8,3,7);r(ivory,x-2,9,2,2);
        if(blast)glint(x,11,milk,3);
      }else {
        b(base,x-5,8,10,9,2);b(shade,x-2,9,5,4);
      }
    };
    if(dir===2)eye(26);
    else {eye(11+(back?-1:1)*Math.min(facing,2));eye(29+(back?-1:1)*Math.min(facing,2));}
    if(back){
      // 发光毒囊从三个增加到五个。
      for(const [x,y] of [[z-8,18],[z,15],[z+8,18],...(up?[[z-4,22],[z+4,22]]:[])]){
        b(k,x-4,y-4,8,8,2);b(up?violet:jade,x-3,y-3,6,6);
        r(up?lilac:lime,x-2,y-2,3,3);r(ivory,x-2,y-2);
      }
    }else{
      const x=dir===2?27:z,w=dir===2?9:11;
      b('#f2ffce',x-w,19,w*2,6+swell,2);
      for(const t of [-3,1])r(shade,x+t,16,2,2);
      b(k,x-w,19,w*2,blast?6:3);
      for(const a of [x-w-1,x+w-1])r(k,a,18,2,2);
      r(rose,x-w-2,16,4,2);if(!dir)r(rose,x+w-2,16,4,2);
      if(blast||up){
        b(hot,x-4,21,8,blast?11:5,2);
        b(rose,x-3,21,6,blast?9:4);
        r(ivory,x-2,22,2,2);
      }
      if(up) {b(violet,z-3,10,6,5);r(lilac,z-1,11,2,2);}
    }
    paws(d);
  }
  function queen(d){
    const {r,b,p,l,plate,dir,back,up,high,facing,base,shade,glint,blast,charge,both,flip,gem}=d;
    const z=20+(back?-facing:facing);
    const wing=()=>{
      const y=(charge?12:blast?3:7)+[0,2,0,2,0,0][d.frame];
      const a=up?lilac:cyan;
      p(k,0,y+2,4,y,11,y+6,16,26,9,27,3,22,0,16);
      p(a,2,y+3,4,y+2,9,y+7,14,24,9,25,4,20,2,16);
      l(ivory,4,y+5,8,y+11,2);
      p(k,10,24,17,26,8,35,2,34,2,29);
      p(a,10,26,14,26,8,33,4,33,4,30);
      if(up){r(ivory,5,29,3,2);r(ivory,4,16,2,3);}
    };
    if(dir<2)both(wing);
    if(dir===2){
      p(k,0,27,11,22,19,31,8,34);p(gold,4,27,11,25,16,30,9,32);r(k,10,25,3,7);
    }
    // 触角金冠、条纹头盔与复眼。
    const antenna=()=>{
      l(k,8,4,13,12,2);b(k,5,2,6,6);r(up?rose:gold,7,4,2,2);
    };
    antenna();if(dir<2||back)flip(antenna);
    plate(6,8,28,18,base,shade,high,5);
    r(k,8,14,24,3);r(k,10,21,20,2);
    if(!back){
      const w=dir===2?14:22,a=dir===2?26:z;
      b(k,a-w/2,11,w,15,4);b('#ffe283',a-w/2+1,12,w-2,12,3);
      const eye=x=>{
        b(k,x-4,13,8,9,3);b(up?hot:plum,x-3,15,6,6,2);
        r(rose,x-2,18,4,2);r(ivory,x-2,15,2,2);
      };
      if(dir===2)eye(a);else {eye(a-6);eye(a+6);}
      r(k,a-2,22,4);r(k,a-1,21,2);
    }
    const crown=()=>{
      const y=up?0:2,w=up?10:8;
      p(k,z-w,y,z-4,y+4,z,y,z+4,y+4,z+w,y,z+w-2,12,z-w+2,12);
      p(gold,z-w+2,y+4,z-3,y+7,z,y+3,z+3,y+7,z+w-2,y+4,z+w-3,10,z-w+3,10);
      r(milk,z-w+4,9,2*w-8);b(hot,z-2,6,4,5);r(rose,z-1,6,2,3);
      if(up||blast)glint(z-1,7,rose);
    };
    crown();
    if(back||dir===2){
      if(dir===2)wing();else both(wing);
      if(back)gem(z,20,up?rose:gold);
    }
    if(dir<2)both(()=>{
      b(k,9,24,7,8,2);r(gold,11,26,3,4);r(milk,11,26,2,2);
    });
    if(up||charge||blast){
      const x=dir===2?34:7;
      r(k,x-2,17,5,17);r(gold,x-1,18,2,14);
      gem(x,18,rose);
      if(charge||blast)glint(x,17,milk,4);
    }
  }

  const artists={rhino,bear,owl,wolf,frog,queen};
  function sprite(id,stage,frame,dir){
    if(!Object.prototype.hasOwnProperty.call(artists,id))return null;
    const f=frame===5?5:frame===4?4:frame&3;
    dir&=7;stage=stage===2?2:1;
    const key=id+stage+f+dir;
    if(faces[key])return faces[key];
    const d=sheet(40);
    if(dir>4){
      d.flip(()=>d.ctx.drawImage(sprite(id,stage,f,8-dir),0,0));
    }else{
      const [base,shade,high,hotspot]=colors[id];
      Object.assign(d,{id,stage,dir,frame:f,base,shade,high,hotspot,up:stage===2,
        back:dir>=3,facing:[0,4,6,4,0][dir],charge:f===4,blast:f===5});
      legs(d);
      d.ctx.save();
      d.ctx.translate(0,[0,1,0,1,2,-1][f]);
      if(id!=='wolf'||d.back)suit(d);
      artists[id](d);
      d.ctx.restore();
      // 蓄力的十字星靠近武器中心，释放后向外迸出，背视时也能辨认。
      if(d.charge||d.blast){
        const spark=id==='wolf'?lilac:id==='queen'?gold:hotspot;
        d.both(()=>d.glint(d.charge?7:4,d.charge?10:6,spark,d.charge?2:4));
        if(d.blast)d.both(()=>d.r(spark,2,12,2,3));
      }
    }
    return faces[key]=d.cv;
  }
  // 遗物绘制单独使用 32×32 的网格，每种只缓存一张透明图。
  function relic(id){
    if(!Object.prototype.hasOwnProperty.call(artists,id))return null;
    if(loot[id])return loot[id];
    const {cv,r,b,p,l,plate,glint,gem,both}=sheet(32);
    switch(id){
      case 'rhino':
        p(k,3,18,11,15,18,10,25,2,29,2,28,12,24,21,16,29,9,28,3,22);
        p(sky,6,20,17,14,27,5,25,15,21,22,15,26,10,26);
        p(ivory,7,19,16,14,26,5,22,14,11,23);
        p(steel,14,24,22,19,25,14,23,20,16,26);
        p(k,2,17,7,13,19,25,15,30,8,30,2,24);
        p(fire,4,18,7,16,16,25,13,28,9,28,4,23);
        l(sun,5,18,13,26,2);r(k,9,21,4,4);r(gold,10,22,2,2);
        glint(22,10,fire);break;
      case 'bear':
        plate(4,5,24,24,steel,deep,sky,6);
        b(k,7,8,18,18,5);b(hot,9,10,14,14,4);
        p(fire,10,20,9,13,13,15,13,10,17,2,22,9,24,17,21,22,17,25,13,24);
        p(gold,12,20,11,17,15,19,17,8,21,16,20,21,17,23,15,23);
        p(milk,15,21,18,15,19,21,17,23);
        both(()=>{r(k,2,13,6,10);r(sun,3,15,4,6);r(milk,3,15,4,2);},16);
        glint(23,8,gold);break;
      case 'owl':
        p(k,3,29,9,19,8,13,12,7,21,3,29,2,27,15,22,22,12,24,6,30);
        p(ocean,6,28,11,19,10,13,14,8,26,5,24,16,21,20,12,22);
        p(cyan,11,20,12,12,16,8,27,5,19,16);
        p(frost,12,15,15,10,25,6,18,12);
        l(ivory,6,27,25,7,2);l(k,21,15,27,14,2);l(k,8,12,13,15,2);
        gem(10,22,cyan);glint(23,6,cyan);break;
      case 'wolf':
        p(k,5,6,19,2,26,7,26,15,21,23,10,30,6,30,12,21,12,16,6,12);
        p(lilac,8,7,18,5,24,8,24,14,19,22,10,27,15,19,14,14,9,11);
        p(ivory,9,7,16,6,18,10,19,17,11,27,15,19,15,14);
        p(violet,20,8,24,9,22,16,19,20);
        l(k,9,14,23,6,4);l(gold,10,14,24,6,2);
        p(k,2,10,9,8,6,16,11,14,3,25,5,18,1,18);
        p(cyan,3,11,7,10,5,17,9,16,4,22,6,17,3,17);
        glint(22,9,cyan,4);break;
      case 'frog':
        b(k,4,3,24,25,8);b(jade,6,5,20,21,7);b(green,7,5,18,17,6);
        b(lime,9,6,12,12,4);b(ivory,10,8,5,5,2);
        b(violet,15,13,9,9,3);b(lilac,17,14,5,5);r(ivory,18,14,2,2);
        plate(6,22,20,8,gold,sun,milk,2);
        both(()=>{
          p(k,1,17,6,18,12,25,6,26,2,22);p(gold,3,19,5,19,9,24,5,23);
        },16);
        glint(9,10,lime);break;
      case 'queen':
        p(k,1,5,9,11,16,2,23,11,31,5,27,26,5,26);
        p(sun,4,10,10,15,16,6,22,15,28,10,25,24,7,24);
        p(gold,5,11,10,15,16,6,22,15,27,11,25,20,7,20);
        plate(5,20,22,8,gold,sun,milk,2);
        gem(16,18,rose);
        for(const x of [4,28]){b(k,x-3,4,6,6);r(rose,x-1,6,2,2);}
        glint(16,6,gold);break;
    }
    return loot[id]=cv;
  }
  window.BossArt={sprite,relic};
})();
