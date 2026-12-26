// 32 像素射击徽章。每个图案首次展示时绘制一次，战场和商店共享缓存。
(function(){
  'use strict';
  const cache=Object.create(null);
  const ink='#091737',dark='#17345d',steel='#4f668f',silver='#a9cbea',milk='#fffdea',
    lemon='#fff28f',gold='#ffcd38',orange='#ff8828',rust='#ba432d',red='#fa465d',pink='#ff99ba',
    sea='#1367b5',blue='#3ca0ff',aqua='#28dfed',ice='#b9fff8',jade='#148578',mint='#3aeda6',
    leaf='#95eb52',grape='#6941c7',lilac='#c58bff',rose='#f8d7ff';
  function tile(){
    const cv=document.createElement('canvas');
    cv.width=cv.height=32;
    const c=cv.getContext('2d');
    function r(x,y,w,h,col){
      c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);
    }
    function block(x,y,w,h,col,k=1){
      r(x+k,y,w-2*k,h,col);r(x,y+k,w,h-2*k,col);
      if(k>1)r(x+1,y+1,w-2,h-2,col);
    }
    function plate(x,y,w,h,col,glint){
      block(x,y,w,h,ink,2);
      block(x+2,y+2,w-4,h-4,col);
      r(x+3,y+2,w-6,2,glint);
    }
    function line(x,y,X,Y,n,col){
      const steps=Math.max(Math.abs(X-x),Math.abs(Y-y),1);
      for(let i=0;i<=steps;i++)r(x+(X-x)*i/steps-(n>>1),y+(Y-y)*i/steps-(n>>1),n,n,col);
    }
    function rod(x,y,X,Y,n,col){
      line(x,y,X,Y,n+4,ink);line(x,y,X,Y,n,col);
    }
    function disc(x,y,n,col){
      for(let i=-n;i<=n;i++){
        const k=Math.floor(Math.sqrt((n+.35)*(n+.35)-i*i));
        r(x-k,y+i,2*k+1,1,col);
      }
    }
    function orb(x,y,n,col){
      disc(x,y,n,ink);disc(x,y,n-2,col);
      if(n>=6)r(x-2,y-n+3,4,2,milk);
    }
    function star(x,y,n,col){
      r(x-1,y-n,3,2*n+1,col);r(x-n,y-1,2*n+1,3,col);
      r(x-2,y-2,5,5,col);r(x-1,y-1,3,3,milk);
    }
    function arrow(x,y,X,Y,col){
      const a=Math.atan2(Y-y,X-x);
      for(const n of [7,3]){
        const fill=n===7?ink:col;
        line(x,y,X,Y,n,fill);
        for(const d of [-.78,.78]){
          line(X,Y,Math.round(X-6*Math.cos(a+d)),Math.round(Y-6*Math.sin(a+d)),n,fill);
        }
      }
    }
    function cat(x,y,col,muzzle){
      for(const dx of [-8,4]){
        r(x+dx,y-9,5,7,ink);r(x+dx+1,y-7,3,5,pink);
      }
      block(x-10,y-6,21,15,ink,2);block(x-8,y-4,17,11,col,2);
      r(x-6,y-1,3,4,ink);r(x+4,y-1,3,4,ink);
      r(x-3,y+3,7,3,muzzle);r(x-1,y+2,3,2,rust);
    }
    function round(x,y,col){
      plate(x,y,10,21,col,lemon);block(x+2,y+1,6,7,red);
      r(x+3,y+2,2,4,pink);r(x+2,y+8,6,2,ink);r(x+3,y+10,2,6,milk);
      r(x-1,y+17,12,4,ink);r(x+1,y+18,8,2,col);
    }
    function boot(x,y,col){
      plate(x+1,y,12,14,col,ice);
      block(x,y+8,21,10,ink,2);r(x+3,y+7,8,8,col);r(x+8,y+10,10,5,col);
      r(x+2,y+14,17,2,milk);r(x+8,y+7,6,2,ink);r(x+8,y+10,6,2,ink);
    }
    function cross(x,y,n,col){
      r(x-2,y-n,5,2*n+1,col);r(x-n,y-2,2*n+1,5,col);
    }
    return {cv,r,block,plate,line,rod,disc,orb,star,arrow,cat,round,boot,cross};
  }

  function weapons(id,d) {
    const {r,block,plate,line,rod,disc,orb,star,arrow,round}=d;
    switch(id){
      case 'pawPocket':
        rod(11,14,8,26,6,orange);plate(6,12,14,10,steel,silver);r(10,14,7,5,ink);
        plate(2,5,24,11,blue,ice);r(4,10,18,3,sea);r(6,7,2,5,milk);
        r(11,14,3,4,gold);r(5,23,5,2,lemon);star(25,8,5,gold);break;
      case 'pawBrace':
        rod(7,26,13,16,3,silver);rod(25,26,19,16,3,silver);
        plate(2,9,28,10,sea,aqua);orb(15,11,9,gold);disc(15,11,5,dark);
        line(15,7,15,15,2,mint);line(11,11,19,11,2,mint);r(13,9,2,2,milk);
        r(3,27,9,2,aqua);r(21,27,9,2,aqua);break;
      case 'pawFan':
        for(const x of [9,22]){
          plate(x-6,8,13,19,x===9?steel:rust,x===9?silver:orange);
          orb(x,11,8,x===9?silver:gold);disc(x,11,4,ink);
          r(x-3,21,6,3,x===9?silver:lemon);
        }
        star(23,10,6,orange);plate(8,23,16,7,red,pink);break;
      case 'pawWheel':
        rod(6,26,20,12,6,orange);line(6,23,13,16,2,lemon);
        rod(12,8,24,20,10,blue);
        for(const [x,y] of [[10,7],[23,20]])rod(x-3,y+4,x+3,y-2,5,gold);
        line(13,7,23,17,2,ice);star(24,26,4,lemon);break;
      case 'pawRush':
        block(10,2,12,24,ink,2);orb(16,21,9,red);
        block(12,4,8,18,milk);r(14,7,4,16,red);disc(16,22,5,orange);
        r(14,20,3,4,lemon);
        for(const y of [6,11,16])r(21,y,y===11?4:7,2,gold);
        line(4,15,7,10,3,red);line(7,10,4,5,3,orange);break;
      case 'pawSwitch':
        arrow(6,8,25,8,aqua);arrow(25,23,6,23,gold);
        plate(3,12,11,9,blue,ice);plate(17,12,12,9,orange,lemon);
        r(6,18,4,4,sea);r(24,18,4,4,rust);break;
      case 'pawFresh':
        plate(4,10,21,20,orange,lemon);r(7,15,15,9,rust);
        for(const x of [8,13,18]){r(x,14,3,9,gold);r(x,15,2,5,milk);}
        rod(6,8,21,4,3,silver);orb(25,6,4,red);star(24,20,6,lemon);break;
      case 'pawDry':
        round(5,5,gold);orb(21,20,9,red);disc(21,20,5,ink);
        line(16,25,26,15,3,red);r(21,4,3,6,orange);r(26,7,3,4,lemon);break;
      default:return false;
    }
    return true;
  }

  function movement(id,d) {
    const {r,block,plate,line,rod,disc,orb,star,arrow,cat,boot}=d;
    switch(id){
      case 'pawLand':
        plate(2,18,28,12,grape,lilac);block(7,16,18,7,pink);
        r(6,24,19,2,rose);arrow(16,4,16,16,aqua);
        star(5,10,3,lemon);star(26,10,3,lemon);break;
      case 'pawSet':
        cat(15,18,aqua,milk);r(4,22,23,4,ink);plate(2,22,28,8,sea,aqua);
        for(const x of [7,18]){block(x,21,7,6,ink);r(x+1,22,5,3,ice);}
        r(16,3,8,2,lemon);r(21,5,3,3,lemon);r(25,6,3,5,gold);break;
      case 'pawDash':
        line(3,10,12,10,3,sea);line(6,15,16,15,3,aqua);line(3,21,12,21,3,blue);
        rod(10,8,18,16,3,blue);rod(18,16,10,24,3,blue);line(10,8,18,16,3,ice);
        rod(19,8,27,16,4,aqua);rod(27,16,19,24,4,aqua);
        line(19,8,27,16,3,ice);break;
      case 'pawDodge':
        arrow(14,8,4,8,aqua);arrow(18,8,27,8,aqua);
        boot(5,12,blue);r(3,21,4,3,lemon);r(25,20,4,3,lemon);break;
      case 'pawBrake':
        boot(3,5,aqua);r(3,26,18,3,blue);plate(22,2,9,27,red,pink);
        for(const y of [8,15,22])line(23,y,28,y-3,2,lemon);
        star(21,19,5,gold);break;
      case 'pawWall':
        for(const [x,y,w] of [[2,3,14],[16,3,13],[2,12,8],[10,12,14],[24,12,6],[2,21,14],[16,21,13]]){
          block(x,y,w,9,ink);r(x+1,y+1,w-3,6,steel);r(x+1,y+1,w-3,2,silver);
        }
        cat(20,20,gold,lemon);break;
      case 'pawFlank':
        orb(15,15,11,blue);disc(15,15,7,dark);
        block(11,10,9,10,silver);r(12,14,7,4,sea);
        line(4,16,4,23,5,ink);rod(4,23,11,27,3,mint);arrow(10,26,25,22,mint);
        star(25,7,5,lemon);break;
      case 'pawSweep':
        rod(7,25,18,25,7,orange);rod(18,25,25,18,7,gold);
        rod(25,18,25,9,7,orange);rod(25,9,19,6,7,milk);
        line(17,25,24,18,6,gold);line(24,18,24,11,6,orange);
        line(22,16,27,16,3,rust);line(12,22,12,27,3,rust);
        arrow(15,7,5,15,aqua);break;
      default:return false;
    }
    return true;
  }

  function rhythm(id,d) {
    const {r,block,plate,line,rod,disc,orb,star,arrow,cat,cross}=d;
    switch(id){
      case 'pawBeat':
        for(let y=0;y<22;y++){
          const w=4+Math.floor(y/3);
          r(16-w,4+y,w*2,1,ink);
          if(y>1)r(18-w,4+y,w*2-4,1,grape);
        }
        plate(3,23,26,7,lilac,rose);rod(16,21,23,5,2,milk);block(16,10,9,6,gold);break;
      case 'pawClutch':
        rod(4,6,12,14,3,red);rod(12,6,4,14,3,red);
        orb(20,19,10,mint);disc(20,19,7,jade);
        line(15,19,19,23,3,milk);line(19,23,26,15,3,milk);
        r(2,20,6,2,aqua);r(5,25,5,2,ice);break;
      case 'pawLift':
        plate(5,16,17,14,sea,aqua);cat(13,11,lilac,rose);
        r(10,9,6,2,grape);r(10,22,7,4,lemon);
        arrow(23,26,23,9,gold);star(6,5,4,lemon);break;
      case 'pawShuffle':
        orb(12,12,11,lilac);disc(12,12,7,dark);cross(12,12,5,aqua);
        disc(12,12,2,milk);rod(14,26,25,15,3,orange);
        orb(24,24,6,gold);disc(24,24,2,rust);break;
      case 'pawLoop':
        rod(25,10,25,22,3,lilac);rod(25,22,17,26,3,lilac);
        arrow(16,26,6,19,aqua);arrow(8,11,22,7,gold);
        orb(7,11,5,blue);orb(24,13,5,red);break;
      case 'pawCrown':
        for(const [x,y] of [[6,11],[16,6],[26,11]]){
          rod(x,y,x===16?16:x<16?10:22,20,6,orange);orb(x,y,4,red);
        }
        plate(5,17,22,12,gold,lemon);star(16,19,6,lemon);
        r(9,24,14,2,rust);break;
      case 'pawOpening':
        for(const x of [10,18])rod(x,23,x,28,2,gold);
        orb(13,17,11,gold);orb(18,10,8,lemon);
        block(23,10,8,5,orange);r(20,9,3,3,ink);
        block(4,15,11,8,orange);r(6,16,7,3,lemon);star(6,5,4,milk);break;
      case 'pawTempo':
        for(const [x,y] of [[8,19],[19,16]]){
          rod(x+3,y,x+3,y-12,3,lilac);orb(x,y+1,6,lilac);
        }
        rod(11,8,22,5,3,rose);r(3,27,5,3,blue);r(10,27,5,3,aqua);r(17,27,13,3,gold);break;
      default:return false;
    }
    return true;
  }

  function targets(id,d) {
    const {r,block,plate,line,rod,disc,orb,star,arrow,cat,boot}=d;
    switch(id){
      case 'pawFeet':
        boot(8,5,red);rod(4,26,26,26,3,orange);
        rod(4,14,4,26,2,gold);star(22,24,6,lemon);
        r(20,4,4,3,pink);r(25,7,4,3,red);break;
      case 'pawPristine':
        rod(12,8,21,4,3,jade);block(18,2,11,7,leaf,2);r(21,3,6,2,milk);
        orb(12,17,10,pink);disc(21,17,9,ink);disc(20,17,7,red);
        block(9,15,13,14,ink,2);block(10,12,12,14,pink);
        r(7,13,4,4,milk);r(13,22,6,3,red);star(26,23,4,lemon);break;
      case 'pawFinish':
        for(let x=0;x<4;x++)for(let y=0;y<3;y++)r(7+x*5,4+y*5,5,5,(x+y)%2?ink:milk);
        rod(5,4,5,27,3,silver);plate(12,22,18,8,steel,silver);
        r(14,24,5,4,red);r(14,24,5,1,pink);break;
      case 'pawKing':
        for(const x of [6,25]){
          rod(x,5,x,11,4,gold);line(x,10,15,16,5,orange);
        }
        block(6,8,20,18,ink,2);block(8,10,16,14,rust,2);
        plate(10,17,12,13,red,pink);block(6,12,20,9,ink,2);
        line(10,14,13,16,3,lemon);line(22,14,19,16,3,lemon);
        r(14,22,4,6,ink);star(16,7,5,gold);break;
      case 'pawFuse':
        rod(6,4,9,10,3,orange);rod(26,4,23,10,3,orange);
        rod(8,25,23,7,3,silver);rod(24,25,9,7,3,silver);
        for(const x of [8,24]){orb(x,24,6,red);disc(x,24,2,dark);}
        orb(16,16,4,gold);star(16,5,4,lemon);break;
      case 'pawSpicy':
        rod(18,10,16,5,4,jade);r(10,2,8,4,leaf);
        for(const [x,y,n] of [[18,14,9],[16,19,8],[12,23,6],[7,25,4]]){
          disc(x,y,n,ink);
        }
        for(const [x,y,n] of [[18,14,7],[16,19,6],[12,23,4],[7,25,2]])disc(x,y,n,red);
        block(11,8,14,6,jade,2);r(14,9,8,2,leaf);
        line(15,15,12,21,2,pink);star(26,22,4,lemon);break;
      case 'pawReply':
        for(const y of [6,20]){
          const x=y===6?3:11;
          plate(x,y,18,9,y===6?red:blue,y===6?pink:ice);
          r(x+(y===6?4:9),y+3,5,4,ink);
        }
        arrow(14,10,27,10,gold);arrow(17,23,4,23,aqua);break;
      case 'pawCourier':
        rod(7,7,24,7,3,steel);plate(1,3,12,8,aqua,ice);plate(19,3,12,8,aqua,ice);
        rod(7,9,13,16,3,blue);rod(24,9,18,16,3,blue);plate(5,13,22,12,sea,aqua);
        orb(15,20,8,silver);disc(15,20,5,dark);disc(16,19,3,red);r(15,17,2,2,milk);
        r(2,15,7,2,ice);r(1,19,4,2,aqua);break;
      default:return false;
    }
    return true;
  }

  function battle(id,d) {
    const {r,block,plate,line,rod,disc,orb,star,arrow,cat,cross}=d;
    switch(id){
      case 'pawLast':
        for(const [x,col] of [[9,aqua],[22,red]]){
          plate(x-7,14,14,15,col,x===9?ice:pink);
          orb(x,11,8,col);r(x===9?8:18,10,6,4,ink);r(x===9?11:19,11,2,2,milk);
        }
        line(18,14,13,21,4,gold);line(18,21,13,28,4,orange);r(13,20,7,3,lemon);break;
      case 'pawGlass':
        for(const [x,y,n] of [[10,11,9],[21,11,9],[16,17,10]])disc(x,y,n,ink);
        for(let i=0;i<6;i++)r(5+2*i,17+i*2,22-i*4,4,ink);
        for(const x of [10,21])disc(x,11,7,red);
        for(let i=0;i<6;i++)r(5+2*i,14+i*2,22-i*4,3,red);
        r(7,7,5,3,pink);line(17,7,13,15,3,ink);line(13,15,19,15,3,ink);
        line(19,15,15,24,3,ink);r(17,9,2,4,lemon);break;
      case 'pawIron':
        for(const x of [4,20])plate(x,3,9,14,blue,ice);
        plate(4,10,24,20,sea,aqua);r(6,12,20,4,steel);r(13,11,6,16,aqua);
        for(const x of [6,19])for(const y of [17,22])r(x,y,7,3,silver);
        star(16,18,5,milk);break;
      case 'pawIll':
        for(let k=0;k<9;k++){
          const a=2*Math.PI*k/9,x=Math.round(15+12*Math.cos(a)),y=Math.round(16+11*Math.sin(a));
          rod(15,16,x,y,3,red);
        }
        cat(15,16,orange,lemon);
        line(9,12,13,14,2,ink);line(21,12,17,14,2,ink);
        r(13,20,5,3,red);r(14,21,3,2,milk);break;
      case 'pawCool':
        for(const [x,y] of [[0,11],[11,6],[-11,6]])rod(15-x,16-y,15+x,16+y,3,aqua);
        for(const [x,y] of [[0,11],[0,-11],[10,6],[-10,-6],[10,-6],[-10,6]])disc(15+x,16+y,3,ice);
        orb(15,16,6,blue);star(15,16,5,milk);break;
      case 'pawPatrol':
        plate(3,21,26,9,steel,silver);r(6,25,19,2,ink);
        plate(7,15,16,9,sea,aqua);rod(17,12,26,8,3,orange);
        plate(3,6,17,14,jade,mint);r(6,11,11,4,ink);r(11,11,4,4,lemon);
        star(25,7,5,gold);break;
      case 'pawAnchor':
        plate(5,11,22,19,rust,orange);cat(16,19,lemon,milk);
        rod(4,13,16,4,3,red);rod(16,4,27,13,3,red);
        line(4,13,16,4,3,red);r(7,25,18,3,gold);break;
      case 'pawBuff':
        orb(16,16,14,mint);disc(16,16,11,jade);disc(17,17,9,sea);
        cross(16,17,6,ice);r(8,6,7,3,milk);r(6,9,3,4,milk);star(25,7,5,lemon);break;
      default:return false;
    }
    return true;
  }

  // 1.7 使用相同像素网格。组件只画局部符号，单件的轮廓、方向与构图由下方逐一指定。
  function stamps(d){
    const {r,plate,line,rod,disc,orb,block,star,cross}=d;
    function path(points,col,n=3){
      for(const width of [n+4,n])for(let i=2;i<points.length;i+=2){
        line(points[i-2],points[i-1],points[i],points[i+1],width,width===n?col:ink);
      }
    }
    function shield(x,y,col){
      block(x-8,y-8,17,14,ink,2);block(x-6,y-6,13,11,col,2);
      for(let i=0;i<5;i++){
        r(x-7+i,y+4+i,15-i*2,2,ink);
        if(i<4)r(x-5+i,y+3+i,11-i*2,2,col);
      }
      r(x-5,y-6,11,2,milk);r(x-5,y-4,2,5,ice);
    }
    function heart(x,y,col=red){
      for(const dx of [-4,4])disc(x+dx,y-3,5,ink);
      for(let i=0;i<9;i++)r(x-9+i,y-1+i,19-2*i,3,ink);
      for(const dx of [-4,4])disc(x+dx,y-3,3,col);
      for(let i=0;i<8;i++)r(x-7+i,y-1+i,15-2*i,2,col);
      r(x-5,y-5,3,2,milk);
    }
    function crystal(x,y,n,col){
      for(let j=-n;j<=n;j++){
        const w=n-Math.abs(j);
        r(x-w,y+j,2*w+1,1,ink);
        if(w>=3)r(x-w+3,y+j,2*w-5,1,col);
      }
      line(x-2,y,x+1,y-3,2,milk);
    }
    function eye(x,y,n,col){
      orb(x,y,n,col);disc(x,y,n-3,dark);
      line(x-n+2,y,x+n-2,y,2,col);line(x,y-n+2,x,y+n-2,2,col);
      disc(x,y,2,milk);
    }
    function small(x,y,col){
      block(x-4,y-7,9,14,ink,2);block(x-2,y-5,5,9,col);
      r(x-1,y-4,2,5,milk);r(x-3,y+2,7,2,gold);
    }
    function bolt(x,y,col){
      path([x+3,y-9,x-5,y+1,x+5,y-1,x-3,y+9],col);
      line(x+3,y-9,x-3,y-1,2,lemon);
    }
    function clock(x,y,n,col){
      orb(x,y,n,col);disc(x,y,n-3,dark);
      line(x,y,x,y-n+4,3,ice);line(x,y,x+n-4,y+2,3,milk);disc(x,y,2,gold);
    }
    function flake(x,y,n,col){
      for(const [dx,dy] of [[0,n],[n-1,Math.round(n/2)],[1-n,Math.round(n/2)]]){
        rod(x-dx,y-dy,x+dx,y+dy,2,col);
      }
      star(x,y,4,milk);
    }
    function tank(x,y,col){
      plate(x-7,y+3,15,7,steel,silver);rod(x,y-1,x+9,y-6,3,orange);
      plate(x-8,y-7,15,13,col,ice);r(x-5,y-2,9,4,ink);r(x+1,y-2,3,3,gold);
    }
    function drop(x,y,col){
      for(let i=0;i<8;i++)r(x-i,y-10+i*2,2*i+1,3,ink);
      orb(x,y+3,8,col);
      for(let i=0;i<5;i++)r(x-i,y-6+i*2,i*2+1,3,col);
      r(x-4,y+1,3,5,milk);
    }
    function bee(x,y){
      orb(x-4,y-5,5,aqua);orb(x+4,y-5,5,ice);
      block(x-9,y-3,18,11,ink,2);block(x-7,y-1,14,7,gold);
      r(x-4,y-1,3,7,ink);r(x+2,y,2,3,ink);r(x+4,y,2,2,milk);
    }
    function target(x,y,col){
      orb(x,y,7,col);disc(x,y,4,ink);disc(x,y,2,milk);
    }
    function ring(x,y,n,col){
      disc(x,y,n,ink);disc(x,y,n-2,col);disc(x,y,n-5,dark);r(x-2,y-n+2,5,2,milk);
    }
    function crosshair(x,y,col){
      cross(x,y,8,ink);cross(x,y,6,col);r(x-1,y-4,2,3,milk);
    }
    function wing(x,y,side,col){
      for(let i=0;i<3;i++){
        const w=(8-i*2)*side;
        rod(x,y+i*4,x+w,y-5+i*4,3,col);
      }
      line(x,y,x+8*side,y-5,2,milk);
    }
    Object.assign(d,{path,shield,heart,crystal,eye,small,bolt,clock,flake,tank,drop,bee,target,ring,crosshair,wing});
    return d;
  }

  function fieldSkills(id,d) {
    const {r,block,plate,line,rod,disc,orb,star,arrow,cat,round,boot,cross,path,shield,heart,
      crystal,eye,small,bolt,clock,flake,tank,drop,target,ring,crosshair,wing}=d;
    switch(id){
      case 'pawMint':
        cat(13,17,orange,lemon);eye(21,11,9,aqua);star(7,5,3,lemon);break;
      case 'pawDebt':
        plate(4,3,19,25,orange,lemon);r(7,7,13,18,milk);
        for(const y of [9,14,19])r(9,y,8,2,rust);
        target(23,23,red);break;
      case 'pawBlast':
        for(const y of [9,22]){plate(2,y-5,15,10,steel,silver);orb(15,y,7,orange);disc(15,y,3,ink);}
        path([24,6,27,12,23,16,27,22,24,26],gold,2);break;
      case 'pawRapid':
        for(const i of [0,1,2])path([10+8*i,6,5+8*i,16,5+8*i,23],i===1?gold:red);
        r(3,28,20,2,orange);break;
      case 'pawSlide':
        boot(8,4,mint);line(2,22,29,22,3,sea);line(4,26,19,26,3,aqua);r(21,25,4,3,ice);break;
      case 'pawGuard':
        cat(17,13,lemon,orange);shield(11,20,sea);cross(11,19,4,aqua);break;
      case 'pawRail':
        for(const y of [6,26])rod(5,y,26,y,2,blue);
        eye(16,16,10,gold);r(3,15,6,2,red);r(23,15,6,2,red);break;
      case 'pawBelt':
        path([6,6,24,6,24,24,7,24],rust,4);
        for(const x of [6,16,26])small(x,9,gold);
        small(12,23,orange);small(22,23,gold);break;
      case 'pawLens':
        orb(13,13,11,aqua);disc(13,13,7,sea);rod(19,20,26,26,4,steel);
        path([15,6,9,14,17,12,13,20],lemon,2);break;
      case 'pawBulk':
        plate(2,9,28,11,steel,silver);plate(4,4,11,8,blue,ice);orb(12,21,9,orange);
        disc(12,21,5,rust);r(10,18,4,6,gold);r(23,13,6,3,ink);break;
      case 'pawHorizon':
        orb(17,14,11,gold);disc(17,14,7,orange);r(3,15,26,12,dark);
        for(const y of [16,20,25])r(y===20?6:2,y,y===20?19:28,2,y===20?ice:aqua);
        star(6,7,4,lemon);break;
      case 'pawHalf':
        plate(6,2,20,28,steel,silver);r(10,7,12,18,ink);r(10,16,12,9,gold);
        r(3,15,26,2,milk);r(13,19,6,2,lemon);break;
      case 'pawSpare':
        plate(3,15,25,14,rust,orange);small(9,11,gold);small(19,9,gold);
        r(6,20,19,5,gold);r(14,19,4,7,ink);star(26,13,4,lemon);break;
      case 'pawRelay':
        rod(6,25,24,7,5,ice);line(6,25,13,18,6,grape);rod(7,13,19,25,2,gold);
        arrow(16,8,26,8,mint);star(25,16,4,lemon);break;
      case 'pawSteady':
        for(const sign of [-1,1])arrow(16+sign*11,16,16+sign*4,16,aqua);
        r(15,3,3,7,milk);r(15,22,3,7,milk);orb(16,16,5,red);break;
      case 'pawChamber':
        round(4,5,orange);clock(20,20,10,aqua);r(16,4,10,3,mint);r(17,8,5,2,ice);break;
      case 'pawStride':
        boot(3,3,gold);for(const x of [5,13,21])rod(x,26,x+5,23,2,mint);star(24,6,4,ice);break;
      case 'pawRetreat':
        arrow(26,9,5,9,lilac);arrow(20,21,5,21,rose);orb(25,23,5,gold);break;
      case 'pawPeak':
        path([5,24,15,9,21,18,25,13,27,24],aqua);
        star(15,7,5,lemon);r(5,27,22,2,blue);break;
      case 'pawDive':
        wing(13,11,-1,ice);arrow(14,10,26,25,blue);line(5,17,12,24,2,aqua);star(25,6,3,lemon);break;
      case 'pawVault':
        path([5,21,9,10,16,6,22,10,26,20],mint);
        plate(10,16,12,14,orange,lemon);r(12,23,8,3,rust);star(6,23,4,ice);break;
      case 'pawSprint':
        boot(9,11,orange);path([5,13,8,5,13,9,17,4],red);
        r(2,20,8,3,gold);r(4,25,6,2,lemon);break;
      case 'pawPeek':
        cat(20,18,orange,milk);plate(2,2,12,28,steel,silver);
        for(const y of [10,18])r(4,y,8,2,ink);
        star(25,6,4,aqua);break;
      case 'pawBearing':
        ring(15,17,13,blue);path([9,22,20,10,18,19,9,22],gold,2);
        disc(15,17,2,milk);star(25,5,4,red);break;
      case 'pawLadder':
        for(const x of [6,17])rod(x,5,x,27,3,orange);
        for(const y of [9,16,23])line(7,y,16,y,3,gold);
        arrow(23,22,23,6,mint);break;
      case 'pawTrio':
        path([8,21,15,9,24,21,8,21],lilac,2);
        target(15,8,gold);target(8,23,red);target(23,23,aqua);break;
      case 'pawJuggle':
        arrow(6,8,26,8,mint);arrow(26,16,6,16,lilac);arrow(6,23,26,23,mint);break;
      case 'pawLuck':
        for(const [x,y] of [[10,10],[21,10],[10,21],[21,21]])orb(x,y,8,mint);
        crystal(16,16,7,gold);break;
      case 'pawBackup':
        plate(2,4,12,23,steel,silver);r(5,9,6,13,ink);r(5,19,6,3,red);
        small(25,18,gold);arrow(14,10,23,10,mint);break;
      case 'pawCharge':
        path([5,9,11,16,5,23],blue);
        path([13,9,19,16,13,23],aqua);path([21,9,27,16,21,23],lemon);break;
      case 'pawTwin':
        for(const [x,y,col] of [[11,11,orange],[21,21,lilac]]){
          orb(x,y,9,col);star(x,y,6,lemon);
        }
        r(23,4,4,4,ice);r(4,24,4,4,ice);break;
      case 'pawDrop':
        target(8,9,aqua);arrow(18,5,26,14,lemon);target(20,22,red);r(5,20,6,3,orange);break;
      case 'pawBreach':
        shield(16,17,red);path([22,5,13,15,18,17,8,27],gold,2);
        r(3,9,5,3,orange);r(23,22,6,3,orange);break;
      case 'pawJam':
        plate(3,7,26,18,grape,lilac);r(9,11,5,10,rose);r(18,11,5,10,rose);
        rod(5,26,26,5,2,red);break;
      case 'pawTag':
        orb(16,9,6,orange);plate(7,9,18,16,gold,lemon);orb(16,24,5,red);
        plate(4,18,24,8,orange,lemon);star(25,6,4,ice);break;
      case 'pawMedic':
        plate(4,4,24,24,milk,pink);cross(16,16,8,red);
        line(5,26,26,5,4,ink);line(5,26,26,5,2,steel);star(24,7,4,gold);break;
      case 'pawElement':
        drop(12,12,red);drop(22,16,leaf);flake(11,21,7,aqua);break;
      case 'pawRage':
        for(const x of [6,25])path([x,5,x,12,16,16],orange);
        cat(16,20,red,gold);r(12,5,3,7,lemon);r(17,5,3,7,lemon);break;
      case 'pawCrowd':
        for(const [x,y,col] of [[9,11,blue],[22,11,red],[16,21,gold]]){
          orb(x,y,8,col);r(x-4,y-1,9,4,ink);r(x,y-1,3,2,milk);
        }
        break;
      case 'pawAlone':
        cat(13,19,lilac,rose);star(24,7,5,aqua);r(25,16,4,3,silver);r(4,5,5,3,steel);break;
      case 'pawPure':
        heart(16,16,milk);cross(16,14,4,red);star(6,6,4,mint);star(26,24,4,aqua);break;
      case 'pawUnderdog':
        plate(3,3,25,9,red,pink);plate(3,20,14,9,aqua,ice);
        arrow(23,26,23,15,gold);r(6,14,9,3,silver);break;
      case 'pawClock':
        clock(14,16,13,blue);plate(17,16,13,13,sea,ice);
        r(20,19,3,7,milk);r(25,19,2,7,milk);break;
      case 'pawRamp':
        for(const i of [0,1,2]){
          const h=8+6*i;plate(2+i*9,30-h,10,h,i===2?orange:grape,i===2?lemon:lilac);
        }
        arrow(6,14,21,6,mint);break;
      case 'pawLoot':
        plate(3,12,25,17,rust,orange);r(5,17,21,3,ink);plate(11,15,9,10,gold,lemon);
        orb(11,9,7,gold);star(24,7,5,lemon);break;
      case 'pawFort':
        for(const x of [4,13,22])plate(x,4,8,12,steel,silver);
        plate(6,11,20,19,sea,ice);block(12,18,8,12,ink,2);r(14,20,4,5,gold);break;
      case 'pawSiege':
        for(const [x,y] of [[6,6],[25,6],[6,25],[25,25]])orb(x,y,5,red);
        shield(16,16,sea);star(16,16,5,aqua);break;
      case 'pawEscort':
        wing(12,12,-1,aqua);wing(19,12,1,aqua);
        orb(16,16,9,blue);disc(16,16,5,ink);disc(16,16,3,red);r(9,27,14,2,mint);break;
      default:return false;
    }
    return true;
  }

  function elementalBadges(id,d){
    const {r,block,plate,line,rod,disc,orb,star,arrow,cat,round,boot,cross,path,shield,heart,
      crystal,eye,small,bolt,clock,flake,tank,drop,bee,target,ring,crosshair,wing}=d;
    switch(id){
      case 'capBolt':
        path([5,10,10,13,5,17],grape,2);bolt(16,16,gold);
        path([26,9,22,15,27,19],lilac,2);break;
      case 'capTide':
        path([5,22,10,17,16,21,22,17,27,21],aqua);
        path([6,27,11,24,17,27,23,24],blue,2);flake(16,11,7,ice);break;
      case 'capEmber':
        plate(3,19,26,11,rust,orange);path([7,21,6,13,12,17,15,5,25,19,21,23],red,4);
        path([13,21,16,15,20,21],gold,2);break;
      case 'capQuake':
        plate(2,13,28,13,rust,orange);r(5,20,22,3,gold);
        path([18,9,12,16,19,19,13,27],lemon,2);star(7,6,4,red);star(24,7,4,red);break;
      case 'capBriar':
        path([5,25,12,24,9,14,17,15,22,6,27,11],jade,4);
        for(const [x,y] of [[6,13],[16,21],[19,7],[26,17]])crystal(x,y,4,leaf);
        orb(24,24,5,grape);break;
      case 'capNet':
        for(const x of [7,25])rod(x,8,x,24,2,aqua);
        for(const y of [9,16,23])line(7,y,25,32-y,2,lilac);
        for(const x of [7,25]){orb(x,9,5,blue);orb(x,23,5,blue);}
        star(16,16,4,lemon);break;
      case 'capHive':
        for(const i of [0,1,2])plate(3+i,10+i*6,22-i*2,9,orange,lemon);
        disc(13,22,4,ink);bee(21,11);break;
      case 'capHorn':
        path([6,7,7,18,16,25,25,18,26,7],orange,5);
        path([8,13,15,19,23,6],silver,4);star(15,20,5,lemon);break;
      case 'capSip':
        drop(11,15,red);path([22,26,25,19,25,7],mint,2);crosshair(22,9,leaf);break;
      case 'capWarrant':
        plate(5,3,22,26,orange,lemon);r(8,7,16,18,lemon);target(16,15,red);
        r(10,23,12,2,rust);orb(23,24,5,gold);break;
      case 'capPin':
        for(const [x,y,X,Y] of [[6,9,13,24],[16,5,16,26],[26,9,19,24]]){
          rod(x,y,X,Y,2,silver);orb(x,y,4,red);
        }
        star(16,24,5,gold);break;
      case 'capSplit':
        path([6,16,15,16,23,8],blue);arrow(15,16,25,25,aqua);
        orb(6,16,5,lemon);orb(24,8,6,lilac);break;
      case 'capRuin':
        heart(13,13,red);line(15,5,12,12,3,ink);line(12,12,17,13,3,ink);line(17,13,13,21,3,ink);
        for(const [x,y] of [[24,16],[17,24],[25,25]])orb(x,y,4,orange);break;
      case 'capScald':
        drop(14,18,orange);drop(22,12,red);star(14,20,5,lemon);star(6,6,4,red);break;
      case 'capRime':
        crystal(16,15,14,blue);flake(16,14,8,ice);
        for(const x of [8,24])r(x-1,22,3,6,aqua);break;
      case 'capAntidote':
        plate(11,2,10,13,steel,silver);orb(16,20,10,jade);
        r(10,19,13,6,leaf);cross(16,18,5,milk);star(25,7,4,mint);break;
      case 'capHunter':
        path([6,6,9,13,16,6,22,13,26,6],gold,3);
        eye(16,19,11,red);break;
      case 'capMirror':
        wing(12,12,-1,lilac);wing(19,12,1,ice);crystal(16,17,10,aqua);
        r(15,24,3,6,blue);break;
      case 'capCross':
        cross(16,16,14,ink);cross(16,16,12,rose);
        for(const [x,y] of [[6,16],[26,16],[16,6],[16,26]])disc(x,y,3,lilac);
        crystal(16,16,8,gold);break;
      case 'capFan':
        for(const y of [6,16,26]){rod(7,16,25,y,2,orange);orb(25,y,4,gold);}
        orb(8,16,6,red);break;
      case 'capRear':
        shield(20,15,blue);arrow(18,14,5,14,orange);
        path([7,22,12,27,23,27],aqua,2);break;
      case 'capReturn':
        path([6,8,19,8,26,15,25,20,20,24,11,24],mint,4);
        arrow(17,23,5,23,gold);orb(6,8,5,ice);break;
      case 'capStorm':
        for(const [x,y] of [[9,12],[16,9],[23,13]])orb(x,y,7,blue);
        r(8,11,15,6,aqua);path([18,13,12,20,19,19,14,27],gold,2);break;
      case 'capSweep':
        ring(16,16,14,aqua);ring(16,16,8,blue);
        star(16,16,5,lemon);star(24,8,4,ice);break;
      case 'capEcho':
        for(const [i,col] of [[0,blue],[1,aqua],[2,ice]]){
          const x=i*7+7;path([x,8,x+5,15,x,23],col,2);
        }
        orb(7,16,4,orange);break;
      case 'capTwin':
        ring(11,12,10,mint);ring(21,20,9,orange);
        disc(11,12,3,mint);disc(21,20,3,lemon);break;
      case 'capMine':
        plate(2,17,28,11,steel,silver);plate(7,10,18,11,rust,orange);
        orb(16,11,7,red);r(7,22,17,3,gold);r(4,6,4,3,red);r(24,6,4,3,red);break;
      case 'capAnchor':
        path([5,17,8,23,16,27,24,23,27,17],silver,3);
        rod(16,9,16,26,3,aqua);rod(9,15,23,15,2,blue);target(16,8,gold);break;
      case 'capSilk':
        for(const x of [6,25]){rod(x,9,x,26,3,orange);plate(x-4,5,9,9,steel,silver);}
        path([7,12,14,19,25,12],rose,2);star(15,17,4,red);break;
      case 'capWatch':
        plate(3,9,26,16,sea,aqua);eye(16,17,10,mint);
        r(5,5,6,2,ice);r(21,5,6,2,ice);r(12,28,8,2,mint);break;
      case 'capAfter':
        plate(2,21,28,9,grape,lilac);
        path([5,15,10,15,14,6,18,20,21,12,27,12],aqua,2);
        r(11,25,10,2,rose);break;
      case 'capShock':
        rod(6,26,24,8,2,ice);plate(17,3,12,12,orange,lemon);
        path([5,12,10,16,6,18],gold,2);star(22,22,6,red);break;
      case 'capMute':
        path([6,15,12,15,17,9,17,23,12,18,6,18],blue,4);
        rod(21,12,27,20,2,red);rod(21,20,27,12,2,red);break;
      case 'capStop':
        rod(6,25,23,8,3,silver);rod(13,18,22,9,8,aqua);
        rod(20,5,26,11,2,red);line(11,13,17,19,3,ice);star(7,7,4,mint);break;
      case 'capPanic':
        for(const x of [7,16,25]){
          const y=x===16?5:10;rod(x,y,x,y+9,3,x===16?lemon:red);orb(x,y+15,4,gold);
        }
        break;
      case 'capGlue':
        drop(14,13,mint);plate(3,21,25,9,jade,leaf);
        orb(24,17,5,leaf);r(7,25,10,2,milk);break;
      case 'capMist':
        for(const [x,y,col] of [[4,6,blue],[10,13,ice],[4,20,aqua]])plate(x,y,18,9,col,milk);
        star(24,23,4,ice);break;
      case 'capHaze':
        orb(16,12,10,grape);orb(9,19,8,lilac);orb(22,20,8,lilac);
        r(8,13,16,10,lilac);line(5,15,25,15,3,milk);line(10,22,21,22,3,rose);break;
      case 'capWire':
        shield(13,15,sea);bolt(21,16,gold);
        r(4,26,8,3,aqua);r(23,5,6,2,milk);break;
      case 'capSap':
        orb(12,19,10,steel);plate(7,5,11,9,orange,lemon);
        path([12,7,19,5,26,11],gold,2);rod(5,27,26,15,3,red);break;
      default:return false;
    }
    return true;
  }

  function tacticalBadges(id,d){
    const {r,block,plate,line,rod,disc,orb,star,arrow,cat,round,boot,cross,path,shield,heart,
      crystal,eye,small,bolt,clock,flake,tank,drop,bee,target,ring,crosshair,wing}=d;
    switch(id){
      case 'capSeal':
        drop(12,12,red);shield(20,20,orange);star(19,19,5,lemon);break;
      case 'capShell':
        shield(16,17,blue);shield(16,11,aqua);cross(16,11,5,sea);r(9,26,14,3,ice);break;
      case 'capHeart':
        plate(9,3,14,11,silver,milk);plate(3,9,26,19,red,pink);cross(16,19,6,milk);break;
      case 'capTonic':
        plate(3,17,26,12,sea,aqua);
        for(const x of [8,16,24])path([x,12,x-3,9,x,5],mint,2);
        cross(16,22,4,milk);break;
      case 'capWard':
        heart(12,12,pink);shield(21,20,grape);star(21,20,5,rose);break;
      case 'capTrade':
        rod(5,5,25,25,5,pink);orb(15,15,10,red);r(10,13,11,4,milk);
        r(13,10,4,10,milk);star(25,7,4,lemon);break;
      case 'capBloom':
        path([21,16,27,9,27,23,21,16],orange);orb(12,16,10,gold);
        disc(9,14,2,ink);r(14,12,3,8,orange);star(20,6,4,lemon);break;
      case 'capBravery':
        shield(16,19,steel);heart(16,12,red);r(11,24,10,2,aqua);
        for(const x of [3,28])r(x,8,2,8,gold);break;
      case 'capFeeder':
        round(3,5,blue);small(24,22,gold);arrow(15,8,26,8,mint);break;
      case 'capSupply':
        plate(2,11,28,17,jade,mint);
        for(const x of [7,16,25])small(x,10,gold);
        r(6,20,20,4,mint);r(13,18,5,8,milk);break;
      case 'capSight':
        ring(16,16,14,steel);path([8,17,13,12,19,21,24,16],aqua);
        r(12,7,8,2,ice);r(12,23,8,2,ice);break;
      case 'capCool':
        plate(4,8,25,12,steel,ice);rod(12,15,12,25,4,blue);
        orb(12,24,6,orange);arrow(5,8,23,8,lemon);r(21,22,8,3,aqua);break;
      case 'capCache':
        plate(4,6,24,23,rust,orange);line(7,11,24,24,3,lemon);line(7,24,24,11,3,lemon);
        small(16,16,red);r(9,3,14,3,gold);break;
      case 'capFill':
        small(15,9,gold);path([7,16,23,18,8,22,24,25],silver,2);
        r(5,28,22,2,blue);break;
      case 'capGlide':
        wing(13,10,-1,mint);wing(19,10,1,mint);round(11,8,gold);break;
      case 'capRoulette':
        ring(16,16,14,orange);
        for(const [x,y] of [[16,8],[23,12],[23,20],[16,24],[9,20],[9,12]])disc(x,y,3,silver);
        star(16,16,5,red);star(25,6,5,lemon);break;
      case 'capClock':
        tank(12,19,jade);clock(21,12,9,gold);r(4,5,7,3,mint);break;
      case 'capBeacon':
        plate(4,22,24,8,steel,silver);orb(16,14,10,orange);
        r(9,16,14,5,red);star(16,14,5,lemon);
        r(2,7,4,3,gold);r(26,7,4,3,gold);break;
      case 'capPatch':
        plate(5,5,22,22,steel,silver);cross(16,16,7,mint);
        for(const x of [6,26])for(const y of [6,26])orb(x,y,4,gold);break;
      case 'capOrbiter':
        ring(16,16,12,grape);orb(16,16,7,aqua);
        orb(7,8,6,lilac);orb(25,24,5,gold);break;
      case 'capThorns':
        for(const [x,y] of [[6,8],[16,5],[26,8]])rod(16,21,x,y,3,red);
        tank(14,20,orange);break;
      case 'capFuse':
        plate(2,16,28,12,sea,ice);r(6,23,20,3,aqua);
        flake(16,13,9,mint);break;
      case 'capBase':
        tank(13,20,red);crosshair(21,10,mint);r(5,6,6,3,rose);break;
      case 'capPulse':
        for(const y of [6,14,22])plate(4,y,24,8,sea,aqua);
        bolt(16,15,gold);break;
      case 'capSkull':
        for(const [x,y] of [[6,11],[12,5],[21,6],[26,12],[26,22]])rod(16,18,x,y,2,gold);
        orb(15,20,10,red);r(9,17,4,5,ink);r(17,17,4,5,ink);r(12,24,6,2,milk);break;
      case 'capFoot':
        boot(3,9,blue);ring(20,13,9,silver);r(19,9,3,8,lemon);
        r(16,12,9,3,lemon);break;
      case 'capChest':
        shield(13,19,aqua);rod(10,23,24,8,2,milk);
        crystal(23,9,7,red);break;
      case 'capRange':
        rod(6,25,25,6,7,gold);line(6,24,24,6,2,lemon);
        for(const x of [8,13,18,23])line(x,26-x,x+4,30-x,2,ink);
        star(23,23,5,aqua);break;
      case 'capFlank':
        cat(13,15,steel,silver);rod(24,24,24,6,4,red);
        rod(18,17,27,17,2,gold);r(5,27,11,3,orange);break;
      case 'capViper':
        orb(16,12,11,aqua);r(4,13,24,8,ink);r(4,17,24,5,blue);
        line(5,15,14,23,2,milk);line(26,15,18,23,2,milk);small(16,23,gold);break;
      case 'capTap':
        eye(15,16,13,lilac);star(23,7,6,lemon);disc(15,16,3,rose);break;
      case 'capHull':
        for(const x of [8,23]){rod(x,9,16,17,2,steel);plate(x-6,4,13,8,blue,ice);}
        plate(6,12,20,11,sea,silver);arrow(16,27,16,14,red);break;
      case 'capCombo':
        plate(4,11,24,18,red,pink);
        for(const x of [7,13,19,25])r(x,16,2,9,lemon);
        rod(5,5,13,12,2,gold);rod(26,5,18,12,2,gold);break;
      case 'capRun':
        path([6,7,8,23,15,15,22,24,26,7],milk,4);
        r(7,5,19,4,red);star(16,12,4,lemon);break;
      case 'capFlip':
        arrow(8,22,8,6,blue);arrow(23,9,23,25,orange);
        target(16,16,mint);break;
      case 'capTempo':
        plate(6,6,20,24,jade,mint);r(11,2,10,5,silver);r(8,18,16,8,leaf);bolt(16,17,lemon);break;
      case 'capKill':
        for(const x of [7,17]){rod(x,24,x+8,7,5,silver);rod(x-2,17,x+6,21,2,red);}
        star(24,8,5,gold);break;
      case 'capSpark':
        drop(16,17,grape);star(16,20,5,rose);
        for(const [x,y] of [[6,8],[24,5],[26,12]])disc(x,y,3,lilac);break;
      case 'capSwitch':
        rod(7,24,24,7,6,orange);line(7,23,23,7,2,lemon);
        rod(12,19,18,13,6,blue);arrow(16,23,26,23,mint);break;
      case 'capShift':
        arrow(11,8,5,8,aqua);arrow(21,8,27,8,aqua);
        shield(11,21,blue);orb(24,22,6,red);star(24,22,4,gold);break;
      case 'capMagnet':
        path([7,7,7,21,11,25,20,25,25,20,25,6],red,5);
        for(const x of [7,25])plate(x-5,3,10,10,silver,milk);
        star(16,15,5,lemon);break;
      case 'capPreserve':
        plate(3,6,23,23,jade,ice);r(7,13,15,11,mint);flake(17,18,9,ice);
        star(26,6,4,lemon);break;
      case 'capFrozen':
        flake(11,12,8,aqua);
        for(const [x,y] of [[7,24],[17,23],[25,15]])crystal(x,y,5,blue);
        r(25,4,3,5,ice);break;
      case 'capHome':
        plate(6,14,20,16,steel,silver);path([5,15,16,5,27,15],orange,3);
        cross(16,21,5,mint);break;
      case 'capBeaconShot':
        path([6,7,16,23,26,7],lilac);
        orb(6,7,5,lemon);orb(25,7,5,lemon);target(16,23,red);break;
      case 'capDispel':
        boot(4,10,mint);flake(21,12,8,blue);rod(14,19,27,6,2,red);break;
      case 'capPack':
        for(const [x,y] of [[6,16],[16,6],[25,16],[16,25]])orb(x,y,5,red);
        bolt(16,16,lemon);break;
      case 'capDuel':
        rod(6,25,25,6,4,red);rod(6,6,25,25,4,blue);
        rod(6,16,15,25,2,gold);rod(16,25,25,16,2,gold);
        star(16,13,5,lemon);break;
      default:return false;
    }
    return true;
  }
  function icon(id){
    if(typeof id!=='string'||(!id.startsWith('paw')&&!id.startsWith('cap')))return null;
    if(cache[id])return cache[id];
    const d=tile();
    if(id.startsWith('cap')){
      if(!elementalBadges(id,stamps(d))&&!tacticalBadges(id,d))return null;
    }else if(!weapons(id,d)&&!movement(id,d)&&!rhythm(id,d)&&!targets(id,d)&&!battle(id,d)&&
        !fieldSkills(id,stamps(d)))return null;
    cache[id]=d.cv;
    return d.cv;
  }
  window.TalentArt={icon};
}());
