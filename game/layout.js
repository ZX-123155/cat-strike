// Touch coordinates use the safe portion of the landscape playfield. Unmoved keys retain their edge anchors.
(function () {
  'use strict';
  const defs={
    stick:['移动',258,258,202,-306], fire:['开火',169,169,-188,-290],
    aim:['瞄准',104,104,-217,-457], jump:['跳跃',104,104,-84,-426],
    reload:['换弹',104,104,-366,-317], cycle:['切枪',104,104,-347,-181],
    special:['交互',288,84,0,-177], buy:['商店',268,74,-266,61], pause:['暂停',74,74,-67,61]
  };
  const ids=Object.keys(defs);
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const flipAllowed=id=>id!=='pause' && id!=='buy';
  let right=false;
  function defaults() {
    const pos={};
    ids.forEach(id=>{pos[id]={x:null,y:null,size:100};});
    return {flip:false,pos:pos};
  }
  function valid(touch) {
    const fraction=n=>Number.isFinite(n) && n>=0 && n<=1;
    if (!touch || typeof touch.flip!=='boolean' || !touch.pos) return false;
    return ids.every(id=>{
      const p=touch.pos[id];
      return p && ((p.x===null && p.y===null) || (fraction(p.x) && fraction(p.y))) &&
        Number.isInteger(p.size) && p.size>=70 && p.size<=160 && p.size%10===0;
    });
  }
  function flip(touch) {
    touch.flip=!touch.flip;
    for (const id of ids) {
      const p=touch.pos[id];
      if (flipAllowed(id) && p.x!==null) p.x=1-p.x;
    }
  }
  function clampBox(x,y,w,h,v) {
    const edge=5*v.u;
    return {x:clamp(x,v.left+w/2+edge,v.left+v.w-w/2-edge),
      y:clamp(y,v.top+h/2+edge,v.top+v.h-h/2-edge),w:w,h:h};
  }
  function rect(touch,id,v) {
    const d=defs[id], p=touch.pos[id], scale=p.size/100;
    const w=d[1]*v.u*scale, h=d[2]*v.u*scale;
    let x=d[3]===0?v.w/2:(d[3]>0?d[3]*v.u:v.w+d[3]*v.u);
    let y=d[4]>0?d[4]*v.u:v.h+d[4]*v.u;
    if (touch.flip && flipAllowed(id)) x=v.w-x;
    if (p.x!==null) {x=p.x*v.w;y=p.y*v.h;}
    return clampBox(v.left+x,v.top+y,w,h,v);
  }
  function overlap(a,b) {
    const dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
    const gap=Math.min(a.h,b.h)*.035;
    if (dx>=(a.w+b.w)/2+gap || dy>=(a.h+b.h)/2+gap) return false;
    // Preserve the full hit area of rectangular actions. Round buttons can share empty corners.
    if(a.w!==a.h || b.w!==b.h) return true;
    return Math.hypot(dx,dy)<(a.w+b.w)/2+gap;
  }
  function arrange(touch,v) {
    const result={};
    // Resolve a clash after an aspect-ratio change without rewriting saved coordinates.
    for (const id of ids) {
      const a=rect(touch,id,v);
      const previous=Object.keys(result);
      const free=b=>previous.every(k=>!overlap(b,result[k]));
      if (free(a)) {result[id]=a;continue;}
      let best=null;
      for(let r=16;r<=560 && !best;r+=16) {
        for(let i=0;i<24;i++) {
          const angle=i*Math.PI/12, distance=r*v.u;
          const b=clampBox(a.x+Math.cos(angle)*distance,a.y+Math.sin(angle)*distance,a.w,a.h,v);
          if(free(b)){best=b;break;}
        }
      }
      // A whole set of large controls may be crowded against one edge after rotation.
      if(!best) {
        let nearest=Infinity;
        const stride=24*v.u;
        for(let y=v.top;y<v.top+v.h+stride;y+=stride) {
          for(let x=v.left;x<v.left+v.w+stride;x+=stride) {
            const b=clampBox(x,y,a.w,a.h,v);
            const d=(a.x-b.x)*(a.x-b.x)+(a.y-b.y)*(a.y-b.y);
            if(d<nearest && free(b)){best=b;nearest=d;}
          }
        }
      }
      result[id]=best||a;
    }
    return result;
  }
  function place(element,b,id,p) {
    const style=element.style;
    style.left=(b.x-b.w/2)+'px';style.top=(b.y-b.h/2)+'px';
    style.width=b.w+'px';style.height=b.h+'px';
    style.right=style.bottom='auto';
    if (id==='special' || id==='buy') style.fontSize=(p.size*.32)+'rem';
  }
  function apply(touch,v) {
    const positions=arrange(touch,v);
    right=positions.stick.x>v.left+v.w/2;
    for (const id of ids) {
      const el=document.getElementById(id)||document.querySelector('#touch [data-act="'+id+'"]');
      place(el,positions[id],id,touch.pos[id]);
    }
  }
  function move(touch,id,v,x,y) {
    touch.pos[id].x=clamp((x-v.left)/v.w,0,1);
    touch.pos[id].y=clamp((y-v.top)/v.h,0,1);
  }
  window.PadLayout={defs:defs,ids:ids,defaults:defaults,valid:valid,apply:apply,rect:rect,place:place,
    move:move,arrange:arrange,flip:flip,overlap:overlap,rightHandStick:()=>right};
}());
