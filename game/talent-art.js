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
  function icon(id){
    if(typeof id!=='string'||!id.startsWith('paw'))return null;
    if(cache[id])return cache[id];
    const d=tile();
    if(!weapons(id,d)&&!movement(id,d)&&!rhythm(id,d)&&!targets(id,d)&&!battle(id,d))return null;
    cache[id]=d.cv;
    return d.cv;
  }
  window.TalentArt={icon};
}());
